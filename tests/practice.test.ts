// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { proofMessage } from '../src/content/proof'
import { factsFor, type Pair } from '../src/domain/facts'
import { applyRule, compare, type Fraction, type RuleId } from '../src/domain/fractions'
import { createMystery, reduceMystery, suggest, suspects, type MysteryTest } from '../src/domain/mystery'
import { GOALS, goalsFrom, nextPractice, poolFor, seeded, type PracticeItem } from '../src/domain/practice'
import { METHODS, checkProof } from '../src/domain/proof'

const all: Fraction[] = Array.from({ length: 11 }, (_, i) => i + 2).flatMap((d) => Array.from({ length: d - 1 }, (_, i) => ({ n: i + 1, d })))
const every = all.flatMap((a) => all.map((b): Pair => [a, b]))
/** Written separately from the app: compares by cross products only. */
const truth = ([a, b]: Pair) => (a.n * b.d === b.n * a.d ? 'equal' : a.n * b.d > b.n * a.d ? 'left' : 'right')
const side = ({ n, d }: Fraction) => (n + n === d ? 'at' : n + n > d ? 'above' : 'below')

describe('facts and proofs', () => {
  it('gives the right facts for all 4,356 pairs', () => {
    for (const pair of every) {
      const facts = factsFor(pair)
      expect(facts.order).toBe(truth(pair))
      expect(facts.half).toEqual(pair.map(side))
      const { bottom, tops } = facts.common
      pair.forEach(({ n, d }, i) => expect(n * bottom).toBe((tops[i] as number) * d))
      expect(facts.missing.larger).toBe({ left: 'right', right: 'left', equal: 'equal' }[truth(pair)])
    }
  })

  it('completes every true proof by equal-sized pieces and rejects each broken part', () => {
    for (const pair of every) {
      const { common, order } = factsFor(pair)
      const [x, y] = common.tops
      const proof = { method: 'units', bottom: common.bottom, tops: [x, y], conclusion: order } as const
      expect(checkProof(pair, proof).kind).toBe('complete')
      expect(checkProof(pair, { ...proof, bottom: common.bottom * 3, tops: [x * 3, y * 3] }).kind).toBe('complete')
      expect(checkProof(pair, { ...proof, tops: [x + 1, y] })).toMatchObject({ kind: 'step', side: 0 })
      expect(checkProof(pair, { ...proof, bottom: 0 })).toMatchObject({ kind: 'step' })
      expect(checkProof(pair, { ...proof, conclusion: order === 'left' ? 'right' : 'left' }).kind).toBe('conclusion')
    }
  })

  it('accepts one half only when it settles the order', () => {
    for (const pair of every) {
      const sides = pair.map(side) as [ReturnType<typeof side>, ReturnType<typeof side>]
      const { kind } = checkProof(pair, { method: 'half', sides, conclusion: truth(pair) })
      expect(kind, JSON.stringify(pair)).toBe(sides[0] !== sides[1] || sides[0] === 'at' ? 'complete' : 'short')
    }
  })

  it('never lets a count of missing pieces stand as a proof', () => {
    const pair: Pair = [{ n: 1, d: 2 }, { n: 5, d: 8 }]
    expect(checkProof(pair, { method: 'missing', counts: [1, 3], larger: 'right', conclusion: 'left' })).toMatchObject({ kind: 'step', step: 'larger' })
    for (const each of every) {
      const [a, b] = each
      const counts: [number, number] = [a.d - a.n, b.d - b.n]
      const { kind } = checkProof(each, { method: 'missing', counts, larger: factsFor(each).missing.larger, conclusion: truth(each) })
      if (kind === 'complete') continue
      expect(kind).toBe('short')
      expect(counts[0] !== counts[1] && a.d !== b.d).toBe(true)
    }
  })

  it('has calm words for every result', () => {
    const pair: Pair = [{ n: 5, d: 8 }, { n: 4, d: 7 }]
    const results = [{ kind: 'complete' }, { kind: 'conclusion' }, { kind: 'short', why: 'same-side' }, { kind: 'step', step: 'top', side: 0 }, { kind: 'step', step: 'half', side: 1 }] as const
    for (const method of METHODS) for (const result of results) expect(proofMessage(pair, method, result as never)).not.toMatch(/undefined|obvious|simply|easy|wrong/i)
  })
})

describe('fresh practice', () => {
  const run = (seed: number, count: number, goals = goalsFrom(null)) => {
    const random = seeded(seed)
    const items: PracticeItem[] = []
    for (let i = 0; i < count; i++) items.push(nextPractice(goals, items, random))
    return items
  }
  it('repeats exactly for a seed, and never repeats a pair', () => {
    expect(run(7, 25)).toEqual(run(7, 25))
    for (let seed = 0; seed < 50; seed++) {
      const names = run(seed, 25).map(({ pair }) => pair.map(({ n, d }) => `${n}/${d}`).sort().join())
      expect(new Set(names).size).toBe(25)
    }
  })
  it('makes each pair test what it says it tests', () => {
    for (const goal of GOALS) for (const pair of poolFor(goal)) {
      if (goal === 'equal') expect(truth(pair)).toBe('equal')
      else if (goal === 'close') expect([side(pair[0]), truth(pair)]).toEqual([side(pair[1]), expect.not.stringMatching('equal')])
      else expect([applyRule(goal as RuleId, ...pair), truth(pair)].sort()).toEqual(['left', 'right'])
    }
  })
  it('never gives away a recorded pair', () => {
    const recorded = ['3/5,4/9', '4/7,5/8', '3/6,4/8', '1/2,5/8', '2/4,3/5']
    for (const goal of GOALS) for (const pair of poolFor(goal)) expect(recorded).not.toContain(pair.map(({ n, d }) => `${n}/${d}`).sort().join())
  })
  it('balances the greater side', () => {
    for (let seed = 0; seed < 50; seed++) {
      const sides = run(seed, 20).map(({ pair }) => compare(...pair))
      const left = sides.filter((value) => value === 'left').length
      const right = sides.filter((value) => value === 'right').length
      expect(Math.abs(left - right)).toBeLessThanOrEqual(1)
    }
  })
  it('starts with the rule the learner chose', () => {
    expect(goalsFrom([{ reason: 'gap' }] as never)[0]).toBe('gap')
    expect(goalsFrom([{ reason: 'digits' }] as never)[0]).toBe('larger')
  })
})

describe('Mystery Player hints', () => {
  it('always narrows the suspects, never repeats a pair, and settles within three tests', () => {
    for (const secret of ['size', 'larger', 'gap', 'bottom'] as RuleId[]) {
      const tests: MysteryTest[] = []
      while (suspects(tests).length > 1) {
        const hint = suggest(tests)
        if (!hint) throw new Error('No hint')
        expect(applyRule(hint.between[0], ...hint.pair)).not.toBe(applyRule(hint.between[1], ...hint.pair))
        const before = suspects(tests).length
        tests.push({ pair: hint.pair, answer: applyRule(secret, ...hint.pair), guided: false })
        expect(suspects(tests).length).toBeLessThan(before)
      }
      expect(tests.length).toBeLessThanOrEqual(3)
      expect(suspects(tests)).toEqual([secret])
      expect(suggest(tests)).toBeNull()
    }
  })
  it('gives the same hint whatever the hidden rule is, until an answer differs', () => {
    const hints = (['size', 'larger', 'gap', 'bottom'] as RuleId[]).map((rule) => reduceMystery(createMystery(rule), { type: 'hint' }).hint)
    expect(new Set(hints.map((hint) => JSON.stringify(hint))).size).toBe(1)
  })
  it('opens in two steps and counts them', () => {
    let state = createMystery('gap')
    state = reduceMystery(state, { type: 'hint' })
    expect([state.hint?.level, state.hints]).toEqual([1, 1])
    state = reduceMystery(state, { type: 'hint' })
    expect([state.hint?.level, state.hints]).toEqual([2, 2])
    expect(reduceMystery(state, { type: 'hint' }).hints).toBe(2)
  })
})
