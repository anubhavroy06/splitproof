import type { Answer, Classification, Fraction, LabId, RuleId } from '../src/domain/fractions'

export function verifyRules(
  applyRule: (rule: RuleId, a: Fraction, b: Fraction) => Answer,
): Record<RuleId, { opposite: number; missedTies: number }>
export function labOutcomes(): [LabId, [number, Classification][]][]
export function noPairSeparatesAll(): boolean
