import { RULE_IDS, applyRule, compare, isStrictReversal, type Answer, type Comparison, type FaultyRule, type Fraction, type RuleId } from './fractions'

export type Pair = readonly [Fraction, Fraction]
export type Half = 'below' | 'at' | 'above'

/** Changes whenever the meaning of a fact changes, so saved evaluations can name the facts they used. */
export const FACTS_VERSION = 1

/** Everything true about one pair that a proof or a reviewed question may use. All of it is computed exactly. */
export interface FactPack {
  readonly version: typeof FACTS_VERSION
  readonly pair: Pair
  readonly order: Comparison
  readonly half: readonly [Half, Half]
  /** Both fractions over the least common bottom number. */
  readonly common: { readonly bottom: number; readonly tops: readonly [number, number] }
  readonly missing: {
    readonly counts: readonly [number, number]
    /** Which side is missing the larger amount, not the larger count. */
    readonly larger: Comparison
  }
  readonly rules: Readonly<Record<RuleId, Answer>>
}

const divisor = (a: number, b: number): number => (b === 0 ? a : divisor(b, a % b))

export function halfOf({ n, d }: Fraction): Half {
  const side = compare({ n, d }, { n: 1, d: 2 })
  return side === 'equal' ? 'at' : side === 'left' ? 'above' : 'below'
}

export function factsFor(pair: Pair): FactPack {
  const [a, b] = pair
  const order = compare(a, b)
  const bottom = (a.d * b.d) / divisor(a.d, b.d)
  return {
    version: FACTS_VERSION,
    pair,
    order,
    half: [halfOf(a), halfOf(b)],
    common: { bottom, tops: [(a.n * bottom) / a.d, (b.n * bottom) / b.d] },
    missing: { counts: [a.d - a.n, b.d - b.n], larger: order === 'equal' ? 'equal' : order === 'left' ? 'right' : 'left' },
    rules: Object.fromEntries(RULE_IDS.map((rule) => [rule, applyRule(rule, a, b)])) as Record<RuleId, Answer>,
  }
}

/** A pair with small numbers on which the rule picks the wrong side. */
const COUNTEREXAMPLES: Readonly<Record<FaultyRule, Pair>> = {
  larger: [{ n: 4, d: 9 }, { n: 3, d: 5 }],
  gap: [{ n: 1, d: 2 }, { n: 5, d: 8 }],
  bottom: [{ n: 1, d: 2 }, { n: 5, d: 8 }],
}
export function counterexample(rule: FaultyRule): Pair {
  const pair = COUNTEREXAMPLES[rule]
  if (!isStrictReversal(...pair, rule)) throw new Error('This pair does not break the rule')
  return pair
}
