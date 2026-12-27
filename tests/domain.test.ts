import { verify } from './oracle.mjs'
import { expect, test } from 'vitest'
import { classifyLab, compare, firstReversal, labSettings, shortcut } from '../src/domain/fractions'
import { checkTransfer } from '../src/domain/scoring'
import { fractionName } from '../src/content/words'
import { EXPLAIN_OPTIONS, TRANSFER_ITEMS, followUp } from '../src/content/lesson'
import { isExplanationValid } from '../src/domain/lesson'
import { positionOf } from '../src/ui/NumberLine'

test('the independent oracle agrees on every fraction pair', () => {
  expect(verify({ compare, shortcut, classifyLab, checkTransfer })).toBe(4356)
})

test('settings run from the smallest edit to the largest', () => {
  expect(labSettings('A')).toEqual([5, 6, 7, 8, 9])
  expect(labSettings('B')).toEqual([8, 7, 6, 5, 4])
  expect(firstReversal('A')).toBe(7)
  expect(firstReversal('B')).toBe(5)
})

test('inherited object keys are not accepted as identifiers', () => {
  expect(() => classifyLab('constructor' as 'A', 5)).toThrow()
  expect(checkTransfer('toString', 'left', 'half')).toBe(false)
})

test('each fresh item has one valid reason in a different position', () => {
  const positions = TRANSFER_ITEMS.map(({ id, pair, reasons }) => {
    const truth = compare(...pair)
    const valid = reasons.filter((reason) => checkTransfer(id, truth, reason.id))
    expect(reasons).toHaveLength(4)
    expect(reasons[3]).toEqual({ id: 'unsure', text: 'I’m not sure yet.' })
    expect(valid).toHaveLength(1)
    return reasons.findIndex((reason) => reason === valid[0])
  })
  expect(new Set(positions).size).toBe(3)
})

const OPTION_SETS = [
  ...TRANSFER_ITEMS.map(({ reasons }) => reasons.filter(({ id }) => id !== 'unsure').map(({ text }) => text)),
  EXPLAIN_OPTIONS.map(({ text }) => text),
]

test('length and wording give no clue about which reason is credited', () => {
  for (const options of OPTION_SETS) {
    const lengths = options.map((text) => text.length)
    expect(Math.max(...lengths)).toBeLessThanOrEqual(Math.min(...lengths) * 1.25)
    for (const text of options) {
      expect(text).not.toMatch(/\b(always|never|proves?)\b/i)
      expect(text).toMatch(/^I \w+ [^.]+\. [^.]+\.$/)
    }
  }
})

test('every numerical statement in the options is true', () => {
  const value = (text: string) => {
    if (text === 'one half') return 1 / 2
    const [n, d = 1] = text.split('/').map(Number)
    return (n as number) / d
  }
  let checked = 0
  for (const text of OPTION_SETS.flat()) {
    const amount = String.raw`(\d+(?:\/\d+)?|one half)`
    for (const [, a, relation, b] of text.matchAll(new RegExp(`${amount} is (more than |less than |missing (?:only )?|the same as |)${amount}`, 'g'))) {
      const [x, y] = [value(a as string), value(b as string)]
      const [n, d] = (a as string).split('/').map(Number)
      if (relation === 'more than ') expect(x, text).toBeGreaterThan(y)
      else if (relation === 'less than ') expect(x, text).toBeLessThan(y)
      else if (relation?.startsWith('missing')) expect((d as number) - (n as number), text).toBe(y)
      else expect(x, text).toBe(y)
      checked++
    }
  }
  expect(checked).toBe(25)
})

test('each kind of selection gets its own follow-up question', () => {
  const lines = [
    followUp('digits', false, true), followUp('gap', false, true), followUp('unsure', false, true),
    followUp('half', true, false), followUp('half', true, true),
  ]
  expect(new Set(lines).size).toBe(5)
  // Each suggested pair must defeat the rule it is meant for.
  expect(shortcut({ n: 4, d: 9 }, { n: 3, d: 5 })).toBe('left')
  expect(compare({ n: 4, d: 9 }, { n: 3, d: 5 })).toBe('right')
  expect([2 - 1, 8 - 5]).toEqual([1, 3])
  expect(compare({ n: 1, d: 2 }, { n: 5, d: 8 })).toBe('right')
})

test('two of the five explanations hold up', () => {
  expect(EXPLAIN_OPTIONS.filter(({ id }) => isExplanationValid(id)).map(({ id }) => id)).toEqual(['half', 'units'])
})

test('spoken names and marker positions match the fractions', () => {
  expect(fractionName({ n: 3, d: 5 })).toBe('three fifths')
  expect(fractionName({ n: 1, d: 2 })).toBe('one half')
  expect(fractionName({ n: 35, d: 56 })).toBe('35 fifty-sixths')
  expect(positionOf({ n: 1, d: 2 })).toBe(170)
  expect(positionOf({ n: 3, d: 6 })).toBe(positionOf({ n: 2, d: 4 }))
  expect(positionOf({ n: 3, d: 7 })).toBeCloseTo(10 + (320 * 3) / 7)
})
