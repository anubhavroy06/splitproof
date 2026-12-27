// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { score } from '../eval/score.mjs'
import { FEEDBACK } from '../src/content/feedback'
import { checkArithmetic } from '../src/shared/arithmetic'
import { findPrivate } from '../src/shared/private'
import { LABELS, decide, read, type Label } from '../server/judge'
import { LIMITS } from '../server/limits'
import { PAIR, baseEnv, createClient, openDatabase } from './server'

const wrong = (text: string) => checkArithmetic(text, PAIR).wrong

describe('arithmetic in a learner’s words', () => {
  it.each([
    ['5/8 = 30/56', '5/8 = 30/56'],
    ['so 5/8=35/56 and 4/7 = 33/56', '4/7 = 33/56'],
    ['3/5 = 0.5', '3/5 = 0.5'],
    ['4 x 5 = 25 so', '4 × 5 = 25'],
    ['4×5=25', '4 × 5 = 25'],
    ['4/9 > 1/2', '4/9 > 1/2'],
    ['4/9 is greater than 1/2', '4/9 > 1/2'],
    ['3/5 = 6/10 = 0.7', '6/10 = 0.7'],
    ['½ = 3/8', '1/2 = 3/8'],
    ['5⁄8 = 50%', '5/8 = 50%'],
    ['8 − 5 = 2', '8 − 5 = 2'],
    ['9 ÷ 2 = 4', '9 ÷ 2 = 4'],
    ['1/2 + 1/8 = 6/8', '1/2 + 1/8 = 6/8'],
    ['7/8 <= 1/2', '7/8 ≤ 1/2'],
  ])('finds the false step in %s', (text, step) => expect(wrong(text)).toBe(step))

  it.each([
    '5/8 = 35/56 and 4/7 = 32/56', '3/5 = 0.6', '4/7 = 0.57', '2/3 = 0.66', '2/3 = 0.67', '5/8 = 62%', '5/8 = 62.5%', '4 x 5 = 20',
    '4/9 < 1/2', '1/2 = .5', '2 + 3 * 4 = 14', '9 ÷ 2 = 4.5', '5 x 7 = 35 > 4 x 8 = 32', '1/2 ÷ 1/4 = 2',
  ])('accepts %s', (text) => expect(checkArithmetic(text, PAIR)).toMatchObject({ wrong: null, checked: expect.toSatisfy((n: number) => n > 0) }))

  it.each([
    'half of 9 = 4.5', '4/8 = 4 pieces', '3/5 = 0,6', '1,000 = 1000', '5/8 is 1/8 more than 1/2', '4/8 => 1/2', '5/8 ≠ 4/7', '5/8 != 4/7', '1 1/2 = 3/2',
    '3/5 = 1 1/2', '5/0 = 0', '(1+2) x 3 = 9', '2 x (1 + 2) = 6', '5/8 = 4/7', '4/7 > 5/8', 'x = 5', '= = =', '1/2/3 = 4', '9 is 4.5', '5/8 is not more than 1/2', '',
  ])('leaves %s alone', (text) => expect(wrong(text)).toBeNull())

  it('agrees with separate arithmetic on every small equation', () => {
    for (let a = 1; a < 12; a++) for (let b = a + 1; b <= 12; b++) for (const k of [2, 3, 7]) for (const off of [-1, 0, 1]) {
      expect(wrong(`${a}/${b} = ${a * k + off}/${b * k}`) === null, `${a}/${b} ${k} ${off}`).toBe(off === 0)
    }
  })

  it('stays quick and calm with very long or strange input', () => {
    const started = performance.now()
    for (const text of ['1+'.repeat(5000), '9'.repeat(9000), '1/2 = '.repeat(3000), '=<>'.repeat(3000), '1 '.repeat(5000), '💥5/8=😀']) wrong(text)
    expect(performance.now() - started).toBeLessThan(500)
  })
})

describe('contact details', () => {
  it.each([
    ['me@school.org', 'email'], ['see www.example.com', 'web'], ['https://a.b', 'web'], ['call 555-123-4567', 'phone'], ['+91 98765 43210', 'phone'], ['(555) 123 4567', 'phone'],
  ])('blocks %s', (text, kind) => expect(findPrivate(text)).toBe(kind))
  it.each(['5/8 = 35/56 and 4/7 = 32/56', '0.571428571', '4 x 5 = 20', '5/8 is bigger.so 4/7 is not'])('allows %s', (text) =>
    expect(findPrivate(text)).toBeNull(),
  )
})

const output = (top: Label, p = 0.9, valid = 0) => {
  const rest = LABELS.filter((label) => label !== top)
  const probabilities = Object.fromEntries([[top, p], ...rest.map((label) => [label, (1 - p) / 4])])
  if (valid) probabilities.valid = valid
  return { answers: { kind: { probabilities } } }
}

describe('reading the model', () => {
  it('uses a clear answer and asks again about an unclear one', () => {
    expect(decide(read(output('gap')), null)).toBe('gap')
    expect(decide(read(output('gap', 0.4)), null)).toBeNull()
    expect(decide(read(output('gap', 0.4)), read(output('gap')))).toBe('gap')
    expect(decide(read(output('gap', 0.4)), read(output('valid')))).toBeNull()
  })
  it('needs a second opinion before doubting reasoning that may be sound', () => {
    expect(decide(read(output('gap', 0.8, 0.15)), null)).toBeNull()
    expect(decide(read(output('gap', 0.8, 0.14)), null)).toBe('gap')
  })
  it.each([null, undefined, 'gap', {}, { answers: null }, { answers: { kind: { probabilities: { gap: 1 } } } }, { answers: { kind: { probabilities: { ...output('gap').answers.kind.probabilities, valid: 'x' } } } }])(
    'rejects malformed output %#',
    (value) => expect(read(value)).toBeNull(),
  )
  it('has tested words for every label', () => {
    for (const label of LABELS) expect(FEEDBACK[label].length).toBeGreaterThan(20)
    for (const text of Object.values(FEEDBACK)) expect(text).not.toMatch(/always|never|obvious|simply|easy|you are wrong/i)
  })
})

describe('the saved evaluation', () => {
  it('did not pass, so the release setting stays off', async () => {
    const { passed, size } = score()
    expect(size).toBeGreaterThanOrEqual(60)
    const { readFileSync } = await import('node:fs')
    const enabled = /"AI_ENABLED":\s*"true"/.test(readFileSync('wrangler.jsonc', 'utf8'))
    expect(enabled && !passed).toBe(false)
  })
})

describe('POST /api/reason', () => {
  let database: Awaited<ReturnType<typeof openDatabase>>
  const clock = { now: Date.UTC(2026, 11, 27, 12) }
  const run = vi.fn()
  const text = 'both are missing 3 private-marker'
  const send = (body: unknown = { pair: PAIR, text }, options: object = {}) =>
    createClient({ ...baseEnv(database.db), AI: { run }, AI_ENABLED: 'true' }, clock)<{ feedback?: string; step?: string; error?: { code: string } }>('POST', 'reason', { body, ...options })

  beforeAll(async () => {
    database = await openDatabase()
  })
  afterAll(() => database.close())
  beforeEach(async () => {
    run.mockReset().mockResolvedValue(output('gap'))
    await database.db.prepare('DELETE FROM counters').run()
  })

  it('returns a label from the fixed list', async () => {
    expect((await send()).body).toEqual({ feedback: 'gap', step: null })
    expect(run).toHaveBeenCalledTimes(1)
  })
  it('answers a false step without asking the model', async () => {
    expect((await send({ pair: PAIR, text: '5/8 = 30/56' })).body).toEqual({ feedback: 'step', step: '5/8 = 30/56' })
    expect(run).not.toHaveBeenCalled()
  })
  it('asks the second model only when unsure', async () => {
    run.mockResolvedValueOnce(output('gap', 0.4)).mockResolvedValueOnce(output('gap'))
    expect((await send()).body.feedback).toBe('gap')
    run.mockResolvedValueOnce(output('gap', 0.4)).mockRejectedValueOnce(new Error('down'))
    expect((await send()).body.feedback).toBe('unsure')
  })
  it.each([
    { pair: PAIR, text: '' }, { pair: PAIR, text: 'a'.repeat(281) }, { pair: PAIR, text: 5 }, { pair: PAIR, text, name: 'x' }, { text }, { pair: PAIR, text: 'me@school.org' },
  ])('refuses bad input %#', async (body) => {
    expect((await send(body)).status).toBe(400)
    expect(run).not.toHaveBeenCalled()
  })
  it('refuses another origin and does nothing when switched off', async () => {
    expect((await send(undefined, { headers: { Origin: 'https://evil.example' } })).status).toBe(403)
    const off = createClient({ ...baseEnv(database.db), AI: { run }, AI_ENABLED: 'false' }, clock)
    expect((await off('POST', 'reason', { body: { pair: PAIR, text } })).status).toBe(503)
    expect(run).not.toHaveBeenCalled()
  })
  it('stops at each visitor limit and each daily cap', async () => {
    for (let i = 0; i < LIMITS.reasonPerMinute; i++) expect((await send()).status).toBe(200)
    const blocked = await send()
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0)
    expect((await send(undefined, { ip: '203.0.113.8' })).status).toBe(200)
    const day = Math.floor(clock.now / 86_400_000)
    await database.db.prepare('INSERT OR REPLACE INTO counters VALUES (?1, ?2, ?3)').bind(`ai:first:day:${day}`, LIMITS.flashPerDay, clock.now + 1e6).run()
    const calls = run.mock.calls.length
    expect((await send(undefined, { ip: '203.0.113.9' })).status).toBe(503)
    expect(run.mock.calls.length).toBe(calls)
  })
  it('never stores or logs the words, even on failure', async () => {
    const logged: unknown[] = []
    const spies = (['log', 'error', 'warn', 'info'] as const).map((name) => vi.spyOn(console, name).mockImplementation((...args) => void logged.push(args)))
    run.mockRejectedValue(new Error(text))
    expect((await send()).body.error?.code).toBe('resting')
    run.mockResolvedValue('nonsense')
    expect((await send()).status).toBe(503)
    spies.forEach((spy) => spy.mockRestore())
    const rows = await database.db.prepare('SELECT * FROM counters').all()
    expect(JSON.stringify([logged, rows.results])).not.toContain('private-marker')
  })
})
