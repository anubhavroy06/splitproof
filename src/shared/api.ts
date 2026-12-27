import type { Comparison, Fraction } from '../domain/fractions'
import type { Confidence } from '../domain/lesson'
import type { ReasonId } from '../domain/scoring'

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
export const POLL_SECONDS = 5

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
export interface ReasonBody {
  readonly pair: Pair
  readonly text: string
}
/** What the server returns. It holds a label from a fixed list, never text from a model. */
export interface ReasonReply {
  readonly feedback: 'step' | 'valid' | 'whole_number' | 'gap' | 'denominator_only' | 'no_reason' | 'unsure'
  readonly step: string | null
}

export interface Created {
  readonly code: string
  readonly key: string
}
export interface Tally {
  readonly pick: Comparison
  readonly reason: ReasonId
  readonly count: number
  /** How many of these learners said they were sure. */
  readonly sure: number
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
  const input = exact(value, ['pair', 'text'])
  const pair = input && parsePair(input.pair)
  if (!input || !pair || typeof input.text !== 'string') return null
  const text = input.text.trim()
  return text && input.text.length <= REASON_LIMIT ? { pair, text } : null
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
