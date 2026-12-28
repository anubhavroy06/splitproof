import type { D1Database } from '@cloudflare/workers-types'
import { Problem } from './http'
import { visitorHash } from './keys'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export const LIMITS = {
  // A whole class can share one school address.
  reasonPerMinute: 30,
  reasonPerDay: 120,
  classesPerDay: 200,
  classesPerVisitor: 10,
  joinsPerMinute: 100,
} as const

export interface Window {
  readonly bucket: string
  readonly limit: number
  readonly period: 'minute' | 'day'
}

/** Counts first and works second. One statement does both, so parallel requests cannot slip past the limit. */
export async function take(db: D1Database, { bucket, limit, period }: Window, now: number): Promise<boolean> {
  const size = period === 'day' ? DAY : MINUTE
  const slot = Math.floor(now / size)
  const row = await db
    .prepare(
      `INSERT INTO counters (bucket, count, expires_at) VALUES (?1, 1, ?2)
       ON CONFLICT (bucket) DO UPDATE SET count = count + 1 WHERE count < ?3
       RETURNING count`,
    )
    .bind(`${bucket}:${period}:${slot}`, (slot + 1) * size, limit)
    .first<{ count: number }>()
  return row !== null
}

export async function takeOrRefuse(db: D1Database, windows: readonly Window[], now: number): Promise<void> {
  for (const window of windows) {
    if (await take(db, window, now)) continue
    const wait = window.period === 'minute' ? Math.ceil((MINUTE - (now % MINUTE)) / 1000) : Math.ceil((DAY - (now % DAY)) / 1000)
    throw new Problem(429, 'slow_down', 'That is as many as SplitProof allows for now. Please try again later.', {
      'Retry-After': String(wait),
    })
  }
}

export async function visitor(request: Request, secret: string, now: number): Promise<string> {
  return visitorHash(secret, request.headers.get('CF-Connecting-IP') ?? 'local', now)
}

/** Removes a few expired rows at a time, so cleanup never makes one request slow. */
export const sweepCounters = (db: D1Database, now: number) =>
  db.prepare('DELETE FROM counters WHERE bucket IN (SELECT bucket FROM counters WHERE expires_at <= ?1 LIMIT 100)').bind(now)
