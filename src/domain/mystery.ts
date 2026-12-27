import { RULE_IDS, applyRule, type Answer, type Fraction, type RuleId } from './fractions'

export type Pair = readonly [Fraction, Fraction]

export interface MysteryTest {
  readonly pair: Pair
  readonly answer: Answer
  readonly guided: boolean
}

/** Two pairs that separate all four rules, whichever one the player uses. */
export const GUIDED_PAIRS: readonly [Pair, Pair] = [
  [{ n: 5, d: 8 }, { n: 4, d: 7 }],
  [{ n: 1, d: 2 }, { n: 1, d: 3 }],
]

export type MarkCheck =
  | { readonly kind: 'none' }
  | { readonly kind: 'fits'; readonly rule: RuleId }
  | { readonly kind: 'missed'; readonly count: number }
  | { readonly kind: 'right'; readonly left: number }

export type NameCheck =
  | { readonly kind: 'open'; readonly left: number }
  | { readonly kind: 'rule'; readonly test: number }
  | { readonly kind: 'test' }

export interface Suggestion {
  readonly pair: Pair
  /** Two suspects that would answer this pair differently. */
  readonly between: readonly [RuleId, RuleId]
}
/** Hints build up: first the two rules to separate, then a pair that does it. */
export interface Hint extends Suggestion {
  readonly level: 1 | 2
}

export interface Mystery {
  readonly secret: RuleId
  readonly draft: Pair
  readonly tests: readonly MysteryTest[]
  readonly marks: readonly RuleId[]
  readonly markCheck: MarkCheck | null
  readonly nameCheck: NameCheck | null
  readonly hint: Hint | null
  readonly hints: number
  readonly solved: boolean
}

export type MysteryAction =
  | { type: 'draft'; pair: Pair }
  | { type: 'ask' }
  | { type: 'guide' }
  | { type: 'hint' }
  | { type: 'mark'; rule: RuleId }
  | { type: 'check' }
  | { type: 'name'; rule: RuleId; test: number }
  | { type: 'again'; secret: RuleId }

/** Rules that would have given every answer seen so far. */
export function suspects(tests: readonly MysteryTest[]): readonly RuleId[] {
  return RULE_IDS.filter((rule) => tests.every(({ pair, answer }) => applyRule(rule, ...pair) === answer))
}

/** How many suspects each test removed, in order. */
export function removedBy(tests: readonly MysteryTest[]): readonly number[] {
  return tests.map((_, i) => suspects(tests.slice(0, i)).length - suspects(tests.slice(0, i + 1)).length)
}

/** The first test that left exactly one suspect, or -1. */
export function settledAt(tests: readonly MysteryTest[]): number {
  return tests.findIndex((_, i) => suspects(tests.slice(0, i + 1)).length === 1)
}

const PAIRS: readonly Pair[] = (() => {
  const all = Array.from({ length: 11 }, (_, i) => i + 2).flatMap((d) => Array.from({ length: d - 1 }, (_, i) => ({ n: i + 1, d })))
  // Smaller numbers first, so equally useful pairs come out in a friendly order.
  return all.flatMap((a) => all.map((b): Pair => [a, b])).sort((x, y) => x[0].d + x[1].d - y[0].d - y[1].d)
})()

/**
 * The pair that splits the remaining suspects best: the smallest group in the worst case, then the most groups.
 * It looks at the suspects and never at the secret, so a suggestion cannot give the rule away.
 */
export function suggest(tests: readonly MysteryTest[]): Suggestion | null {
  const left = suspects(tests)
  if (left.length < 2) return null
  const same = (a: Pair, b: Pair) => a.every((value, i) => value.n === b[i]?.n && value.d === b[i]?.d)
  let best: { pair: Pair; worst: number; groups: number } | null = null
  for (const pair of PAIRS) {
    if (tests.some((test) => same(test.pair, pair))) continue
    const sizes = new Map<Answer, number>()
    for (const rule of left) {
      const answer = applyRule(rule, ...pair)
      sizes.set(answer, (sizes.get(answer) ?? 0) + 1)
    }
    const worst = Math.max(...sizes.values())
    if (!best || worst < best.worst || (worst === best.worst && sizes.size > best.groups)) best = { pair, worst, groups: sizes.size }
  }
  if (!best || best.groups < 2) return null
  const { pair } = best
  const first = left[0] as RuleId
  const other = left.find((rule) => applyRule(rule, ...pair) !== applyRule(first, ...pair)) as RuleId
  return { pair, between: [first, other] }
}

/** `random` returns a value from 0 up to, but not including, 1. */
export function chooseSecret(random: () => number, previous?: RuleId): RuleId {
  const pool = RULE_IDS.filter((rule) => rule !== previous)
  return pool[Math.floor(random() * pool.length)] as RuleId
}

export function createMystery(secret: RuleId): Mystery {
  return {
    secret,
    draft: [{ n: 2, d: 3 }, { n: 1, d: 4 }],
    tests: [],
    marks: [],
    markCheck: null,
    nameCheck: null,
    hint: null,
    hints: 0,
    solved: false,
  }
}

function checkMarks({ tests, marks }: Mystery): MarkCheck {
  const left = suspects(tests)
  const wrong = marks.find((rule) => left.includes(rule))
  if (wrong) return { kind: 'fits', rule: wrong }
  const missed = RULE_IDS.length - left.length - marks.length
  if (missed > 0) return { kind: 'missed', count: missed }
  return marks.length === 0 ? { kind: 'none' } : { kind: 'right', left: left.length }
}

function checkName({ tests }: Mystery, rule: RuleId, test: number): NameCheck | null {
  const clash = tests.findIndex(({ pair, answer }) => applyRule(rule, ...pair) !== answer)
  if (clash >= 0) return { kind: 'rule', test: clash }
  const left = suspects(tests).length
  if (left > 1) return { kind: 'open', left }
  return test === settledAt(tests) ? null : { kind: 'test' }
}

export function reduceMystery(state: Mystery, action: MysteryAction): Mystery {
  if (action.type === 'again') return createMystery(action.secret)
  if (state.solved) return state
  const run = (pair: Pair, guided: boolean): MysteryTest => ({ pair, guided, answer: applyRule(state.secret, ...pair) })
  switch (action.type) {
    case 'draft':
      return { ...state, draft: action.pair }
    case 'ask':
      return { ...state, tests: [...state.tests, run(state.draft, false)], markCheck: null, nameCheck: null, hint: null }
    case 'guide':
      if (state.tests.some(({ guided }) => guided)) return state
      return {
        ...state,
        tests: [...state.tests, ...GUIDED_PAIRS.map((pair) => run(pair, true))],
        markCheck: null,
        nameCheck: null,
        hint: null,
      }
    case 'hint': {
      if (state.hint) return state.hint.level === 2 ? state : { ...state, hint: { ...state.hint, level: 2 }, hints: state.hints + 1 }
      const next = suggest(state.tests)
      return next ? { ...state, hint: { ...next, level: 1 }, hints: state.hints + 1 } : state
    }
    case 'mark': {
      const marks = state.marks.includes(action.rule)
        ? state.marks.filter((rule) => rule !== action.rule)
        : [...state.marks, action.rule]
      return { ...state, marks, markCheck: null }
    }
    case 'check':
      return { ...state, markCheck: checkMarks(state) }
    case 'name': {
      if (state.tests.length === 0) return state
      const nameCheck = checkName(state, action.rule, action.test)
      return { ...state, nameCheck, solved: nameCheck === null }
    }
  }
}
