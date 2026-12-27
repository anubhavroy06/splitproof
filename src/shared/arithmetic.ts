import type { Pair } from './api'

/**
 * Finds statements such as "5/8 = 35/56" or "4 x 5 = 20" in a learner's words and checks them exactly.
 * It skips anything it cannot read with certainty, because a wrong correction is worse than none.
 */

interface Value {
  readonly n: bigint
  readonly d: bigint
}
interface Operand extends Value {
  readonly kind: 'whole' | 'fraction' | 'decimal'
  /** One unit in the last decimal place, for decimals only. */
  readonly unit?: Value
}
type Relation = '=' | '<' | '>' | '≤' | '≥'
interface Side {
  readonly value: Value
  readonly text: string
  readonly alone: Operand | null
}

export interface ArithmeticCheck {
  readonly checked: number
  /** The first false statement, rebuilt from its numbers and signs only. */
  readonly wrong: string | null
}

const NUMBER = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`
const OPERAND = String.raw`${NUMBER}(?:\s*/\s*\d+|\s*%)?`
const SIDE = new RegExp(String.raw`${OPERAND}(?:\s*[-+*:]\s*${OPERAND})*`, 'y')
const RELATION = /\s*(<=|>=|≤|≥|=(?![=>])|<(?![=>])|>(?!=))\s*/y
/** A unit after a number changes its meaning, as in "4/8 = 4 pieces". */
const UNIT_AHEAD = /^\s*(?!(?:and|so|but|because|then|while|or|which|is|equals|aur)\b)\p{L}/u
const NOT_CLEAN_BEFORE = /(?:[\d./,%)*:+-]|\bof|\bnot|[=<>~≠≈])\s*$|\p{L}$/u
const NOT_CLEAN_AFTER = /^(?:\s*[/*:+(]|\s*-\s*[\d(]|[.,]\d|\d|\s+\d|\s+of\b)/

const WORDS: readonly (readonly [RegExp, string])[] = [
  [/(?<=\d%?)\s+is\s+(?:greater|bigger|larger|more)\s+than\s+(?=[\d.])/gi, ' > '],
  [/(?<=\d%?)\s+is\s+(?:less|smaller)\s+than\s+(?=[\d.])/gi, ' < '],
  [/(?<=\d%?)\s+(?:equals|is\s+equal\s+to|is\s+the\s+same\s+as)\s+(?=[\d.])/gi, ' = '],
]

function normalize(text: string): string {
  let clean = text
    .slice(0, 1000)
    .replace(/[¼-¾⅐-⅞]/g, ' $& ')
    .normalize('NFKC')
    .replace(/[\u2044\u2215]/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/÷/g, ':')
    .replace(/[×∙·⋅]/g, '*')
    .replace(/([\d)]\s*)x(\s*(?=[\d(]))/gi, '$1*$2')
  for (const [words, sign] of WORDS) clean = clean.replace(words, sign)
  return clean
}

const times = (a: Value, b: Value): Value => ({ n: a.n * b.n, d: a.d * b.d })
const compareValues = (a: Value, b: Value): bigint => a.n * b.d - b.n * a.d
const minus = (a: Value, b: Value): Value => ({ n: a.n * b.d - b.n * a.d, d: a.d * b.d })

function operand(text: string): Operand | null {
  const compact = text.replace(/\s/g, '')
  if (compact.length > 14) return null
  const percent = compact.endsWith('%')
  const [top, bottom] = compact.replace('%', '').split('/') as [string, string | undefined]
  const [whole, digits = ''] = top.split('.') as [string, string | undefined]
  const scale = 10n ** BigInt(digits.length) * (percent ? 100n : 1n)
  const n = BigInt(`${whole}${digits}`)
  if (bottom === undefined) {
    if (!digits && !percent) return { n, d: 1n, kind: 'whole' }
    return { n, d: scale, kind: 'decimal', unit: { n: 1n, d: scale } }
  }
  if (digits || BigInt(bottom) === 0n) return null
  return { n, d: BigInt(bottom), kind: 'fraction' }
}

function side(text: string): Side | null {
  const parts = text.match(new RegExp(`${OPERAND}|[-+*:]`, 'g')) ?? []
  const terms: Value[] = []
  let first: Operand | null = null
  for (let i = 0; i < parts.length; i += 2) {
    const next = operand(parts[i] as string)
    if (!next) return null
    first ??= next
    const sign = i === 0 ? '+' : parts[i - 1]
    if (sign === '*' || sign === ':') {
      if (sign === ':' && next.n === 0n) return null
      const last = terms.pop() as Value
      terms.push(times(last, sign === '*' ? next : { n: next.d, d: next.n }))
    } else {
      terms.push(sign === '-' ? { n: -next.n, d: next.d } : next)
    }
  }
  const value = terms.reduce((sum, term) => ({ n: sum.n * term.d + term.n * sum.d, d: sum.d * term.d }), { n: 0n, d: 1n })
  const shown = parts.map((part) => (/^[-+*:]$/.test(part) ? ` ${{ '*': '×', ':': '÷', '-': '−' }[part] ?? part} ` : part.replace(/\s/g, ''))).join('')
  return { value, text: shown, alone: parts.length === 1 ? first : null }
}

/** Decimals may be rounded or cut short, so 4/7 = 0.57 and 2/3 = 0.66 both pass. */
function holds(left: Side, relation: Relation, right: Side): boolean {
  const order = compareValues(left.value, right.value)
  if (relation === '=') {
    if (order === 0n) return true
    const unit = left.alone?.unit ?? right.alone?.unit
    if (!unit) return false
    const gap = minus(left.value, right.value)
    return compareValues({ n: gap.n < 0n ? -gap.n : gap.n, d: gap.d }, unit) < 0n
  }
  return { '<': order < 0n, '>': order > 0n, '≤': order <= 0n, '≥': order >= 0n }[relation]
}

export function checkArithmetic(text: string, pair: Pair): ArithmeticCheck {
  const input = normalize(text)
  const given = pair.map(({ n, d }) => `${n}/${d}`)
  let checked = 0
  let at = 0
  while (at < input.length) {
    SIDE.lastIndex = at
    let match = SIDE.exec(input)
    if (!match) {
      at++
      continue
    }
    let end = SIDE.lastIndex
    let left = NOT_CLEAN_BEFORE.test(input.slice(0, at)) ? null : side(match[0])
    for (;;) {
      RELATION.lastIndex = end
      const relation = RELATION.exec(input)
      if (!relation) break
      SIDE.lastIndex = RELATION.lastIndex
      match = SIDE.exec(input)
      if (!match) break
      end = SIDE.lastIndex
      const after = input.slice(end)
      const unclear = NOT_CLEAN_AFTER.test(after) || UNIT_AHEAD.test(after)
      const right = unclear ? null : side(match[0])
      // The answer to the puzzle itself is not a step, and the page already shows it.
      const conclusion = left && right && given.includes(left.text) && given.includes(right.text)
      if (left && right && !conclusion) {
        checked++
        const sign = relation[1] === '<=' ? '≤' : relation[1] === '>=' ? '≥' : (relation[1] as Relation)
        if (!holds(left, sign, right)) return { checked, wrong: `${left.text} ${sign} ${right.text}` }
      }
      left = right
    }
    at = end
  }
  return { checked, wrong: null }
}
