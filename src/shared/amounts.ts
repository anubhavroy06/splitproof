import type { Fraction, Pair } from './api'

const COUNTS: Readonly<Record<string, number>> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }
const SIZES: Readonly<Record<string, number>> = {
  half: 2, halve: 2, third: 3, quarter: 4, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, eigth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, '5th': 5, '6th': 6, '7th': 7, '8th': 8, '9th': 9, '10th': 10, '11th': 11, '12th': 12,
}
const TENS: Readonly<Record<string, number>> = { ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }
const WORDED = new RegExp(String.raw`(?<![\p{L}\d/.])(${Object.keys(COUNTS).join('|')}|\d{1,2})\s+(${Object.keys(SIZES).join('|')})s?(?![\p{L}\d])`, 'giu')
const WRITTEN = /(?<![\d./])(\d{1,3})\s*\/\s*(\d{1,3})(?![\d/])/g
const DECIMAL = /(?<![\d./])(?:0?\.(\d{1,4})|(\d{1,2})(?:\.(\d))?\s*(?:%|percent))/gi

interface Shown {
  readonly value: number
  readonly digits: number
}

/** Whether a decimal states this amount, exactly or rounded to two places or more. */
const shows = ({ value, digits }: Shown, { n, d }: Fraction): boolean => {
  const off = Math.abs(value - n / d)
  return off < 1e-9 || (digits > 1 && off < 10 ** -digits)
}
const same = (a: Fraction, b: Fraction): boolean => a.d > 0 && b.d > 0 && a.n * b.d === b.n * a.d

function amountsIn(text: string) {
  const plain = text
    .normalize('NFKC')
    .replace(/⁄/g, '/')
    .replace(new RegExp(String.raw`\b(${Object.keys(TENS).join('|')})\s+percent\b`, 'gi'), (_, word: string) => `${TENS[word.toLowerCase()]}%`)
  const fractions: Fraction[] = [...plain.matchAll(WRITTEN)].map(([, n, d]) => ({ n: Number(n), d: Number(d) }))
  for (const [, count = '', size = ''] of plain.replace(WRITTEN, ' ').matchAll(WORDED)) {
    fractions.push({ n: COUNTS[count.toLowerCase()] ?? Number(count), d: SIZES[size.toLowerCase()] ?? 0 })
  }
  const decimals: Shown[] = [...plain.matchAll(DECIMAL)].map(([, places, whole, tenth]) =>
    places ? { value: Number(`0.${places}`), digits: places.length } : { value: Number(`${whole}.${tenth ?? 0}`) / 100, digits: tenth ? 3 : 2 },
  )
  return { fractions, decimals }
}

/** Exact evidence in the words themselves. `gaps` is the size of both missing parts, `values` is both amounts in a form that compares directly, `conflict` is one of them beside a wrong partner. */
export type Evidence = 'gaps' | 'values' | 'conflict' | null

/**
 * Code can be certain of something a model can only guess: which amounts the words name.
 * It says nothing about whether the writer reasons well with them.
 */
export function evidenceIn(text: string, pair: Pair): Evidence {
  const { fractions, decimals } = amountsIn(text)
  const named = (amount: Fraction) => fractions.some((one) => same(one, amount)) || decimals.some((one) => shows(one, amount))
  const gaps = pair.map(({ n, d }) => ({ n: d - n, d })) as [Fraction, Fraction]
  // When a gap equals one of the two fractions, naming it proves nothing.
  if (gaps.every((gap) => gap.n > 0 && !pair.some((side) => same(side, gap)) && named(gap))) return 'gaps'
  const [a, b] = pair
  if (decimals.some((one) => shows(one, a)) && decimals.some((one) => shows(one, b))) return 'values'
  const shared = fractions.some((one) => same(one, a) && fractions.some((two) => two.d === one.d && same(two, b)))
  if (a.d === b.d || same(a, b)) return null
  if (shared) return 'values'
  // "both over 56, that's 35/56 and 28/56" renames one side correctly and gets the other wrong.
  const renamed = fractions.filter(({ d }) => d > 0 && d !== a.d && d !== b.d && d % a.d === 0 && d % b.d === 0)
  const known = (one: Fraction) => [a, b, ...gaps].some((amount) => same(one, amount))
  return renamed.some((one) => same(one, a) || same(one, b)) && renamed.some((one) => !known(one)) ? 'conflict' : null
}
