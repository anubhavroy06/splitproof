// @vitest-environment node
import type { D1Database } from '@cloudflare/workers-types'
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { hashKey, randomCode, visitorHash } from '../server/keys'
import { LIMITS, take } from '../server/limits'
import { CODE_ALPHABET, parseCode, type Created, type LearnerState, type TeacherState } from '../src/shared/api'
import { ORIGIN, PAIR, baseEnv, createClient, openDatabase } from './server'

const HOUR = 60 * 60_000
let db: D1Database
let close: () => Promise<void>
const clock = { now: 0 }
let start = Date.UTC(2026, 11, 28, 6)

beforeAll(async () => ({ db, close } = await openDatabase()), 30_000)
afterAll(() => close())
beforeEach(() => {
  // Each test gets its own day, so limits from one never affect another.
  start += 48 * HOUR
  clock.now = start
})

const api = <T>(...args: Parameters<ReturnType<typeof createClient>>) => createClient(baseEnv(db), clock)<T>(...args)
const open = async () => (await api<Created>('POST', 'class', { body: { pair: PAIR } })).body
const enter = async (code: string) => (await api<Created>('POST', `class/${code}/join`, { body: {} })).body.key
const answer = { round: 1, pick: 'left', confidence: 'sure', reason: 'units' }
const send = (code: string, key: string, change = {}) =>
  api('POST', `class/${code}/response`, { key, body: { ...answer, ...change } })
const teacher = async (code: string, key: string) => (await api<TeacherState>('GET', `class/${code}/state`, { key })).body
const learner = async (code: string, key: string) => (await api<LearnerState>('GET', `class/${code}/state`, { key })).body
const move = (code: string, key: string, body: unknown) => api<TeacherState>('POST', `class/${code}/round`, { key, body })
const rows = async (sql: string, ...values: unknown[]) =>
  Number((await db.prepare(sql).bind(...values).first<{ total: number }>())?.total)

async function fullClass(size = 6) {
  const { code, key } = await open()
  const learners = await Promise.all(Array.from({ length: size }, () => enter(code)))
  return { code, key, learners }
}

describe('requests', () => {
  test('health reports the build and what is available, and nothing else', async () => {
    const { body, headers } = await api('GET', 'health')
    expect(body).toEqual({ buildId: 'abc123', ai: false, classes: true })
    expect(headers.get('Cache-Control')).toBe('no-store')
    const bare = createClient({ ...baseEnv(), HASH_SECRET: undefined }, clock)
    expect((await bare('GET', 'health')).body).toEqual({ buildId: 'abc123', ai: false, classes: false })
    expect((await bare('POST', 'class', { body: { pair: PAIR } })).status).toBe(503)
    const off = createClient({ ...baseEnv(db), CLASS_ENABLED: 'false' }, clock)
    expect((await off('POST', 'class', { body: { pair: PAIR } })).body).toMatchObject({ error: { code: 'unavailable' } })
  })

  test('writes need this site as their origin', async () => {
    for (const origin of ['https://evil.test', 'null', `${ORIGIN}.evil.test`, '']) {
      const { status, body } = await api('POST', 'class', { body: { pair: PAIR }, headers: { Origin: origin } })
      expect([status, body]).toEqual([403, { error: { code: 'wrong_origin', message: expect.any(String) } }])
    }
  })

  test('bad bodies are refused with one plain message', async () => {
    const bodies = [
      '', '{', 'null', '[]', '1', '{}', '{"pair":[]}',
      JSON.stringify({ pair: PAIR, extra: 1 }),
      JSON.stringify({ pair: [PAIR[0]] }),
      JSON.stringify({ pair: [...PAIR, PAIR[0]] }),
      JSON.stringify({ pair: [{ n: 5, d: 5 }, PAIR[1]] }),
      JSON.stringify({ pair: [{ n: 0, d: 5 }, PAIR[1]] }),
      JSON.stringify({ pair: [{ n: 1, d: 13 }, PAIR[1]] }),
      JSON.stringify({ pair: [{ n: '1', d: 3 }, PAIR[1]] }),
      JSON.stringify({ pair: [{ n: 1.5, d: 3 }, PAIR[1]] }),
      JSON.stringify({ pair: [{ n: 1, d: 3, x: 1 }, PAIR[1]] }),
    ]
    for (const raw of bodies) {
      const { status, body } = await api('POST', 'class', { raw })
      expect([raw, status, body]).toEqual([raw, 400, { error: { code: 'bad_request', message: 'Something in that request was not right.' } }])
    }
    expect((await api('POST', 'class', { body: { pair: PAIR }, headers: { 'Content-Type': 'text/plain' } })).status).toBe(400)
  })

  test('bodies over 2 kB are refused, with or without an honest length', async () => {
    const exact = `{"pair":${JSON.stringify(PAIR)}${' '.repeat(2048)}`.slice(0, 2047) + '}'
    expect(new TextEncoder().encode(exact)).toHaveLength(2048)
    expect((await api('POST', 'class', { raw: exact })).status).toBe(201)
    expect((await api('POST', 'class', { raw: `${exact} ` })).status).toBe(413)
    expect((await api('POST', 'class', { raw: `${exact} `, headers: { 'Content-Length': '5' } })).status).toBe(413)
  })

  test('unknown paths and methods are not found', async () => {
    const { code, key } = await open()
    for (const [method, path] of [
      ['GET', 'nope'], ['GET', 'class'], ['PUT', 'health'], ['GET', `class/${code}`], ['POST', `class/${code}/nope`],
      ['GET', 'class/ABC'], ['GET', 'class/../../etc'], ['POST', `class/${code}/state`],
    ] as const) {
      expect((await api(method, path, method === 'GET' ? { key } : { key, body: {} })).status, `${method} ${path}`).toBe(404)
    }
  })

  test('unexpected faults say nothing internal and log no request data', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = { prepare: () => { throw new Error('secret table failed for 203.0.113.7') } } as unknown as D1Database
    const { status, body } = await createClient(baseEnv(broken), clock)('POST', 'class', { body: { pair: PAIR } })
    expect(status).toBe(500)
    expect(JSON.stringify(body)).not.toMatch(/secret|table|203/)
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret|203/)
    log.mockRestore()
  })
})

describe('a class', () => {
  test('a full vote: counts first, then reasons, then a second vote side by side', async () => {
    const { code, key, learners } = await fullClass()
    expect(parseCode(code)).toBe(code)
    for (const member of learners.slice(0, 4)) await send(code, member)
    expect(await teacher(code, key)).toEqual({
      role: 'teacher', pair: PAIR, round: 1, firstRound: 1, status: 'open', joined: 6, received: 4, results: [],
    })
    expect((await move(code, key, { action: 'show', round: 1 })).body).toMatchObject({ error: { code: 'too_few' } })
    await send(code, learners[4] as string, { reason: 'digits', confidence: 'guessing' })
    expect(JSON.stringify(await teacher(code, key))).not.toMatch(/digits|units|sure/)

    const shown = (await move(code, key, { action: 'show', round: 1 })).body
    expect(shown.results).toEqual([
      { round: 1, tallies: [{ pick: 'left', reason: 'digits', count: 1, sure: null }, { pick: 'left', reason: 'units', count: 4, sure: 4 }] },
    ])
    expect((await send(code, learners[5] as string)).body).toMatchObject({ error: { code: 'moved_on' } })
    expect(await learner(code, learners[0] as string)).toEqual({
      role: 'learner', pair: PAIR, round: 1, status: 'shown', mine: { pick: 'left', confidence: 'sure', reason: 'units' },
    })

    const again = (await move(code, key, { action: 'again', round: 1 })).body
    expect(again).toMatchObject({ round: 2, firstRound: 1, status: 'open', received: 0 })
    expect(again.results).toHaveLength(1)
    expect((await learner(code, learners[0] as string)).mine).toBeNull()
    for (const member of learners) await send(code, member, { round: 2 })
    expect((await teacher(code, key)).results).toHaveLength(1)
    expect((await move(code, key, { action: 'show', round: 2 })).body.results.map(({ round }) => round)).toEqual([1, 2])
    expect((await move(code, key, { action: 'again', round: 2 })).status).toBe(409)

    const next = (await move(code, key, { action: 'pair', round: 2, pair: [{ n: 1, d: 2 }, { n: 2, d: 3 }] })).body
    expect(next).toMatchObject({ round: 3, firstRound: 3, status: 'open', received: 0, results: [], joined: 6 })
    expect(await rows('SELECT COUNT(*) AS total FROM responses WHERE class_code = ?1', code)).toBe(0)
  })

  test('a repeated or late teacher request changes nothing', async () => {
    const { code, key, learners } = await fullClass(5)
    for (const member of learners) await send(code, member)
    const results = await Promise.all([1, 2, 3].map(() => move(code, key, { action: 'show', round: 1 })))
    expect(results.map(({ status }) => status).sort()).toEqual([200, 200, 200])
    const twice = await Promise.all([1, 2].map(() => move(code, key, { action: 'again', round: 1 })))
    expect(twice.map(({ status }) => status).sort()).toEqual([200, 200])
    expect((await teacher(code, key)).round).toBe(2)
    expect((await move(code, key, { action: 'pair', round: 1, pair: PAIR })).status).toBe(409)
    expect((await teacher(code, key)).results).toHaveLength(1)
  })

  test('every read shows one moment, even while the class is moving', async () => {
    const { code, key, learners } = await fullClass(6)
    for (const member of learners) await send(code, member)
    const reads: Promise<TeacherState>[] = []
    const watch = () => void reads.push(teacher(code, key), teacher(code, key), teacher(code, key))
    watch()
    const steps = [
      move(code, key, { action: 'show', round: 1 }).then(() => move(code, key, { action: 'again', round: 1 })),
      ...learners.map((member) => send(code, member, { round: 2 })),
    ]
    watch()
    await Promise.all(steps)
    watch()
    for (const { round, status, received, results } of await Promise.all(reads)) {
      expect(results.map((result) => result.round)).toEqual(round === 1 && status === 'open' ? [] : [1])
      if (round === 1) expect(received).toBe(6)
      for (const { tallies } of results) expect(tallies.reduce((sum, { count }) => sum + count, 0)).toBe(6)
    }
  })

  test('starting the same new pair twice starts one vote', async () => {
    const { code, key } = await fullClass(1)
    const pair = [{ n: 1, d: 2 }, { n: 2, d: 3 }] as const
    const both = await Promise.all([1, 2].map(() => move(code, key, { action: 'pair', round: 1, pair })))
    expect(both.map(({ status, body }) => [status, body.round])).toEqual([[200, 2], [200, 2]])
    expect((await move(code, key, { action: 'pair', round: 1, pair: PAIR })).status).toBe(409)
  })

  test('one browser has one response per round, and can change it until results show', async () => {
    const { code, key, learners } = await fullClass(1)
    const member = learners[0] as string
    await Promise.all(Array.from({ length: 8 }, (_, i) => send(code, member, { reason: i % 2 ? 'gap' : 'units' })))
    expect((await teacher(code, key)).received).toBe(1)
    await send(code, member, { pick: 'equal', reason: 'gap', confidence: 'unsure' })
    expect((await learner(code, member)).mine).toEqual({ pick: 'equal', confidence: 'unsure', reason: 'gap' })
  })

  test('reasons must belong to the pair, and values are checked', async () => {
    const { code, learners } = await fullClass(1)
    const member = learners[0] as string
    for (const change of [
      { reason: 'half' }, { reason: '<script>' }, { reason: 5 }, { pick: 'up' }, { confidence: 'very' },
      { round: 0 }, { round: '1' }, { round: 1.5 }, { name: 'Asha' },
    ]) {
      expect((await send(code, member, change)).status, JSON.stringify(change)).toBe(400)
    }
    expect((await send(code, member, { round: 2 })).body).toMatchObject({ error: { code: 'moved_on' } })
    const custom = (await api<Created>('POST', 'class', { body: { pair: [{ n: 1, d: 2 }, { n: 2, d: 3 }] } })).body
    const guest = await enter(custom.code)
    expect((await send(custom.code, guest, { reason: 'half' })).status).toBe(200)
    expect((await send(custom.code, guest, { reason: 'equiv' })).status).toBe(400)
  })

  test('sixty learners fit, even when they join at once', async () => {
    const { code, key } = await open()
    const joins = await Promise.all(Array.from({ length: 65 }, (_, i) =>
      api('POST', `class/${code}/join`, { body: {}, ip: `198.51.100.${i}` })))
    expect(joins.filter(({ status }) => status === 201)).toHaveLength(60)
    expect(joins.find(({ status }) => status !== 201)?.body).toMatchObject({ error: { code: 'class_full' } })
    expect((await teacher(code, key)).joined).toBe(60)
  }, 20_000)
})

test('five full classes at once keep all 300 votes in the right room', async () => {
  const rooms = await Promise.all(Array.from({ length: 5 }, () => open()))
  await Promise.all(rooms.map(async ({ code, key }, room) => {
    const guests = await Promise.all(Array.from({ length: 60 }, async (_, i) =>
      (await api<Created>('POST', `class/${code}/join`, { body: {}, ip: `198.51.${room}.${i}` })).body.key))
    await Promise.all(guests.map((guest, i) => send(code, guest, { reason: i < 10 + room ? 'digits' : 'units' })))
    const { results } = (await move(code, key, { action: 'show', round: 1 })).body
    expect(results[0]?.tallies.map(({ reason, count }) => [reason, count])).toEqual([['digits', 10 + room], ['units', 50 - room]])
  }))
}, 60_000)

describe('isolation and expiry', () => {
  test('one class cannot read or change another, and learners cannot act as teachers', async () => {
    const one = await fullClass(5)
    const two = await fullClass(5)
    for (const member of one.learners) await send(one.code, member)
    const guest = two.learners[0] as string
    const mine = one.learners[0] as string
    for (const key of [guest, two.key, 'x', '0'.repeat(48), undefined]) {
      expect((await api('GET', `class/${one.code}/state`, { key })).status).toBe(403)
      expect((await api('POST', `class/${one.code}/response`, { key, body: answer })).status).toBe(403)
    }
    for (const key of [guest, two.key, mine]) {
      expect((await move(one.code, key, { action: 'show', round: 1 })).status).toBe(403)
      expect((await move(one.code, key, { action: 'pair', round: 1, pair: PAIR })).status).toBe(403)
      expect((await api('DELETE', `class/${one.code}`, { key })).status).toBe(403)
    }
    // A teacher key is not a learner key.
    expect((await send(one.code, one.key)).status).toBe(403)
    expect(await teacher(one.code, one.key)).toMatchObject({ status: 'open', received: 5 })
    expect(await teacher(two.code, two.key)).toMatchObject({ received: 0 })
  })

  test('ending a class deletes every row that belongs to it', async () => {
    const { code, key, learners } = await fullClass(5)
    for (const member of learners) await send(code, member)
    expect((await api('DELETE', `class/${code}`, { key })).body).toEqual({ ended: true })
    for (const table of ['classes WHERE code', 'members WHERE class_code', 'responses WHERE class_code']) {
      expect(await rows(`SELECT COUNT(*) AS total FROM ${table} = ?1`, code)).toBe(0)
    }
    expect((await api('GET', `class/${code}/state`, { key: learners[0] })).status).toBe(404)
  })

  test('a class cannot be used from the moment it is 24 hours old, and old rows are cleared later', async () => {
    const { code, key, learners } = await fullClass(1)
    const member = learners[0] as string
    clock.now = start + 24 * HOUR - 1
    expect((await api('GET', `class/${code}/state`, { key })).status).toBe(200)
    clock.now = start + 24 * HOUR
    expect((await api('GET', `class/${code}/state`, { key })).status).toBe(404)
    expect((await send(code, member)).status).toBe(404)
    expect((await move(code, key, { action: 'show', round: 1 })).status).toBe(404)
    expect((await api('POST', `class/${code}/join`, { body: {} })).status).toBe(404)
    expect((await api('DELETE', `class/${code}`, { key })).status).toBe(404)
    await open()
    expect(await rows('SELECT COUNT(*) AS total FROM classes WHERE code = ?1', code)).toBe(0)
    expect(await rows('SELECT COUNT(*) AS total FROM members WHERE class_code = ?1', code)).toBe(0)
  })

  test('only hashes are stored, and nothing identifies a visitor', async () => {
    const { code, key, learners } = await fullClass(1)
    await send(code, learners[0] as string)
    const dump = JSON.stringify(await Promise.all(['classes', 'members', 'responses', 'counters'].map(
      async (table) => (await db.prepare(`SELECT * FROM ${table}`).all()).results)))
    expect(dump).not.toContain(key)
    expect(dump).not.toContain(learners[0])
    expect(dump).not.toContain('203.0.113.7')
    expect(dump).toContain(await hashKey(key))
  })
})

describe('limits', () => {
  test('a visitor can start ten classes a day, and the eleventh waits', async () => {
    const statuses = await Promise.all(Array.from({ length: 11 }, async () => (await api('POST', 'class', { body: { pair: PAIR } })).status))
    expect(statuses.filter((status) => status === 201)).toHaveLength(LIMITS.classesPerVisitor)
    const refused = await api('POST', 'class', { body: { pair: PAIR } })
    expect([refused.status, refused.headers.get('Retry-After')]).toEqual([429, String(18 * 3600)])
    expect((await api('POST', 'class', { body: { pair: PAIR }, ip: '192.0.2.1' })).status).toBe(201)
    clock.now += 18 * HOUR
    expect((await api('POST', 'class', { body: { pair: PAIR } })).status).toBe(201)
  })

  test('a counter stops exactly at its limit under parallel use', async () => {
    const window = { bucket: 'parallel', limit: 25, period: 'day' } as const
    const taken = await Promise.all(Array.from({ length: 40 }, () => take(db, window, clock.now)))
    expect(taken.filter(Boolean)).toHaveLength(25)
    expect(await rows('SELECT count AS total FROM counters WHERE bucket LIKE ?1', 'parallel%')).toBe(25)
  })

  test('a school can send one hundred joins a minute from one address', async () => {
    const { code } = await open()
    const joins = await Promise.all(Array.from({ length: 101 }, () => api('POST', `class/${code}/join`, { body: {} })))
    expect(joins.filter(({ status }) => status === 429)).toHaveLength(1)
    clock.now += 60_000
    expect((await api('POST', `class/${code}/join`, { body: {} })).status).toBe(409)
  }, 20_000)

  test('visitor hashes change every day and expire within 48 hours', async () => {
    const today = await visitorHash('s', '203.0.113.7', start)
    expect(today).toMatch(/^[0-9a-f]{32}$/)
    expect(await visitorHash('s', '203.0.113.7', start + 1000)).toBe(today)
    expect(await visitorHash('s', '203.0.113.7', start + 24 * HOUR)).not.toBe(today)
    expect(await visitorHash('other', '203.0.113.7', start)).not.toBe(today)
    await open()
    expect(await rows('SELECT MAX(expires_at) AS total FROM counters')).toBeLessThanOrEqual(start + 48 * HOUR)
  })

  test('codes use only clear characters', () => {
    for (let i = 0; i < 200; i++) expect(parseCode(randomCode())).not.toBeNull()
    expect(CODE_ALPHABET).not.toMatch(/[AEIOU01258SZBL]/)
    expect(parseCode(' cdf-346 ')).toBe('CDF346')
    for (const bad of ['', 'CDF34', 'CDF3467', 'CDF34O', 'CDF34<']) expect(parseCode(bad)).toBeNull()
  })
})
