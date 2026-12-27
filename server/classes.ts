import type { D1Database } from '@cloudflare/workers-types'
import { classReasons } from '../src/content/class'
import {
  MAX_MEMBERS,
  MIN_RESPONSES,
  parseCode,
  parseCreate,
  parseEmpty,
  parsePair,
  parseResponse,
  parseRound,
  type ClassState,
  type ClassStatus,
  type Created,
  type LearnerState,
  type Pair,
  type RoundResult,
  type Tally,
} from '../src/shared/api'
import { Problem, json, readBody } from './http'
import { hashKey, isKey, randomCode, randomKey } from './keys'
import { LIMITS, sweepCounters, takeOrRefuse, visitor } from './limits'

const LIFETIME = 24 * 60 * 60_000

interface ClassRow {
  readonly code: string
  readonly teacher_hash: string
  readonly round: number
  readonly first_round: number
  readonly pair: string
  readonly status: ClassStatus
}

export interface ClassContext {
  readonly request: Request
  readonly db: D1Database
  readonly secret: string
  readonly now: number
}

const gone = () => new Problem(404, 'no_class', 'That class is not open. Check the code, or ask your teacher for a new one.')
const forbidden = () => new Problem(403, 'not_allowed', 'This browser is not part of that class.')
const moved = () => new Problem(409, 'moved_on', 'The class has moved on. Here is where it is now.')

async function findClass(db: D1Database, code: string, now: number): Promise<ClassRow> {
  const row = await db
    .prepare('SELECT code, teacher_hash, round, first_round, pair, status FROM classes WHERE code = ?1 AND expires_at > ?2')
    .bind(code, now)
    .first<ClassRow>()
  if (!row) throw gone()
  return row
}

async function keyHash(request: Request): Promise<string> {
  const key = request.headers.get('X-Class-Key')
  if (!isKey(key)) throw forbidden()
  return hashKey(key)
}

async function requireTeacher(context: ClassContext, code: string): Promise<ClassRow> {
  const hash = await keyHash(context.request)
  const row = await findClass(context.db, code, context.now)
  if (row.teacher_hash !== hash) throw forbidden()
  return row
}

const pairOf = (row: ClassRow): Pair => {
  const pair = parsePair(JSON.parse(row.pair))
  if (!pair) throw new Error('Stored pair is not valid')
  return pair
}

async function create(context: ClassContext): Promise<Response> {
  const { request, db, secret, now } = context
  const { pair } = await readBody(request, parseCreate)
  const who = await visitor(request, secret, now)
  await takeOrRefuse(
    db,
    [
      { bucket: `class:${who}`, limit: LIMITS.classesPerVisitor, period: 'day' },
      { bucket: 'class', limit: LIMITS.classesPerDay, period: 'day' },
    ],
    now,
  )
  await db.batch([
    db.prepare('DELETE FROM classes WHERE code IN (SELECT code FROM classes WHERE expires_at <= ?1 LIMIT 20)').bind(now),
    sweepCounters(db, now),
  ])
  const key = randomKey()
  const hash = await hashKey(key)
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = randomCode()
    const { meta } = await db
      .prepare('INSERT OR IGNORE INTO classes (code, teacher_hash, pair, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(code, hash, JSON.stringify(pair), now, now + LIFETIME)
      .run()
    if (meta.changes > 0) return json({ code, key } satisfies Created, 201)
  }
  throw new Error('No free class code')
}

async function join(context: ClassContext, code: string): Promise<Response> {
  const { request, db, secret, now } = context
  await readBody(request, parseEmpty)
  const who = await visitor(request, secret, now)
  await takeOrRefuse(db, [{ bucket: `join:${who}`, limit: LIMITS.joinsPerMinute, period: 'minute' }], now)
  await findClass(db, code, now)
  const key = randomKey()
  const { meta } = await db
    .prepare(
      `INSERT INTO members (class_code, member_hash, created_at)
       SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM members WHERE class_code = ?1) < ?4`,
    )
    .bind(code, await hashKey(key), now, MAX_MEMBERS)
    .run()
  if (meta.changes === 0) throw new Problem(409, 'class_full', `This class is full. A class can have ${MAX_MEMBERS} learners.`)
  return json({ code, key } satisfies Created, 201)
}

async function teacherState(db: D1Database, row: ClassRow): Promise<ClassState> {
  const lastShown = row.status === 'shown' ? row.round : row.round - 1
  const [members, received, shown] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT COUNT(*) AS total FROM members WHERE class_code = ?1').bind(row.code),
    db.prepare('SELECT COUNT(*) AS total FROM responses WHERE class_code = ?1 AND round = ?2').bind(row.code, row.round),
    db
      .prepare(
        `SELECT round, pick, reason, COUNT(*) AS count, SUM(confidence = 'sure') AS sure FROM responses
         WHERE class_code = ?1 AND round BETWEEN ?2 AND ?3 GROUP BY round, pick, reason ORDER BY round, pick, reason`,
      )
      .bind(row.code, row.first_round, lastShown),
  ])
  const results = new Map<number, Tally[]>()
  for (const { round, ...tally } of (shown?.results ?? []) as unknown as (Tally & { round: number })[]) {
    results.set(round, [...(results.get(round) ?? []), tally])
  }
  return {
    role: 'teacher',
    pair: pairOf(row),
    round: row.round,
    firstRound: row.first_round,
    status: row.status,
    joined: Number(members?.results[0]?.total ?? 0),
    received: Number(received?.results[0]?.total ?? 0),
    results: [...results].map(([round, tallies]): RoundResult => ({ round, tallies })),
  }
}

async function learnerState(db: D1Database, row: ClassRow, hash: string): Promise<LearnerState> {
  const member = await db
    .prepare(
      `SELECT r.pick, r.confidence, r.reason FROM members m
       LEFT JOIN responses r ON r.class_code = m.class_code AND r.round = ?3 AND r.member_hash = m.member_hash
       WHERE m.class_code = ?1 AND m.member_hash = ?2`,
    )
    .bind(row.code, hash, row.round)
    .first<{ pick: string | null }>()
  if (!member) throw forbidden()
  return {
    role: 'learner',
    pair: pairOf(row),
    round: row.round,
    status: row.status,
    mine: member.pick === null ? null : (member as LearnerState['mine']),
  }
}

async function state({ request, db, now }: ClassContext, code: string): Promise<Response> {
  const hash = await keyHash(request)
  const row = await findClass(db, code, now)
  return json(row.teacher_hash === hash ? await teacherState(db, row) : await learnerState(db, row, hash))
}

async function respond({ request, db, now }: ClassContext, code: string): Promise<Response> {
  const hash = await keyHash(request)
  const body = await readBody(request, parseResponse)
  const row = await findClass(db, code, now)
  if (!classReasons(pairOf(row)).some(({ id }) => id === body.reason)) {
    throw new Problem(400, 'bad_request', 'Something in that request was not right.')
  }
  // The class, the round and the membership are checked again inside the write, so nothing can change in between.
  const { meta } = await db
    .prepare(
      `INSERT INTO responses (class_code, member_hash, round, pick, confidence, reason, updated_at)
       SELECT c.code, m.member_hash, c.round, ?4, ?5, ?6, ?7
       FROM classes c JOIN members m ON m.class_code = c.code AND m.member_hash = ?2
       WHERE c.code = ?1 AND c.round = ?3 AND c.status = 'open' AND c.expires_at > ?7 AND c.pair = ?8
       ON CONFLICT (class_code, round, member_hash) DO UPDATE SET
         pick = excluded.pick, confidence = excluded.confidence, reason = excluded.reason, updated_at = excluded.updated_at`,
    )
    .bind(code, hash, body.round, body.pick, body.confidence, body.reason, now, row.pair)
    .run()
  if (meta.changes === 0) {
    await learnerState(db, row, hash)
    throw moved()
  }
  return json({ saved: true })
}

async function round(context: ClassContext, code: string): Promise<Response> {
  const { request, db, now } = context
  const row = await requireTeacher(context, code)
  const body = await readBody(request, parseRound)
  const run = async (sql: string, ...values: unknown[]) =>
    (await db.prepare(sql).bind(code, row.teacher_hash, body.round, ...values).run()).meta.changes > 0
  const mine = 'code = ?1 AND teacher_hash = ?2 AND round = ?3'
  let done: boolean
  if (body.action === 'pair') {
    const pair = JSON.stringify(body.pair)
    const [update] = await db.batch([
      db
        .prepare(`UPDATE classes SET status = 'open', pair = ?4, round = round + 1, first_round = round + 1 WHERE ${mine}`)
        .bind(code, row.teacher_hash, body.round, pair),
      db
        .prepare('DELETE FROM responses WHERE class_code = ?1 AND round < (SELECT first_round FROM classes WHERE code = ?1)')
        .bind(code),
    ])
    done = (update?.meta.changes ?? 0) > 0
  } else if (body.action === 'show') {
    done = await run(
      `UPDATE classes SET status = 'shown' WHERE ${mine} AND status = 'open'
       AND (SELECT COUNT(*) FROM responses WHERE class_code = ?1 AND round = ?3) >= ?4`,
      MIN_RESPONSES,
    )
    if (!done && row.status === 'open' && row.round === body.round) {
      throw new Problem(409, 'too_few', `Results can be shown after ${MIN_RESPONSES} learners have answered.`)
    }
  } else {
    done = await run(`UPDATE classes SET status = 'open', round = round + 1 WHERE ${mine} AND status = 'shown' AND round = first_round`)
  }
  if (!done) throw moved()
  return json(await teacherState(db, await findClass(db, code, now)))
}

async function end(context: ClassContext, code: string): Promise<Response> {
  const row = await requireTeacher(context, code)
  await context.db.prepare('DELETE FROM classes WHERE code = ?1 AND teacher_hash = ?2').bind(code, row.teacher_hash).run()
  return json({ ended: true })
}

/** Handles /api/class and everything below it. Returns null when the path or method does not exist. */
export function handleClass(context: ClassContext, path: readonly string[]): Promise<Response> | null {
  const { method } = context.request
  if (path.length === 0) return method === 'POST' ? create(context) : null
  const code = parseCode(path[0] as string)
  if (!code || code !== path[0]) throw gone()
  const route = `${method} ${path.slice(1).join('/')}`
  switch (route) {
    case 'POST join':
      return join(context, code)
    case 'GET state':
      return state(context, code)
    case 'POST response':
      return respond(context, code)
    case 'POST round':
      return round(context, code)
    case 'DELETE ':
      return end(context, code)
    default:
      return null
  }
}
