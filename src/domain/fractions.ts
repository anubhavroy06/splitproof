export interface Fraction {
  readonly n: number
  readonly d: number
}
export type Side = 'left' | 'right'
export type Comparison = Side | 'equal'
export type Shortcut = Side | 'undecided'
export type LabId = 'A' | 'B' | 'C' | 'D'
export type RuleId = 'size' | 'larger' | 'gap' | 'bottom'
export type FaultyRule = Exclude<RuleId, 'size'>
/** What a rule says about a pair. Some rules cannot always choose. */
export type Answer = Comparison | 'undecided'

export const RULE_IDS: readonly RuleId[] = ['size', 'larger', 'gap', 'bottom']
export type Classification = 'agree' | 'tie' | 'minimal' | 'other'

function assertFraction(value: Fraction): void {
  const { n, d } = value
  if (!Number.isInteger(n) || !Number.isInteger(d) || n < 1 || d <= n || d > 12) {
    throw new RangeError('A fraction needs whole numbers with 1 <= n < d <= 12')
  }
}

/** Exact order by integer cross-products. */
export function compare(a: Fraction, b: Fraction): Comparison {
  assertFraction(a)
  assertFraction(b)
  const left = a.n * b.d
  const right = b.n * a.d
  if (left === right) return 'equal'
  return left > right ? 'left' : 'right'
}

/** Jo's rule: answers only when both numbers are larger on the same side. */
export function shortcut(a: Fraction, b: Fraction): Shortcut {
  assertFraction(a)
  assertFraction(b)
  if (a.n > b.n && a.d > b.d) return 'left'
  if (a.n < b.n && a.d < b.d) return 'right'
  return 'undecided'
}

/** Fewer missing pieces wins, and the same number missing counts as equal. */
export function gapRule(a: Fraction, b: Fraction): Comparison {
  assertFraction(a)
  assertFraction(b)
  const left = a.d - a.n
  const right = b.d - b.n
  if (left === right) return 'equal'
  return left < right ? 'left' : 'right'
}

/** The smaller bottom number wins. With the same bottom number the rule has nothing to say. */
export function bottomRule(a: Fraction, b: Fraction): Shortcut {
  assertFraction(a)
  assertFraction(b)
  if (a.d === b.d) return 'undecided'
  return a.d < b.d ? 'left' : 'right'
}

const RULES: Readonly<Record<RuleId, (a: Fraction, b: Fraction) => Answer>> = {
  size: compare,
  larger: shortcut,
  gap: gapRule,
  bottom: bottomRule,
}

export function applyRule(rule: RuleId, a: Fraction, b: Fraction): Answer {
  if (!Object.hasOwn(RULES, rule)) throw new RangeError('Unknown rule')
  return RULES[rule](a, b)
}

interface LabDefinition {
  readonly rule: FaultyRule
  readonly start: number
  readonly end: number
  readonly build: (k: number) => readonly [Fraction, Fraction]
}

const LABS: Readonly<Record<LabId, LabDefinition>> = {
  A: { rule: 'larger', start: 5, end: 9, build: (d) => [{ n: 3, d }, { n: 2, d: 4 }] },
  B: { rule: 'larger', start: 8, end: 4, build: (n) => [{ n: 3, d: 5 }, { n, d: 10 }] },
  C: { rule: 'gap', start: 3, end: 6, build: (n) => [{ n: 1, d: 2 }, { n, d: 8 }] },
  D: { rule: 'bottom', start: 1, end: 6, build: (n) => [{ n: 1, d: 3 }, { n, d: 9 }] },
}

function labDefinition(id: LabId): LabDefinition {
  if (!Object.hasOwn(LABS, id)) throw new RangeError('Unknown lab')
  return LABS[id]
}

export const LAB_IDS: readonly LabId[] = ['A', 'B', 'C', 'D']

export const labRule = (id: LabId): FaultyRule => labDefinition(id).rule

/** Every legal setting, ordered from the smallest edit to the largest. */
export function labSettings(id: LabId): readonly number[] {
  const { start, end } = labDefinition(id)
  const step = Math.sign(end - start)
  return Array.from({ length: Math.abs(end - start) + 1 }, (_, i) => start + i * step)
}

export function labPair(id: LabId, k: number): readonly [Fraction, Fraction] {
  if (!labSettings(id).includes(k)) throw new RangeError('Setting outside this lab')
  return labDefinition(id).build(k)
}

export function isStrictReversal(a: Fraction, b: Fraction, rule: RuleId = 'larger'): boolean {
  const truth = compare(a, b)
  const guess = applyRule(rule, a, b)
  return truth !== 'equal' && guess !== 'equal' && guess !== 'undecided' && truth !== guess
}

export function firstReversal(id: LabId): number | undefined {
  return labSettings(id).find((k) => isStrictReversal(...labPair(id, k), labRule(id)))
}

export function classifyLab(id: LabId, k: number): Classification {
  const [a, b] = labPair(id, k)
  if (compare(a, b) === 'equal') return 'tie'
  // An abstention is not an opposite choice, so it is never a reversal.
  if (!isStrictReversal(a, b, labRule(id))) return 'agree'
  return k === firstReversal(id) ? 'minimal' : 'other'
}
