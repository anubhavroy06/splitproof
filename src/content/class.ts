import { compare, type Comparison } from '../domain/fractions'
import { halfSettles } from '../domain/proof'
import type { ReasonId } from '../domain/scoring'
import type { Pair, RoundResult, Tally } from '../shared/api'
import { TRANSFER_ITEMS, followUp } from './lesson'
import { symbol } from './words'

/** `works` means the reason can settle this pair. `partial` is one half on a pair that one half cannot settle. */
export type ReasonKind = 'works' | 'partial' | 'faulty' | 'unsure'

export interface ClassReason {
  readonly id: ReasonId
  readonly text: string
  readonly kind: ReasonKind
}

const kindOf = (id: ReasonId, pair: Pair): ReasonKind => {
  if (id === 'unsure') return 'unsure'
  if (id === 'digits' || id === 'gap') return 'faulty'
  return id === 'half' && !presetFor(pair) && !halfSettles(pair) ? 'partial' : 'works'
}

const GENERAL: readonly Omit<ClassReason, 'kind'>[] = [
  { id: 'digits', text: 'I looked for the larger numbers.' },
  { id: 'half', text: 'I compared each with one half.' },
  { id: 'gap', text: 'I counted the missing pieces.' },
  { id: 'units', text: 'I made equal-sized pieces.' },
  { id: 'unsure', text: 'I’m not sure yet.' },
]

const same = (a: Pair, b: Pair) => a.every((value, i) => value.n === b[i]?.n && value.d === b[i]?.d)

export const presetFor = (pair: Pair) => TRANSFER_ITEMS.find((item) => same(item.pair, pair))

export function classReasons(pair: Pair): readonly ClassReason[] {
  return (presetFor(pair)?.reasons ?? GENERAL).map((reason) => ({ ...reason, kind: kindOf(reason.id, pair) }))
}

const total = (tallies: readonly Tally[]) => tallies.reduce((sum, { count }) => sum + count, 0)

export interface PickSummary {
  readonly side: Comparison
  readonly count: number
  readonly correct: boolean
  readonly reasons: readonly (ClassReason & { readonly count: number; readonly sure: number | null })[]
}

export function summarize(pair: Pair, { tallies }: RoundResult): readonly PickSummary[] {
  const reasons = classReasons(pair)
  const truth = compare(...pair)
  return (['left', 'equal', 'right'] as const).map((side) => {
    const rows = tallies.filter((row) => row.pick === side)
    return {
      side,
      count: total(rows),
      correct: side === truth,
      reasons: (['works', 'partial', 'faulty', 'unsure'] as const).flatMap((kind) =>
        reasons
          .filter((reason) => reason.kind === kind)
          .map((reason) => {
            const chosen = rows.filter((row) => row.reason === reason.id)
            return { ...reason, count: total(chosen), sure: chosen.reduce<number | null>((sum, { sure }) => (sum === null || sure === null ? null : sum + sure), 0) }
          })
          .filter((reason) => reason.count > 0),
      ),
    }
  })
}

const label = (side: Comparison, pair: Pair) => (side === 'equal' ? '“equal”' : symbol(side === 'left' ? pair[0] : pair[1]))

/** The split that a show of hands would hide: one answer, different reasons. */
export function keySplit(pair: Pair, result: RoundResult): string {
  const right = summarize(pair, result).find(({ correct }) => correct) as PickSummary
  if (right.count === 0) return `Nobody chose ${label(right.side, pair)} this time.`
  const works = right.reasons.filter(({ kind }) => kind === 'works').reduce((sum, { count }) => sum + count, 0)
  const verb = presetFor(pair) ? 'selected a valid reason' : 'selected a method that can work'
  const rest = right.count - works
  return `${right.count} chose ${label(right.side, pair)}. ${works} ${verb}${rest === 0 ? '.' : ` and ${rest} did not.`}`
}

/** One question for the class, chosen from the most common faulty reason. */
export function discussion(pair: Pair, { tallies }: RoundResult): string {
  const count = (id: ReasonId) => total(tallies.filter(({ reason }) => reason === id))
  const faulty = (['digits', 'gap'] as const).filter((id) => count(id) > 0).sort((a, b) => count(b) - count(a))[0]
  if (faulty === 'digits') return `Some of you looked at the larger numbers. ${followUp('digits', false, true).replace('your', 'that')}`
  if (faulty === 'gap') return `Some of you counted missing pieces. ${followUp('gap', false, true).replace('your', 'that')}`
  if (count('half') > 0 && classReasons(pair).some(({ id, kind }) => id === 'half' && kind === 'partial')) {
    return 'Some of you used one half. Both fractions are on the same side of it. What else would settle this pair?'
  }
  if (count('unsure') > 0) return followUp('unsure', false, true)
  return presetFor(pair) ? 'Who can prove it a second way?' : 'How did your method settle this pair? Show each step.'
}
