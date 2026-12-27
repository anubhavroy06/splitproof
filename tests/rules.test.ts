import { expect, test } from 'vitest'
import { LAB_COPY } from '../src/content/lesson'
import { PLAYER_OF, SUSPECTS } from '../src/content/rules'
import { RULE_IDS, applyRule, classifyLab, compare, firstReversal, labPair, labRule, labSettings, type RuleId } from '../src/domain/fractions'
import { GUIDED_PAIRS, chooseSecret, createMystery, reduceMystery, removedBy, settledAt, suspects, type Mystery, type MysteryAction } from '../src/domain/mystery'
import { labOutcomes, noPairSeparatesAll, verifyRules } from './oracle-rules.mjs'

test('all four rules match separate arithmetic on every ordered pair', () => {
  expect(verifyRules(applyRule)).toEqual({
    size: { opposite: 0, missedTies: 0 },
    larger: { opposite: 456, missedTies: 78 },
    gap: { opposite: 456, missedTies: 78 },
    bottom: { opposite: 1886, missedTies: 78 },
  })
})

test('every lab starts where the rule works, then reaches a tie, then a reversal', () => {
  for (const [id, rows] of labOutcomes()) {
    expect(labSettings(id)).toEqual(rows.map(([k]) => k))
    expect(rows.map(([k]) => [k, classifyLab(id, k)])).toEqual(rows)
    const order = rows.map(([, outcome]) => outcome)
    expect(order[0]).toBe('agree')
    expect(order.indexOf('tie')).toBeGreaterThan(0)
    expect(order.indexOf('minimal')).toBeGreaterThan(order.indexOf('tie'))
    const start = labPair(id, labSettings(id)[0] as number)
    expect(applyRule(labRule(id), ...start)).toBe(compare(...start))
  }
  expect(['A', 'B', 'C', 'D'].map((id) => firstReversal(id as 'A'))).toEqual([7, 5, 5, 4])
})

test('each lab names its own player and marks the fraction that moves', () => {
  for (const id of ['A', 'B', 'C', 'D'] as const) {
    const copy = LAB_COPY[id]
    const [first, second] = labSettings(id).map((k) => labPair(id, k))
    const moved = first?.[0].n === second?.[0].n && first?.[0].d === second?.[0].d ? 'right' : 'left'
    expect(copy.moving).toBe(moved)
    expect(copy.outcomes.tie.heading).toContain(PLAYER_OF[labRule(id)])
  }
})

const play = (state: Mystery, ...actions: MysteryAction[]) => actions.reduce(reduceMystery, state)
const ask = (n: number, d: number, m: number, e: number): MysteryAction[] => [
  { type: 'draft', pair: [{ n, d }, { n: m, d: e }] }, { type: 'ask' },
]

test('no single pair settles it, and the guided pairs always do', () => {
  expect(noPairSeparatesAll()).toBe(true)
  const answers = RULE_IDS.map((rule) => GUIDED_PAIRS.map((pair) => applyRule(rule, ...pair)).join())
  expect(new Set(answers).size).toBe(4)
  for (const rule of RULE_IDS) {
    const state = play(createMystery(rule), { type: 'guide' }, { type: 'guide' })
    expect(state.tests).toHaveLength(2)
    expect(suspects(state.tests)).toEqual([rule])
    const solved = play(state, { type: 'name', rule, test: settledAt(state.tests) })
    expect(solved.solved).toBe(true)
  }
})

test('a test that rules out nothing is detected', () => {
  const state = play(createMystery('size'), ...ask(5, 8, 4, 7), ...ask(6, 9, 5, 8))
  expect(suspects(state.tests)).toEqual(['size', 'larger'])
  expect(removedBy(state.tests)).toEqual([2, 0])
  expect(settledAt(state.tests)).toBe(-1)
})

test('marks are checked against the evidence', () => {
  const state = play(createMystery('gap'), { type: 'check' })
  expect(state.markCheck).toEqual({ kind: 'none' })
  const tested = play(state, ...ask(1, 2, 5, 8))
  expect(suspects(tested.tests)).toEqual(['gap', 'bottom'])
  expect(play(tested, { type: 'mark', rule: 'gap' }, { type: 'check' }).markCheck).toEqual({ kind: 'fits', rule: 'gap' })
  const one = play(tested, { type: 'mark', rule: 'size' }, { type: 'check' })
  expect(one.markCheck).toEqual({ kind: 'missed', count: 1 })
  const both = play(one, { type: 'mark', rule: 'larger' }, { type: 'check' })
  expect(both.markCheck).toEqual({ kind: 'right', left: 2 })
  expect(play(both, { type: 'mark', rule: 'larger' }).marks).toEqual(['size'])
})

test('naming needs evidence, the right rule and the settling test', () => {
  const start = createMystery('bottom')
  expect(play(start, { type: 'name', rule: 'bottom', test: 0 })).toBe(start)
  const early = play(start, ...ask(1, 2, 5, 8), { type: 'name', rule: 'bottom', test: 0 })
  expect(early).toMatchObject({ solved: false, nameCheck: { kind: 'open', left: 2 } })
  const wrong = play(early, { type: 'name', rule: 'size', test: 0 })
  expect(wrong.nameCheck).toEqual({ kind: 'rule', test: 0 })
  const ready = play(wrong, ...ask(1, 5, 4, 6))
  expect(ready.nameCheck).toBeNull()
  expect(play(ready, { type: 'name', rule: 'bottom', test: 0 }).nameCheck).toEqual({ kind: 'test' })
  const solved = play(ready, { type: 'name', rule: 'bottom', test: 1 })
  expect(solved.solved).toBe(true)
  expect(play(solved, { type: 'ask' })).toBe(solved)
  expect(play(solved, { type: 'again', secret: 'gap' })).toEqual(createMystery('gap'))
})

test('each rule can be chosen, and a new game changes the rule', () => {
  const seen = new Set([0, 0.25, 0.5, 0.75, 0.999].map((value) => chooseSecret(() => value)))
  expect(seen).toEqual(new Set(RULE_IDS))
  for (const previous of RULE_IDS) {
    for (const value of [0, 0.34, 0.67, 0.999]) expect(chooseSecret(() => value, previous)).not.toBe(previous)
  }
})

test('the suspect board describes ties the way each rule behaves', () => {
  const same: Readonly<Record<RuleId, [string, string]>> = {
    size: ['equal', 'Says equal'], larger: ['undecided', 'Can’t decide otherwise'],
    gap: ['equal', 'Says equal'], bottom: ['undecided', 'Can’t decide when they match'],
  }
  for (const rule of RULE_IDS) {
    expect(applyRule(rule, { n: 2, d: 5 }, { n: 2, d: 5 })).toBe(same[rule][0])
    expect(SUSPECTS[rule].does).toContain(same[rule][1])
  }
})
