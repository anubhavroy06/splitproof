import type { D1Database } from '@cloudflare/workers-types'
import { NEURONS_PER_MILLION, type Step } from './judge'

const DAY = 24 * 60 * 60_000

/** Most compute this site may use in one UTC day, in thousandths of a neuron. The free plan shares 10,000 neurons across the account. */
export const DAILY_BUDGET = 4_000_000
/** The model's own wording around a request. It is far above what was measured. */
const OVERHEAD_TOKENS = 400

const slot = (now: number) => Math.floor(now / DAY)
const ends = (now: number) => (slot(now) + 1) * DAY
const cost = (step: Step, tokens: number) => Math.ceil((tokens * NEURONS_PER_MILLION[step]) / 1000)

/** A token holds at least one byte, so the size of the request in bytes can never be an underestimate. */
export const worstCase = (step: Step, body: unknown): number => cost(step, new TextEncoder().encode(JSON.stringify(body)).length + OVERHEAD_TOKENS)

/** Takes the worst case before a call. One statement checks and adds, so parallel requests cannot pass the limit together. */
export async function reserve(db: D1Database, amount: number, now: number, limit = DAILY_BUDGET): Promise<boolean> {
  if (amount > limit) return false
  const row = await db
    .prepare(
      `INSERT INTO counters (bucket, count, expires_at) VALUES (?1, ?2, ?3)
       ON CONFLICT (bucket) DO UPDATE SET count = count + ?2 WHERE count + ?2 <= ?4
       RETURNING count`,
    )
    .bind(`ai:compute:day:${slot(now)}`, amount, ends(now), limit)
    .first()
  return row !== null
}

/** Gives back what a finished call did not use. A failed or late call keeps its full reservation, because it may still have run. */
export async function settle(db: D1Database, step: Step, reserved: number, tokens: number | null, now: number): Promise<void> {
  if (tokens === null) return
  const unused = reserved - cost(step, tokens)
  if (unused <= 0) return
  await db.prepare('UPDATE counters SET count = MAX(0, count - ?2) WHERE bucket = ?1').bind(`ai:compute:day:${slot(now)}`, unused).run()
}

/** Set when Cloudflare says the shared daily allowance is gone. Both models stop until the next UTC day. */
export const stopForToday = (db: D1Database, now: number) =>
  db.prepare('INSERT OR IGNORE INTO counters (bucket, count, expires_at) VALUES (?1, 1, ?2)').bind(`ai:stop:day:${slot(now)}`, ends(now)).run()

export const isStopped = async (db: D1Database, now: number): Promise<boolean> =>
  (await db.prepare('SELECT 1 FROM counters WHERE bucket = ?1').bind(`ai:stop:day:${slot(now)}`).first()) !== null
