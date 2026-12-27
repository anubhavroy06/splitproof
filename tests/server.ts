import { readFileSync, readdirSync } from 'node:fs'
import type { D1Database } from '@cloudflare/workers-types'
import { getPlatformProxy } from 'wrangler'
import { handle } from '../server/app'
import type { Env } from '../server/env'
import type { Pair } from '../src/shared/api'

export const ORIGIN = 'https://splitproof.test'
export const PAIR: Pair = [{ n: 5, d: 8 }, { n: 4, d: 7 }]

/** A real local D1 database with every migration applied. Nothing is written to disk. */
export async function openDatabase() {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({ persist: false })
  const db = proxy.env.DB
  for (const file of readdirSync('migrations').sort()) {
    const sql = readFileSync(`migrations/${file}`, 'utf8')
    await db.batch(sql.split(/;\s*$/m).filter((part) => part.trim()).map((part) => db.prepare(part)))
  }
  return { db, close: () => proxy.dispose() }
}

export interface Reply<T = Record<string, unknown>> {
  readonly status: number
  readonly body: T
  readonly headers: Headers
}
interface Options {
  key?: string
  body?: unknown
  raw?: string
  headers?: Record<string, string>
  ip?: string
}

export function createClient(env: Env, clock: { now: number }, approved = false) {
  return async <T = Record<string, unknown>>(method: string, path: string, options: Options = {}): Promise<Reply<T>> => {
    const { key, body, raw, ip = '203.0.113.7', headers = {} } = options
    const content = raw ?? (body === undefined ? undefined : JSON.stringify(body))
    const response = await handle(
      new Request(`${ORIGIN}/api/${path}`, {
        method,
        headers: {
          Origin: ORIGIN,
          'CF-Connecting-IP': ip,
          ...(content === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(key ? { 'X-Class-Key': key } : {}),
          ...headers,
        },
        body: content,
      }),
      env,
      clock.now,
      approved,
    )
    return { status: response.status, body: (await response.json()) as T, headers: response.headers }
  }
}

export const baseEnv = (db?: D1Database): Env => ({
  ASSETS: { fetch: (async () => Response.json({ project: 'splitproof', buildId: 'abc123' })) as never },
  DB: db,
  HASH_SECRET: 'only-for-tests',
  CLASS_ENABLED: 'true',
  AI_ENABLED: 'false',
})
