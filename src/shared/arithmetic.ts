import type { Pair } from './api'

/**
 * Finds number statements such as "5/8 = 35/56" in a learner's words and checks each one exactly.
 * A right number step is not a proof, so nothing here judges the reasoning around it.
 * Anything that cannot be read with certainty is reported as unread, because a wrong correction is worse than none.
 */

export type Verdict =
  | 'true'
  | 'false'
  /** An approximation that says it is one, and is right to its last digit. */
  | 'rounded'
  /** An equals sign where the decimal is only close, as in 4/7 = 0.57. */
  | 'close'
  /** Division by zero. */
  | 'undefined'
export interface Claim {
  /** Rebuilt from numbers and signs only, so it is safe to show. */
  readonly text: string
  /** A conclusion compares the two fractions in the task. Everything else is a step. */
  readonly kind: 'step' | 'conclusion'
  readonly verdict: Verdict
  /** What is true instead, for a false or close statement. */
  readonly instead: string | null
}
export type Unread = 'negated' | 'reported' | 'supposed' | 'question' | 'unclear'
export interface ClaimReport {
  readonly claims: readonly Claim[]
  readonly unread: readonly Unread[]
}

interface Value {
  readonly n: bigint
  readonly d: bigint
}
interface NumberToken extends Value {
  readonly type: 'number'
  readonly text: string
  readonly kind: 'whole' | 'fraction' | 'decimal'
  /** One unit in the last place shown. */
  readonly unit: Value
  readonly unfinished: boolean
}
type Relation = '=' | '<' | '>' | '≤' | '≥' | '≠' | '≈'
type Token = (
  | NumberToken
  | { readonly type: 'operator'; readonly text: '+' | '-' | '*' | ':' }
  | { readonly type: 'relation'; readonly text: Relation }
  | { readonly type: 'word' | 'open' | 'close' | 'end' | 'comma' | 'quote' | 'junk'; readonly text: string }
) & { readonly spaced: boolean }

interface Expression {
  /** Null means the expression divides by zero. */
  readonly value: Value | null
  readonly text: string
  readonly alone: NumberToken | null
  readonly next: number
}

const LIMITS = { characters: 1000, digits: 9, depth: 4, operators: 8, claims: 12 } as const

const PHRASES: readonly (readonly [RegExp, string])[] = [
  [/(?<=[\d%)])\s+is\s+(?:greater|bigger|larger|more)\s+than\s+(?=[\d.(])/gi, ' > '],
  [/(?<=[\d%)])\s+is\s+(?:less|smaller)\s+than\s+(?=[\d.(])/gi, ' < '],
  [/(?<=[\d%)])\s+(?:is|=)\s+(?:about|around|roughly|nearly|approximately|almost)\s+(?=[\d.(])/gi, ' ≈ '],
  [/(?<=[\d%)])\s+(?:equals|is\s+equal\s+to|is\s+the\s+same\s+as)\s+(?=[\d.(])/gi, ' = '],
]


const ENDS = String.raw`(?=\s*(?:$|[.,;!?\n](?!\d)|(?:and(?!\s+a\b)|so|but|because|cos|cuz|which|while|whereas|then)\b))`
/** A claim about a fraction starts a clause. In "the leftover for 3/4 is 25%", the number belongs to the leftover. */
const STARTS = String.raw`(?<=^|[.,;!?\n]\s*|\b(?:and|so|but|because|cos|cuz|since|as|that|then|think|know|cause)\s+)`
const GAP_BEFORE = /\b(?:left|leftovers?|missing|remain\w*|gaps?|short|empty|blank|unshaded|uncovered|not|away|need\w*)\b[^.;!?\n]*$/i
/** In a sentence, "is" before a decimal means about. Learners say "4/7 is 0.57", and that is right to two places. */
const IS_DECIMAL = new RegExp(String.raw`${STARTS}(\d{1,9}\/\d{1,9})\s+(?:is|was|makes|comes\s+to)\s+((?:0?\.\d{1,8}|\d{1,3}(?:\.\d{1,6})?\s*%))${ENDS}`, 'gi')
const IS_SAME = new RegExp(String.raw`${STARTS}(\d{1,9})\/(\d{1,9})\s+is\s+(\d{1,9})\/(\d{1,9})${ENDS}`, 'gi')
const SPOKEN: readonly (readonly [RegExp, string])[] = [
  [/(?<=\d)\s+(?:times|multiplied\s+by)\s+(?=\d)/gi, ' * '],
  [/(?<=\d)\s+(?:take\s+away|minus|subtract)\s+(?=\d)/gi, ' - '],
  [/(?<=\d)\s+(?:plus|add)\s+(?=\d)/gi, ' + '],
  [/(?<=\d)\s+divided\s+by\s+(?=\d)/gi, ' : '],
  [/(?<=(?<![\d./])\d{1,9})\s+percent\b/gi, '%'],
]
const HALF_OF = new RegExp(String.raw`\bhalf\s+of\s+(\d{1,9})\s+is\s+(\d{1,9}(?:\.\d{1,4})?)${ENDS}`, 'gi')
const SUM_IS = new RegExp(String.raw`(?<![\d./*:+-]\s?)(\d{1,9})\s*([-+*:])\s*(\d{1,9})\s+(?:is|makes|equals)\s+(\d{1,9}(?:\.\d{1,6})?)${ENDS}`, 'gi')

const TOKEN = new RegExp(
  [
    String.raw`(?<fraction>\d+\s*/\s*\d+)(?![\d]|\.\d)`,
    String.raw`(?<number>\d+(?:\.\d+)?|\.\d+)(?<percent>\s*%)?(?<unfinished>\.{3})?`,
    String.raw`(?<relation><=|>=|!=|=(?![=>])|[≤≥≠≈~<>])`,
    String.raw`(?<operator>[-+*:])`,
    String.raw`(?<open>\()`,
    String.raw`(?<close>\))`,
    String.raw`(?<end>[.;!?\n])`,
    String.raw`(?<comma>,)`,
    String.raw`(?<word>\p{L}[\p{L}\p{M}'’]*)`,
    String.raw`(?<quote>["“”„«»])`,
    String.raw`(?<junk>\S)`,
  ].join('|'),
  'gu',
)
const RELATIONS: Readonly<Record<string, Relation>> = { '<=': '≤', '>=': '≥', '!=': '≠', '~': '≈' }

function normalize(text: string): string {
  let clean = text
    .slice(0, LIMITS.characters)
    .replace(/[¼-¾⅐-⅞]/g, ' $& ')
    .replace(/…/g, '...')
    .normalize('NFKC')
    .replace(/[\u2044\u2215]/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/[×∙·⋅]/g, '*')
    .replace(/([\d)%]\s*)x(\s*(?=[\d(]))/gi, '$1*$2')
    // A colon divides only when it touches a number on both sides. "Step 1: 5/8" is a label.
    .replace(/(?<=\d)\s*:(?!\d)/g, ' ; ')
    .replace(/(?<!\d):/g, ' ')
    .replace(/÷/g, ':')
  for (const [words, sign] of PHRASES) clean = clean.replace(words, sign)
  for (const [words, sign] of SPOKEN) clean = clean.replace(words, sign)
  clean = clean
    .replace(IS_DECIMAL, (whole, side: string, value: string, at: number, all: string) => (GAP_BEFORE.test(all.slice(0, at)) ? whole : `${side} ≈ ${value}`))
    .replace(HALF_OF, '$1 : 2 = $2')
    // "3 - 5 is 2" gives the difference and means no harm, so it is left alone.
    .replace(SUM_IS, (whole, a: string, sign: string, b: string, c: string) => (sign === '-' && Number(a) < Number(b) ? whole : `${a} ${sign} ${b} = ${c}`))
  // "5/8 is 30/56" means equals only when the second bottom number is a multiple of the first. "5/8 is 3/8 away" does not.
  clean = clean.replace(IS_SAME, (whole, a: string, b: string, c: string, d: string, at: number, all: string) =>
    !GAP_BEFORE.test(all.slice(0, at)) && Number(b) > 0 && Number(d) > Number(b) && Number(d) % Number(b) === 0 ? `${a}/${b} = ${c}/${d}` : whole)
  return clean
}

function numberToken(groups: Record<string, string | undefined>, spaced: boolean): Token {
  const junk = (text: string): Token => ({ type: 'junk', text, spaced })
  const { fraction, number = '', percent, unfinished } = groups
  if (fraction) {
    const [top, bottom] = fraction.split('/').map((part) => part.trim()) as [string, string]
    if (top.length > LIMITS.digits || bottom.length > LIMITS.digits) return junk(fraction)
    const d = BigInt(bottom)
    return {
      type: 'number', kind: 'fraction', text: `${top}/${bottom}`, n: BigInt(top), d, unit: { n: 0n, d: 1n }, unfinished: false, spaced,
    }
  }
  const [whole, digits = ''] = number.split('.') as [string, string | undefined]
  if (whole.length + digits.length > LIMITS.digits) return junk(number)
  const d = 10n ** BigInt(digits.length) * (percent ? 100n : 1n)
  return {
    type: 'number',
    kind: digits || percent ? 'decimal' : 'whole',
    text: `${whole || '0'}${digits ? `.${digits}` : ''}${percent ? '%' : ''}${unfinished ? '…' : ''}`,
    n: BigInt(`${whole}${digits}`),
    d,
    unit: { n: 1n, d },
    unfinished: Boolean(unfinished),
    spaced,
  }
}

function tokenize(text: string): readonly Token[] {
  const tokens: Token[] = []
  let end = 0
  for (const match of text.matchAll(TOKEN)) {
    const groups = match.groups as Record<string, string | undefined>
    const spaced = match.index > end || end === 0
    end = match.index + match[0].length
    if (groups.fraction ?? groups.number) {
      tokens.push(numberToken(groups, spaced))
      continue
    }
    const relation = groups.relation
    if (relation) {
      tokens.push({ type: 'relation', text: RELATIONS[relation] ?? (relation as Relation), spaced })
      continue
    }
    const type = (['operator', 'open', 'close', 'end', 'comma', 'word', 'quote', 'junk'] as const).find((name) => groups[name])
    if (type) tokens.push({ type, text: match[0], spaced } as Token)
  }
  return tokens
}

const reduceValue = (n: bigint, d: bigint): Value => (d < 0n ? { n: -n, d: -d } : { n, d })
const order = (a: Value, b: Value): bigint => a.n * b.d - b.n * a.d
const minus = (a: Value, b: Value): Value => ({ n: a.n * b.d - b.n * a.d, d: a.d * b.d })

/** Reads one expression with the usual order of operations. Returns null when it is not a complete one. */
function parse(tokens: readonly Token[], start: number): Expression | null {
  let at = start
  let operators = 0
  let first: NumberToken | null = null

  const primary = (depth: number): { value: Value | null; text: string } | null => {
    const token = tokens[at]
    if (token?.type === 'number') {
      at++
      first ??= token
      return { value: token.d === 0n ? null : token, text: token.text }
    }
    if (token?.type !== 'open' || depth >= LIMITS.depth) return null
    at++
    const inside = sum(depth + 1)
    if (!inside || tokens[at]?.type !== 'close') return null
    at++
    return { value: inside.value, text: `(${inside.text})` }
  }
  const factor = (depth: number) => {
    const token = tokens[at]
    const before = tokens[at - 1]
    // A minus sign belongs to a number only right after a relation or an opening bracket.
    if (token?.type === 'operator' && token.text === '-' && (before?.type === 'relation' || before?.type === 'open') && !tokens[at + 1]?.spaced) {
      at++
      operators++
      const inside = primary(depth)
      return inside && { value: inside.value && { n: -inside.value.n, d: inside.value.d }, text: `−${inside.text}` }
    }
    return primary(depth)
  }
  const chain = (
    depth: number,
    signs: string,
    part: (depth: number) => { value: Value | null; text: string } | null,
  ): { value: Value | null; text: string } | null => {
    let left = part(depth)
    for (;;) {
      const token = tokens[at]
      if (!left || token?.type !== 'operator' || !signs.includes(token.text)) return left
      if (++operators > LIMITS.operators) return null
      at++
      const right = part(depth)
      if (!right) return null
      const a = left.value
      const b = right.value
      const shown = { '*': '×', ':': '÷', '-': '−', '+': '+' }[token.text]
      let value: Value | null = null
      if (a && b) {
        if (token.text === '*') value = { n: a.n * b.n, d: a.d * b.d }
        else if (token.text === ':') value = b.n === 0n ? null : reduceValue(a.n * b.d, a.d * b.n)
        else value = { n: a.n * b.d + (token.text === '-' ? -b.n : b.n) * a.d, d: a.d * b.d }
      }
      left = { value, text: `${left.text} ${shown} ${right.text}` }
    }
  }
  const sum = (depth: number): { value: Value | null; text: string } | null => chain(depth, '+-', (d) => chain(d, '*:', factor))

  const result = sum(0)
  return result && { ...result, alone: operators === 0 ? first : null, next: at }
}

const JOINERS = /^(?:and|so|but|because|cos|cuz|then|while|or|which|whereas|as|since|aur|to|the|this|that|it|they|i|we|both)$/i
const NEGATIVE = /^(?:not|never|no|isn['’]?t|aren['’]?t|doesn['’]?t|don['’]?t|didn['’]?t|can['’]?t|cannot|won['’]?t|wrong|false|incorrect|untrue|nahi|nahin|galat)$/i
const REPORTING = /^(?:says?|said|thinks?|thought|told|claims?|claimed|believes?|wrote|argues?|argued)$/i
const SUPPOSING = /^(?:if|suppose|supposing|imagine|pretend|assume|unless|would|could|might|maybe|agar)$/i
const CLAUSE = /^(?:so|but|because|since|although|however)$/i

const stops = (token: Token) => token.type === 'end' || token.type === 'comma' || (token.type === 'word' && CLAUSE.test(token.text))

/** Whether the learner is really saying this, or denying it, quoting it, supposing it or asking about it. */
function standing(tokens: readonly Token[], start: number, end: number): Exclude<Unread, 'unclear'> | null {
  if (tokens.slice(0, start).filter(({ type }) => type === 'quote').length % 2 === 1) return 'reported'
  const before: Token[] = []
  for (let i = start - 1; i >= 0 && !stops(tokens[i] as Token); i--) before.unshift(tokens[i] as Token)
  const after: Token[] = []
  let last = end
  while (last < tokens.length && !stops(tokens[last] as Token)) after.push(tokens[last++] as Token)
  const words = (list: readonly Token[]) => list.filter(({ type }) => type === 'word').map(({ text }) => text)
  if (words(before).some((word) => NEGATIVE.test(word)) || words(after).some((word) => NEGATIVE.test(word))) return 'negated'
  if (words(before).some((word) => SUPPOSING.test(word))) return 'supposed'
  const lead = words(before)
  if (lead.some((word, i) => REPORTING.test(word) && !/^(?:i|we)$/i.test(lead[i - 1] ?? ''))) return 'reported'
  if (tokens[last]?.text === '?') return 'question'
  return null
}

function cleanBefore(tokens: readonly Token[], start: number): boolean {
  const before = tokens[start - 1]
  if (!before) return true
  switch (before.type) {
    case 'number':
    case 'junk':
    case 'relation':
      return false
    case 'operator':
      // "- 5/8 = 35/56" on its own line is a list, not a subtraction.
      return before.text === '-' && (start === 1 || tokens[start - 2]?.type === 'end') && (tokens[start] as Token).spaced
    case 'word':
      return (tokens[start] as Token).spaced && !/^(?:of|for|from|after|left)$/i.test(before.text)
    case 'comma':
      return (tokens[start] as Token).spaced
    case 'open': {
      const outer = tokens[start - 2]
      return !outer || !['number', 'operator', 'junk', 'close'].includes(outer.type)
    }
    case 'close':
      // "1) 5/8" is a list. "(3) 5/8" could mean multiplication.
      return !tokens.slice(0, start - 1).some(({ type }) => type === 'open')
    default:
      return true
  }
}

function cleanAfter(tokens: readonly Token[], end: number): boolean {
  const after = tokens[end]
  if (!after) return true
  if (after.type === 'word') return JOINERS.test(after.text) || NEGATIVE.test(after.text) || (/^is$/i.test(after.text) && NEGATIVE.test(tokens[end + 1]?.text ?? ''))
  if (after.type === 'comma') return !(tokens[end + 1]?.type === 'number' && !tokens[end + 1]?.spaced)
  return after.type === 'end' || after.type === 'close' || after.type === 'quote' || after.type === 'relation'
}

/** Rounded half up, or cut short after the last digit shown. */
function matchesTo(exact: Value, shown: NumberToken): boolean {
  const gap = minus(exact, shown)
  const twice = { n: gap.n * 2n, d: gap.d }
  const cut = gap.n >= 0n && order(gap, shown.unit) < 0n
  const rounded = order(twice, shown.unit) < 0n && order(twice, { n: -shown.unit.n, d: shown.unit.d }) >= 0n
  return cut || (rounded && !shown.unfinished)
}

function judge(left: Expression, relation: Relation, right: Expression): Verdict | null {
  const a = left.value
  const b = right.value
  if (!a || !b) return 'undefined'
  const difference = order(a, b)
  const estimate = [left, right].find(({ alone }) => alone && (alone.kind === 'decimal' || (relation === '≈' && alone.kind === 'whole')))
  const other = estimate === left ? right : left
  const near = () => estimate?.alone && other.value && matchesTo(other.value, estimate.alone)
  switch (relation) {
    case '=': {
      if (difference === 0n) return 'true'
      // Two finished decimals are either equal or not. Only a fraction or a division can fail to finish.
      const exactOther = other.alone?.kind === 'decimal' || other.alone?.kind === 'whole'
      if (!estimate || exactOther || !near()) return 'false'
      return estimate.alone?.unfinished ? 'rounded' : 'close'
    }
    case '≈':
      if (!estimate) return difference === 0n ? 'true' : null
      return near() ? 'rounded' : 'false'
    case '≠':
      return difference === 0n ? 'false' : 'true'
    default:
      return { '<': difference < 0n, '>': difference > 0n, '≤': difference <= 0n, '≥': difference >= 0n }[relation] ? 'true' : 'false'
  }
}

function insteadOf(left: Expression, verdict: Verdict, right: Expression): string | null {
  if (!left.value || !right.value) return null
  if (verdict === 'close') return `${left.text} ≈ ${right.text}`
  if (verdict !== 'false') return null
  const difference = order(left.value, right.value)
  return `${left.text} ${difference === 0n ? '=' : difference < 0n ? '<' : '>'} ${right.text}`
}

/** "5/8 is bigger" names a side without a sign. It counts only for the two fractions in the task. */
const NAMED = /(?<![\d./])(\d+\/\d+)\s+(?:is|=)\s+(?:the\s+)?(bigger|greater|larger|more|smaller|less)(?:\s+(?:one|fraction))?(?=\s*(?:$|[.,;!?\n]|(?:because|cos|cuz|so|and|as|since)\b))/gi

export function checkClaims(text: string, pair: Pair): ClaimReport {
  const [a, b] = pair.map(({ n, d }) => `${n}/${d}`) as [string, string]
  const input = normalize(text).replace(NAMED, (whole, side: string, word: string) => {
    const other = side === a ? b : side === b ? a : null
    return other ? `${side} ${/^(?:smaller|less)$/i.test(word) ? '<' : '>'} ${other}` : whole
  })
  const tokens = tokenize(input)
  const claims: Claim[] = []
  const unread: Unread[] = []
  let at = 0
  while (at < tokens.length && claims.length < LIMITS.claims) {
    const start = at
    let left = parse(tokens, start)
    if (!left) {
      at++
      continue
    }
    at = left.next
    const clean = cleanBefore(tokens, start)
    let sign = tokens[at]
    if (sign?.type !== 'relation') {
      if (!left.value && clean && cleanAfter(tokens, at)) {
        const reason = standing(tokens, start, at)
        if (reason) unread.push(reason)
        else claims.push({ text: left.text, kind: 'step', verdict: 'undefined', instead: null })
      }
      continue
    }
    let readable = clean
    while (sign?.type === 'relation' && claims.length < LIMITS.claims) {
      const right = parse(tokens, at + 1)
      if (!right) {
        at++
        break
      }
      at = right.next
      const reason = standing(tokens, start, at)
      const verdict = readable && cleanAfter(tokens, at) ? judge(left, sign.text, right) : null
      if (reason) unread.push(reason)
      else if (!verdict) unread.push('unclear')
      else {
        const conclusion = [a, b].includes(left.text) && [a, b].includes(right.text) && left.text !== right.text
        claims.push({
          text: `${left.text} ${sign.text} ${right.text}`,
          kind: conclusion ? 'conclusion' : 'step',
          verdict,
          instead: insteadOf(left, verdict, right),
        })
      }
      // The next link of a chain starts where this one ended.
      readable = readable && cleanAfter(tokens, at)
      left = right
      sign = tokens[at]
    }
  }
  return { claims, unread: unread.slice(0, LIMITS.claims) }
}

/** The one statement most worth raising: something impossible, then a false step, then a false conclusion, then a loose equals sign. */
export function firstProblem({ claims }: ClaimReport): Claim | null {
  return (
    claims.find(({ verdict }) => verdict === 'undefined') ??
    claims.find(({ verdict, kind }) => verdict === 'false' && kind === 'step') ??
    claims.find(({ verdict }) => verdict === 'false') ??
    claims.find(({ verdict }) => verdict === 'close') ??
    null
  )
}
