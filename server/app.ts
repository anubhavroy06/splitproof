import type { Health } from '../src/shared/api'
import { MODEL_FEEDBACK_APPROVED } from '../src/shared/release'
import { handleClass } from './classes'
import type { Env } from './env'
import { handleReason } from './reason'
import { Problem, json, problemResponse, requireSameOrigin } from './http'

const off = () => new Problem(503, 'unavailable', 'This part of SplitProof is resting. The lesson still works.')
const missing = () => new Problem(404, 'not_found', 'There is nothing at this address.')

/** The setting alone is not enough. The reviewed source has to approve model feedback too. */
const modelOn = (env: Env, approved: boolean) => approved && env.AI !== undefined && env.AI_ENABLED === 'true'

async function health(request: Request, env: Env, approved: boolean): Promise<Response> {
  const version = await env.ASSETS.fetch(new URL('/version.json', request.url).href)
  const { buildId } = (await version.json()) as { buildId: string }
  let database = false
  try {
    await env.DB?.prepare('SELECT code FROM classes LIMIT 1').first()
    database = env.DB !== undefined && Boolean(env.HASH_SECRET)
  } catch {
    // Reported as unavailable below.
  }
  return json({
    buildId,
    ai: database && modelOn(env, approved),
    classes: database && env.CLASS_ENABLED === 'true',
  } satisfies Health)
}

async function route(request: Request, env: Env, now: number, approved: boolean): Promise<Response> {
  const path = new URL(request.url).pathname.split('/').slice(2)
  if (request.method !== 'GET') requireSameOrigin(request)
  if (path.length === 1 && path[0] === 'health') {
    if (request.method === 'GET') return health(request, env, approved)
  } else if (path.length === 1 && path[0] === 'reason') {
    if (!env.DB || !env.HASH_SECRET || !env.AI || !modelOn(env, approved)) throw off()
    if (request.method === 'POST') {
      return handleReason({ request, db: env.DB, ai: env.AI, secret: env.HASH_SECRET, now, gateway: env.AI_GATEWAY })
    }
  } else if (path[0] === 'class') {
    if (!env.DB || !env.HASH_SECRET || env.CLASS_ENABLED !== 'true') throw off()
    const response = await handleClass({ request, db: env.DB, secret: env.HASH_SECRET, now }, path.slice(1))
    if (response) return response
  }
  throw missing()
}

export async function handle(request: Request, env: Env, now = Date.now(), approved = MODEL_FEEDBACK_APPROVED): Promise<Response> {
  try {
    return await route(request, env, now, approved)
  } catch (error) {
    if (error instanceof Problem) return problemResponse(error)
    // The name is enough to find a fault. Messages can carry request data, so they are not logged.
    console.error(JSON.stringify({ event: 'api_error', name: error instanceof Error ? error.name : 'unknown' }))
    return problemResponse(new Problem(500, 'server_error', 'Something went wrong here. Please try again in a moment.'))
  }
}
