import type { Comparison, Fraction } from '../domain/fractions'

const NUMBERS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six',
  'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
]
const PARTS: Readonly<Record<number, readonly [string, string]>> = {
  2: ['half', 'halves'],
  3: ['third', 'thirds'],
  4: ['fourth', 'fourths'],
  5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'],
  7: ['seventh', 'sevenths'],
  8: ['eighth', 'eighths'],
  9: ['ninth', 'ninths'],
  10: ['tenth', 'tenths'],
  11: ['eleventh', 'elevenths'],
  12: ['twelfth', 'twelfths'],
  14: ['fourteenth', 'fourteenths'],
  56: ['fifty-sixth', 'fifty-sixths'],
}

export function fractionName({ n, d }: Fraction): string {
  const part = PARTS[d]
  const count = NUMBERS[n] ?? String(n)
  return part ? `${count} ${part[n === 1 ? 0 : 1]}` : `${count} over ${d}`
}

export const symbol = ({ n, d }: Fraction): string => `${n}/${d}`

export function sideSymbol(side: Comparison, pair: readonly [Fraction, Fraction]): string {
  return side === 'equal' ? 'equal' : symbol(side === 'left' ? pair[0] : pair[1])
}

export function orderSentence(side: Comparison, [left, right]: readonly [Fraction, Fraction]): string {
  if (side === 'equal') return `${symbol(left)} and ${symbol(right)} are equal.`
  return side === 'left'
    ? `${symbol(left)} is greater than ${symbol(right)}.`
    : `${symbol(right)} is greater than ${symbol(left)}.`
}
