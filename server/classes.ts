import type { D1Database } from '@cloudflare/workers-types'
import { classReasons } from '../src/content/class'
import {
  MAX_MEMBERS,
  MIN_RESPONSES,
  MIN_SURE,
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
  type RoundBody,
  type RoundResult,
  type Tally,
  type TeacherState,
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

const pairOf = (row: Pick<ClassRow, 'pair'>): Pair => {
  const pair = parsePair(JSON.parse(row.pair))
  if (!pair) throw new Error('Stored pair is not valid')
  return pair
}

/** Deletes a few closed classes at a time. A closed class is already unreachable, whether or not this has run yet. */
const sweep = (db: D1Database, now: number) =>
  db.batch([
    db.prepare('DELETE FROM classes WHERE code IN (SELECT code FROM classes WHERE expires_at <= ?1 ORDER BY expires_at LIMIT 5)').bind(now),
    sweepCounters(db, now),
  ])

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
  await sweep(db, now)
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

interface Row {
  readonly [column: string]: unknown
}

/**
 * One batch is one transaction, so the round, the counts and the results always describe the same moment.
 * Every query finds the round for itself instead of trusting an earlier read. Returns null for any other key.
 */
async function teacherState(db: D1Database, code: string, hash: string, now: number): Promise<ClassState | null> {
  const mine = 'c.code = ?1 AND c.teacher_hash = ?2 AND c.expires_at > ?3'
  const [found, shown] = await db.batch<Row>([
    db
      .prepare(
        `SELECT c.code, c.teacher_hash, c.round, c.first_round, c.pair, c.status,
           (SELECT COUNT(*) FROM members WHERE class_code = c.code) AS joined,
           (SELECT COUNT(*) FROM responses WHERE class_code = c.code AND round = c.round) AS received
         FROM classes c WHERE ${mine}`,
      )
      .bind(code, hash, now),
    db
      .prepare(
        `SELECT r.round, r.pick, r.reason, COUNT(*) AS count, SUM(r.confidence = 'sure') AS sure
         FROM classes c JOIN responses r ON r.class_code = c.code AND r.round BETWEEN c.first_round AND c.round - (c.status = 'open')
         WHERE ${mine} GROUP BY r.round, r.pick, r.reason ORDER BY r.round, r.pick, r.reason`,
      )
      .bind(code, hash, now),
  ])
  const row = found?.results[0] as (ClassRow & { joined: number; received: number }) | undefined
  if (!row) return null
  const results = new Map<number, Tally[]>()
  for (const { round, ...tally } of (shown?.results ?? []) as unknown as (Tally & { round: number })[]) {
    // Two people who share an answer and a reason could otherwise work out how sure the other one was.
    results.set(round, [...(results.get(round) ?? []), { ...tally, sure: tally.count < MIN_SURE ? null : tally.sure }])
  }
  return {
    role: 'teacher',
    pair: pairOf(row),
    round: row.round,
    firstRound: row.first_round,
    status: row.status,
    joined: row.joined,
    received: row.received,
    results: [...results].map(([round, tallies]): RoundResult => ({ round, tallies })),
  }
}

/** One statement, for the same reason. Returns null for a key that is not a learner in this class. */
async function learnerState(db: D1Database, code: string, hash: string, now: number): Promise<LearnerState | null> {
  const row = await db
    .prepare(
      `SELECT c.pair, c.round, c.status, r.pick, r.confidence, r.reason
       FROM classes c JOIN members m ON m.class_code = c.code AND m.member_hash = ?2
       LEFT JOIN responses r ON r.class_code = c.code AND r.round = c.round AND r.member_hash = m.member_hash
       WHERE c.code = ?1 AND c.expires_at > ?3`,
    )
    .bind(code, hash, now)
    .first<Pick<ClassRow, 'pair' | 'round' | 'status'> & Partial<NonNullable<LearnerState['mine']>>>()
  if (!row) return null
  const { pick, confidence, reason } = row
  return {
    role: 'learner',
    pair: pairOf(row),
    round: row.round,
    status: row.status,
    mine: pick && confidence && reason ? { pick, confidence, reason } : null,
  }
}

async function state({ request, db, now }: ClassContext, code: string): Promise<Response> {
  const hash = await keyHash(request)
  const found = (await learnerState(db, code, hash, now)) ?? (await teacherState(db, code, hash, now))
  if (found) return json(found)
  await findClass(db, code, now)
  throw forbidden()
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
    if (!(await learnerState(db, code, hash, now))) throw forbidden()
    throw moved()
  }
  return json({ saved: true })
}

/** A lost reply makes a teacher press the button again. That must not look like an error, or do the same thing twice. */
function alreadyDone(body: RoundBody, { round, firstRound, status, pair }: TeacherState): boolean {
  if (body.action === 'show') return status === 'shown' && round === body.round
  if (status !== 'open' || round !== body.round + 1) return false
  if (body.action === 'pair') return firstRound === round && JSON.stringify(pair) === JSON.stringify(body.pair)
  return firstRound === body.round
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
  } else {
    done = await run(`UPDATE classes SET status = 'open', round = round + 1 WHERE ${mine} AND status = 'shown' AND round = first_round`)
  }
  const latest = await teacherState(db, code, row.teacher_hash, now)
  if (!latest || latest.role !== 'teacher') throw gone()
  if (!done && !alreadyDone(body, latest)) {
    if (body.action === 'show' && latest.status === 'open' && latest.round === body.round) {
      throw new Problem(409, 'too_few', `Results can be shown after ${MIN_RESPONSES} learners have answered.`)
    }
    throw moved()
  }
  return json(latest)
}

async function end(context: ClassContext, code: string): Promise<Response> {
  const row = await requireTeacher(context, code)
  await context.db.prepare('DELETE FROM classes WHERE code = ?1 AND teacher_hash = ?2').bind(code, row.teacher_hash).run()
  await sweep(context.db, context.now)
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
