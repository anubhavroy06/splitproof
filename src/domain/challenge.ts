import { applyRule, compare, type Fraction, type FaultyRule } from './fractions'

export interface Challenge {
  readonly rule: FaultyRule
  readonly pair: readonly [Fraction, Fraction]
}

const LINK = /^#\/?challenge=(larger|gap|bottom)\.([1-9]\d?)-([1-9]\d?)\.([1-9]\d?)-([1-9]\d?)$/

/** True when the rule gives an answer and that answer is wrong. Passing on a pair is not a wrong answer. */
export function breaksRule(rule: FaultyRule, [left, right]: Challenge['pair']): boolean {
  const guess = applyRule(rule, left, right)
  return guess !== 'undecided' && guess !== compare(left, right)
}

export const challengeHash = ({ rule, pair: [a, b] }: Challenge): string => `#challenge=${rule}.${a.n}-${a.d}.${b.n}-${b.d}`

/** Reads a challenge link. Anything but a pair that breaks a known rule gives null. */
export function parseChallenge(hash: string): Challenge | null {
  const match = LINK.exec(hash)
  if (!match) return null
  const [a, b, c, d] = match.slice(2).map(Number) as [number, number, number, number]
  if (a >= b || c >= d || b > 12 || d > 12) return null
  const challenge: Challenge = { rule: match[1] as FaultyRule, pair: [{ n: a, d: b }, { n: c, d }] }
  return breaksRule(challenge.rule, challenge.pair) ? challenge : null
}
