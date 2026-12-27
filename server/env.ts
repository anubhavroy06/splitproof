import type { D1Database, Fetcher } from '@cloudflare/workers-types'

export interface DecisionModel {
  run(model: string, input: unknown, options?: { signal?: AbortSignal; gateway?: { id: string; skipCache: boolean; collectLog: boolean } }): Promise<unknown>
}

export interface Env {
  readonly ASSETS: Pick<Fetcher, 'fetch'>
  readonly DB?: D1Database
  readonly AI?: DecisionModel
  /** Keys the visitor hashes used for rate limits. */
  readonly HASH_SECRET?: string
  /** Set to "true" to offer reasoning feedback. Any other value turns it off without a rebuild. */
  readonly AI_ENABLED?: string
  readonly CLASS_ENABLED?: string
  /** Optional name of an AI Gateway in the same account. None exists for this release. */
  readonly AI_GATEWAY?: string
}
