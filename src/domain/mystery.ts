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

export interface Mystery {
  readonly secret: RuleId
  readonly draft: Pair
  readonly tests: readonly MysteryTest[]
  readonly marks: readonly RuleId[]
  readonly markCheck: MarkCheck | null
  readonly nameCheck: NameCheck | null
  readonly solved: boolean
}

export type MysteryAction =
  | { type: 'draft'; pair: Pair }
  | { type: 'ask' }
  | { type: 'guide' }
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
      return { ...state, tests: [...state.tests, run(state.draft, false)], markCheck: null, nameCheck: null }
    case 'guide':
      if (state.tests.some(({ guided }) => guided)) return state
      return {
        ...state,
        tests: [...state.tests, ...GUIDED_PAIRS.map((pair) => run(pair, true))],
        markCheck: null,
        nameCheck: null,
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
