import type { D1Database } from '@cloudflare/workers-types'
import { REASON_TASKS, parseReason, type ReasonReply } from '../src/shared/api'
import { routeWords } from '../src/shared/route'
import { isStopped, reserve, settle, stopForToday, worstCase } from './budget'
import type { DecisionModel } from './env'
import { Problem, json, readBody } from './http'
import { MODELS, decide, read, request as ask, weigh, type Reading, type Step } from './judge'
import { LIMITS, takeOrRefuse, visitor } from './limits'

export const TIME_LIMIT = 4000

interface Context {
  readonly request: Request
  readonly db: D1Database
  readonly ai: DecisionModel
  readonly secret: string
  readonly now: number
  readonly gateway?: string
  readonly timeLimit?: number
}

type Failure = 'busy' | 'malformed' | 'late' | 'spent' | 'refused'
type Attempt = { readonly reading: Reading } | { readonly failure: Failure }

const resting = () => new Problem(503, 'resting', 'Reasoning feedback is resting. The lesson still works.')
const reply = (body: Omit<ReasonReply, 'version'>) => json({ version: 2, ...body } satisfies ReasonReply)

/** Sorts a provider error by its documented code or status. Its message is never shown or logged. */
export function classify(error: unknown): Failure {
  const { message = '', status } = (typeof error === 'object' && error !== null ? error : {}) as { message?: unknown; status?: unknown }
  const code = /\b(\d{4})\b/.exec(String(message))?.[1] ?? ''
  if (code === '3036') return 'spent'
  if (code === '3040') return 'busy'
  if (code === '3007' || code === '3008') return 'late'
  if (code) return 'refused'
  if (status === 429 || (typeof status === 'number' && status >= 500)) return 'busy'
  return typeof status === 'number' ? 'refused' : 'busy'
}

/** Only `[a-z0-9-]` names, so a setting can never become an address. */
const gatewayOptions = (id: string | undefined) => (id && /^[a-z0-9-]{1,64}$/.test(id) ? { gateway: { id, skipCache: true, collectLog: false } } : {})

/** The learner's words are used once and never stored or logged, whether this works or fails. */
export async function handleReason({ request, db, ai, secret, now, gateway, timeLimit = TIME_LIMIT }: Context): Promise<Response> {
  const signal = AbortSignal.timeout(timeLimit)
  const { task, text } = await readBody(request, parseReason)
  const pair = REASON_TASKS[task]
  const route = routeWords(text, pair)
  if (route.kind === 'block') throw new Problem(400, route.code === 'private' ? 'private' : 'bad_request', 'Take out personal details before you check this.')
  if (route.kind === 'local') return reply({ source: 'code', feedback: 'claim', claim: route.claim })
  if (route.kind === 'clarify') return reply({ source: 'code', feedback: route.code, claim: null })

  const who = await visitor(request, secret, now)
  await takeOrRefuse(
    db,
    [
      { bucket: `reason:${who}`, limit: LIMITS.reasonPerMinute, period: 'minute' },
      { bucket: `reason:${who}`, limit: LIMITS.reasonPerDay, period: 'day' },
    ],
    now,
  )
  if (await isStopped(db, now)) throw resting()

  const late = new Promise<Attempt>((resolve) => signal.addEventListener('abort', () => resolve({ failure: 'late' }), { once: true }))
  const run = async (step: Step): Promise<Attempt> => {
    if (signal.aborted) return { failure: 'late' }
    const body = ask(step, { pair, text: text.trim() })
    const reserved = worstCase(step, body)
    if (!(await reserve(db, reserved, now))) return { failure: 'spent' }
    const call = async (): Promise<Attempt> => {
      try {
        const reading = read(await ai.run(MODELS[step], body, { signal, ...gatewayOptions(gateway) }))
        if (!reading) return { failure: 'malformed' }
        await settle(db, step, reserved, reading.tokens, now)
        return { reading }
      } catch (error) {
        const failure = signal.aborted ? 'late' : classify(error)
        if (failure === 'spent') await stopForToday(db, now)
        return { failure }
      }
    }
    return Promise.race([call(), late])
  }

  // Two calls at most, whatever happens. A model that refuses, or an account that is out of allowance, is never worked around.
  const first = await run('first')
  if ('failure' in first) {
    if (first.failure !== 'busy' && first.failure !== 'malformed') throw resting()
    const other = await run('second')
    if ('failure' in other) throw resting()
    const { judgement, open } = weigh(other.reading)
    return reply({ source: 'model', feedback: open ? 'unsure' : judgement, claim: null })
  }
  if (!weigh(first.reading).open) return reply({ source: 'model', feedback: decide(first.reading, null), claim: null })
  const second = await run('second')
  return reply({ source: 'model', feedback: decide(first.reading, 'reading' in second ? second.reading : null), claim: null })
}
