import type { D1Database } from '@cloudflare/workers-types'
import { parseReason, type ReasonReply } from '../src/shared/api'
import { checkArithmetic } from '../src/shared/arithmetic'
import { findPrivate } from '../src/shared/private'
import type { DecisionModel } from './env'
import { Problem, json, readBody } from './http'
import { MODELS, decide, needsSecond, read, request as ask, type Reading, type Step } from './judge'
import { LIMITS, take, takeOrRefuse, visitor } from './limits'

export const TIME_LIMIT = 4000

interface Context {
  readonly request: Request
  readonly db: D1Database
  readonly ai: DecisionModel
  readonly secret: string
  readonly now: number
  readonly timeLimit?: number
}

const resting = () => new Problem(503, 'resting', 'Reasoning feedback is resting. The lesson still works.')
const reply = (feedback: ReasonReply['feedback'], step: string | null = null) => json({ feedback, step } satisfies ReasonReply)

/** The learner's words are used once and never stored or logged, whether this works or fails. */
export async function handleReason({ request, db, ai, secret, now, timeLimit = TIME_LIMIT }: Context): Promise<Response> {
  const { pair, text } = await readBody(request, parseReason)
  if (findPrivate(text)) throw new Problem(400, 'private', 'Take out contact details before you check this.')
  const who = await visitor(request, secret, now)
  await takeOrRefuse(
    db,
    [
      { bucket: `reason:${who}`, limit: LIMITS.reasonPerMinute, period: 'minute' },
      { bucket: `reason:${who}`, limit: LIMITS.reasonPerDay, period: 'day' },
    ],
    now,
  )
  const { wrong } = checkArithmetic(text, pair)
  if (wrong) return reply('step', wrong)
  if (!(await take(db, { bucket: 'ai:first', limit: LIMITS.flashPerDay, period: 'day' }, now))) throw resting()

  const signal = AbortSignal.timeout(timeLimit)
  const late = new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(resting()), { once: true }))
  const label = `${pair[0].n}/${pair[0].d} and ${pair[1].n}/${pair[1].d}`
  const run = async (step: Step): Promise<Reading | null> => {
    try {
      return read(await Promise.race([ai.run(MODELS[step], ask(step, label, text), { signal }), late]))
    } catch {
      return null
    }
  }
  const first = await run('first')
  if (!first) throw resting()
  let second: Reading | null = null
  if (needsSecond(first) && (await take(db, { bucket: 'ai:second', limit: LIMITS.secondPerDay, period: 'day' }, now))) {
    second = await run('second')
  }
  return reply(decide(first, second) ?? 'unsure')
}
