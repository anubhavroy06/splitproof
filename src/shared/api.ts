import type { Comparison, Fraction } from '../domain/fractions'
import type { Confidence } from '../domain/lesson'
import type { ReasonId } from '../domain/scoring'
import type { Claim } from './arithmetic'
export type { Fraction }

/** Shapes shared by the browser and the server. The server parses everything it receives with these. */

export type Pair = readonly [Fraction, Fraction]

export interface Health {
  readonly buildId: string
  readonly ai: boolean
  readonly classes: boolean
}

export interface ApiError {
  readonly error: { readonly code: string; readonly message: string }
}

export const BODY_LIMIT = 2048
export const CODE_LENGTH = 6
/** No vowels and no characters that are easy to mix up, such as 0 and O or 1 and I. */
export const CODE_ALPHABET = 'CDFGHJKMNPQRTVWXY34679'
export const MIN_RESPONSES = 5
export const MAX_MEMBERS = 60
/** Below this many learners in one group, how sure they were is left out. */
export const MIN_SURE = 3
/** Seconds between reads. Only a teacher waiting for votes needs quick news. */
export const POLL_SECONDS = { counting: 5, showing: 20, learner: 12 } as const

/** Rises with every change a teacher makes, so an older reply can be told apart from a newer one. */
export const revisionOf = ({ round, status }: { readonly round: number; readonly status: ClassStatus }): number => round * 2 + (status === 'shown' ? 1 : 0)

export type ClassStatus = 'open' | 'shown'

export interface CreateBody {
  readonly pair: Pair
}
export interface ResponseBody {
  readonly round: number
  readonly pick: Comparison
  readonly confidence: Confidence
  readonly reason: ReasonId
}
export type RoundBody =
  | { readonly action: 'show' | 'again'; readonly round: number }
  | { readonly action: 'pair'; readonly round: number; readonly pair: Pair }

export const REASON_LIMIT = 280
/** The only tasks whose words the server accepts. Each one comes after its answers are locked. */
export const REASON_TASKS = { t2: [{ n: 5, d: 8 }, { n: 4, d: 7 }] } as const satisfies Record<string, Pair>
export type ReasonTask = keyof typeof REASON_TASKS
export interface ReasonBody {
  readonly version: 2
  readonly task: ReasonTask
  readonly text: string
}
export const FEEDBACK_IDS = [
  'claim', 'instruction', 'answer_only', 'thin', 'quoted',
  'half', 'same_pieces', 'missing_size', 'whole_number', 'missing_count', 'piece_size_only', 'none', 'ask_size', 'unsure',
] as const
export type FeedbackId = (typeof FEEDBACK_IDS)[number]
/** Names one reviewed message. It never holds text from a model. */
export interface ReasonReply {
  readonly version: 2
  readonly source: 'code' | 'model'
  readonly feedback: FeedbackId
  readonly claim: Claim | null
}

export interface Created {
  readonly code: string
  readonly key: string
}
export interface Tally {
  readonly pick: Comparison
  readonly reason: ReasonId
  readonly count: number
  /** How many of these learners said they were sure, or null when the group is too small to say. */
  readonly sure: number | null
}
export interface RoundResult {
  readonly round: number
  readonly tallies: readonly Tally[]
}
export interface TeacherState {
  readonly role: 'teacher'
  readonly pair: Pair
  readonly round: number
  readonly firstRound: number
  readonly status: ClassStatus
  readonly joined: number
  readonly received: number
  readonly results: readonly RoundResult[]
}
export interface LearnerState {
  readonly role: 'learner'
  readonly pair: Pair
  readonly round: number
  readonly status: ClassStatus
  readonly mine: Omit<ResponseBody, 'round'> | null
}
export type ClassState = TeacherState | LearnerState

const PICKS: readonly unknown[] = ['left', 'equal', 'right']
const CONFIDENCES: readonly unknown[] = ['guessing', 'unsure', 'sure']

/** Accepts a plain object with exactly these keys and nothing else. */
function exact<K extends string>(value: unknown, keys: readonly K[]): Record<K, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const own = Object.keys(value)
  return own.length === keys.length && keys.every((key) => Object.hasOwn(value, key)) ? (value as Record<K, unknown>) : null
}

export function parseFraction(value: unknown): Fraction | null {
  const input = exact(value, ['n', 'd'])
  if (!input) return null
  const { n, d } = input
  if (typeof n !== 'number' || typeof d !== 'number' || !Number.isInteger(n) || !Number.isInteger(d)) return null
  return n >= 1 && d > n && d <= 12 ? { n, d } : null
}

export function parsePair(value: unknown): Pair | null {
  if (!Array.isArray(value) || value.length !== 2) return null
  const left = parseFraction(value[0])
  const right = parseFraction(value[1])
  return left && right ? [left, right] : null
}

export function parseCode(value: string): string | null {
  const code = value.replace(/[\s-]/g, '').toUpperCase()
  return code.length === CODE_LENGTH && [...code].every((letter) => CODE_ALPHABET.includes(letter)) ? code : null
}

const isRound = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 1 && value < 1e6

export function parseEmpty(value: unknown): Record<never, unknown> | null {
  return exact(value, [])
}

export function parseCreate(value: unknown): CreateBody | null {
  const input = exact(value, ['pair'])
  const pair = input && parsePair(input.pair)
  return pair ? { pair } : null
}

export function parseReason(value: unknown): ReasonBody | null {
  const input = exact(value, ['version', 'task', 'text'])
  if (!input || input.version !== 2 || typeof input.task !== 'string' || typeof input.text !== 'string') return null
  if (!Object.hasOwn(REASON_TASKS, input.task) || !input.text.trim() || input.text.length > REASON_LIMIT) return null
  return { version: 2, task: input.task as ReasonTask, text: input.text }
}

/** The browser checks a reply as strictly as the server checks a request. */
export function parseReasonReply(value: unknown): Pick<ReasonReply, 'source' | 'feedback'> | null {
  const input = exact(value, ['version', 'source', 'feedback', 'claim'])
  if (!input || input.version !== 2 || (input.source !== 'code' && input.source !== 'model')) return null
  return FEEDBACK_IDS.includes(input.feedback as FeedbackId) ? { source: input.source, feedback: input.feedback as FeedbackId } : null
}

/** The reason is checked separately, because the allowed list depends on the pair. */
export function parseResponse(value: unknown): ResponseBody | null {
  const input = exact(value, ['round', 'pick', 'confidence', 'reason'])
  if (!input || !isRound(input.round) || !PICKS.includes(input.pick) || !CONFIDENCES.includes(input.confidence)) return null
  if (typeof input.reason !== 'string') return null
  return input as unknown as ResponseBody
}

export function parseRound(value: unknown): RoundBody | null {
  const plain = exact(value, ['action', 'round'])
  if (plain) {
    const { action, round } = plain
    return (action === 'show' || action === 'again') && isRound(round) ? { action, round } : null
  }
  const input = exact(value, ['action', 'round', 'pair'])
  const pair = input && parsePair(input.pair)
  return input && pair && input.action === 'pair' && isRound(input.round) ? { action: 'pair', round: input.round, pair } : null
}
