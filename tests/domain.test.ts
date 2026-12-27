import { verify } from './oracle.mjs'
import { expect, test } from 'vitest'
import { classifyLab, compare, firstReversal, labSettings, shortcut } from '../src/domain/fractions'
import { checkTransfer } from '../src/domain/scoring'
import { fractionName } from '../src/content/words'
import { EXPLAIN_OPTIONS, TRANSFER_ITEMS } from '../src/content/lesson'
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
    expect(valid).toHaveLength(1)
    return reasons.findIndex((reason) => reason === valid[0])
  })
  expect(new Set(positions).size).toBe(3)
})

test('reason options are close enough in length that length is not a clue', () => {
  for (const { reasons } of TRANSFER_ITEMS) {
    const lengths = reasons.map(({ text }) => text.length)
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(20)
  }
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
