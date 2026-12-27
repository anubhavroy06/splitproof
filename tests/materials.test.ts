// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkClaims, firstProblem } from '../src/shared/arithmetic'
import { applyRule, type Fraction, type RuleId } from '../src/domain/fractions'

const read = (name: string) => readFileSync(`public/${name}.html`, 'utf8')
const fraction = (text: string): Fraction => {
  const [n, d] = text.split('/').map(Number) as [number, number]
  return { n, d }
}
const pairOf = (text: string) => text.split(' ').map(fraction) as [Fraction, Fraction]
/** Kept apart from the app's own comparison, so one mistake cannot hide in both. */
const greater = ([a, b]: [Fraction, Fraction]) => (a.n * b.d === b.n * a.d ? 'equal' : a.n * b.d > b.n * a.d ? 'left' : 'right')

const rows = [...read('follow-up').matchAll(/data-form="(\w)" data-pair="([^"]+)" data-greater="([^"]+)"/g)].map(([, form, pair, answer]) => ({
  form, pair: pairOf(pair as string), text: pair as string, answer,
}))

describe('teacher materials', () => {
  it('has exact answers for every item, printed on its form', () => {
    expect(rows).toHaveLength(6)
    for (const { pair, text, answer } of rows) {
      const side = greater(pair)
      expect(answer).toBe(side === 'equal' ? 'equal' : text.split(' ')[side === 'left' ? 0 : 1])
      expect(read('follow-up')).toContain(`Which is greater, ${text.replace(' ', ' or ')}?`)
    }
  })

  it('gives both forms the same structure', () => {
    const shape = (form: string) =>
      rows.filter((row) => row.form === form).map(({ pair }) => [greater(pair), ...(['larger', 'gap', 'bottom'] as RuleId[]).map((rule) => applyRule(rule, ...pair))])
    expect(shape('A')).toEqual(shape('B'))
    const half = (form: string) => rows.filter((row) => row.form === form).map(({ pair }) => pair.map(({ n, d }) => Math.sign(2 * n - d)))
    expect(half('A')).toEqual(half('B'))
  })

  it('shows where each rule works and where it breaks', () => {
    const cards = [...read('rule-guide').matchAll(/data-rule="(\w+)" data-works="([^"]+)" data-breaks="([^"]+)"/g)]
    expect(cards.map((card) => card[1])).toEqual(['larger', 'gap', 'bottom'])
    for (const [, rule, works, breaks] of cards) {
      expect(applyRule(rule as RuleId, ...pairOf(works as string))).toBe(greater(pairOf(works as string)))
      expect(['left', 'right']).toContain(applyRule(rule as RuleId, ...pairOf(breaks as string)))
      expect(applyRule(rule as RuleId, ...pairOf(breaks as string))).not.toBe(greater(pairOf(breaks as string)))
    }
    expect(applyRule('gap', ...pairOf('1/2 5/8'))).toBe('left')
  })

  it('contains no false number step, and the plan lasts 20 minutes', () => {
    for (const name of ['teacher', 'rule-guide', 'follow-up']) {
      for (const cell of read(name).replace(/<[^>]+>/g, '\n').split('\n')) expect(firstProblem(checkClaims(cell, pairOf('98/99 99/100'))), cell).toBeNull()
      expect(read(name)).not.toMatch(/obviously|simply|\beasy\b/i)
    }
    const minutes = [...read('teacher').matchAll(/data-minutes="(\d+)"/g)].map((match) => Number(match[1]))
    expect(minutes.reduce((sum, value) => sum + value, 0)).toBe(20)
  })
})
