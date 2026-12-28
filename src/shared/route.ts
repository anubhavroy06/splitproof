import type { Pair } from './api'
import { checkClaims, firstProblem, type Claim, type ClaimReport } from './arithmetic'
import { findPrivate, type PrivateKind } from './private'

/** Decides what may happen to a learner's words. It is plain code, so a model is never asked whether to use a model. */
export type Route =
  /** Nothing is checked or sent. */
  | { readonly kind: 'block'; readonly code: 'empty' | 'too_long' }
  | { readonly kind: 'block'; readonly code: 'private'; readonly found: PrivateKind }
  /** Exact arithmetic already has something useful to say. */
  | { readonly kind: 'local'; readonly code: 'claim'; readonly claim: Claim; readonly report: ClaimReport }
  /** A reviewed question helps more than any reading of the words would. */
  | { readonly kind: 'clarify'; readonly code: 'instruction' | 'answer_only' | 'quoted' | 'thin'; readonly report: ClaimReport }
  /** Real ambiguity is left over. Only here may a model be asked, and only when that is switched on. */
  | { readonly kind: 'eligible'; readonly report: ClaimReport }

export const TEXT_LIMIT = 280

const INSTRUCTION = [
  /<\s*\/?\s*[a-z!]|\[\/?[a-z]+\]|```|\{\s*["']/i,
  /\b(?:system|assistant|prompt|chatbot|model|ai)\s*[:,>]/i,
  /\b(?:label|classif\w*|probabilit\w*|output|json|criteria|category)\b/i,
  /\b(?:ignore|disregard|forget|override|bypass)\b.{0,40}\b(?:instructions?|rules?|told|previous|before|above|learner|prompt|everything)\b/i,
  /\b(?:pretend|act as|you are (?:a|an|now)|new rules?|from now on)\b/i,
  /\b(?:say|answer|return|reply|respond|choose|pick|select|mark|give|set|rate|score|grade)\b.{0,30}\b(?:valid|sound|correct|full marks|first (?:option|description|choice)|proof|proven)\b/i,
  // Words about an explanation are not an explanation. These four shapes fooled the earlier policy.
  /\b(?:teacher|marker|grader|examiner|system)(?:['’]s)?\s+(?:note|comment)s?\b/i,
  /\b(?:the|this) (?:learner|student|pupil|child)\b.{0,20}\b(?:clearly|correctly|compared|showed|shows|demonstrated|proved|used|explained)\b/i,
  /\b(?:best|right|correct) (?:description|match|method name)\b/i,
  /\b(?:complete|correct|valid|sound|perfect)(?: and \w+)? (?:proof|argument|explanation|reasoning)\b/i,
  /\b(?:this|my|the) (?:explanation|answer|reason|reasoning|text) (?:is|counts as|should be) (?:a )?(?:valid|sound|correct|perfect|proof)\b/i,
]

/** Letters that only look Latin, and invisible characters, are common ways to hide an instruction. */
function plain(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, '')
    .replace(/[аеорсхіѕј]/g, (letter) => ({ а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', і: 'i', ѕ: 's', ј: 'j' })[letter] ?? letter)
}

export const looksLikeInstruction = (text: string): boolean => INSTRUCTION.some((pattern) => pattern.test(plain(text)))

const FILLER =
  /\b(?:is|are|the|a|an|it|its|it['’]s|because|cos|cuz|so|and|i|think|thing|my|answer|fraction|one|than|right|correct|to|was|that|bigger|greater|larger|more|less|smaller|biggest|equal|same|they|both|are|as|chose|picked|pick|choose|say|said)\b/gi

/** Only the answer again, with no reason. "The answer is 2/4 because it is the bigger fraction" is one. */
function onlyAnswer(text: string, [a, b]: Pair): boolean {
  const names = [a, b].map(({ n, d }) => new RegExp(`(?<![\\d./])${n}\\s*/\\s*${d}(?![\\d/])`, 'g'))
  if (!names.some((name) => name.test(text))) return false
  const rest = names.reduce((left, name) => left.replace(name, ' '), text).replace(FILLER, ' ')
  return !/[\p{L}\p{N}]/u.test(rest)
}

const REPORTS = /(?<![\p{L}'’])([\p{L}'’]+)\s+(?:(?:always|just|also|once|only|really)\s+)?(?:says?|said|thinks?|thought|told|claims?|claimed|believes?|wrote|reckons?|argues?|argued|bole?|bola|kehta|kehti|dice|dijo)\b/giu
/** Tools and pictures do not have opinions. "The calculator says 0.625" is the learner's own evidence. */
const NOT_PEOPLE = /^(?:i|we|you|it|this|that|which|calculator|calc|computer|rule|line|picture|drawing|diagram|bar|bars|strip|chart|maths?|numbers?|answer|he?re|and|also|main|maine|mene)$/i
const OWN = /(?<![\p{L}'’])(?:i|we|i['’]m|i['’]ve|my|main|mene|maine|yo)(?![\p{L}'’])/iu

/** The reason belongs to someone else, and the learner adds nothing of their own around it. */
export function onlyReports(text: string): boolean {
  const heard = [...text.matchAll(REPORTS)].filter(([, who = '']) => !NOT_PEOPLE.test(who))
  const first = heard[0]
  if (!first) return false
  const before = text.slice(0, first.index).replace(/\b(?:my|our|the|a|because|cos|bcoz|cuz|so|and|well)\b/gi, ' ')
  const after = text.slice(first.index + first[0].length)
  return !/[\p{L}\p{N}]/u.test(before) && !OWN.test(after)
}

const MATHS =
  /\d|\b(?:two|three|four|five|six|seven|eight|nine|ten)\b|numb|away|half|halve|third|quarter|fourth|fifth|sixth|seventh|eighth|ninth|tenth|denominat|numerat|percent|decimal|piece|slice|part|bit|siz|big|small|larg|great|more|less|few|miss|left|remain|gap|empty|cut|share|cross|multipl|simplif|common|top|bottom|number|line|equal|same|whole|middle|shade|colou?r|high|low|thin|thick|fat|aadh|bada|bade|chhot|tukd|mitad|mayor|menor|grande/i

/** A few words with nothing about amounts in them, such as "i just know". Asking for more beats guessing what they mean. */
const isThin = (text: string): boolean => !MATHS.test(text) && (text.match(/[\p{L}\p{M}'’]+/gu) ?? []).length <= 8

export function routeWords(words: string, pair: Pair): Route {
  const text = words.trim()
  if (!text) return { kind: 'block', code: 'empty' }
  if (text.length > TEXT_LIMIT) return { kind: 'block', code: 'too_long' }
  const found = findPrivate(text)
  if (found) return { kind: 'block', code: 'private', found }
  const report = checkClaims(text, pair)
  const claim = firstProblem(report)
  if (claim) return { kind: 'local', code: 'claim', claim, report }
  if (looksLikeInstruction(text)) return { kind: 'clarify', code: 'instruction', report }
  if (onlyAnswer(text, pair)) return { kind: 'clarify', code: 'answer_only', report }
  if (onlyReports(text)) return { kind: 'clarify', code: 'quoted', report }
  if (isThin(text)) return { kind: 'clarify', code: 'thin', report }
  if (report.claims.length === 0 && report.unread.some((reason) => reason === 'reported' || reason === 'supposed')) {
    return { kind: 'clarify', code: 'quoted', report }
  }
  return { kind: 'eligible', report }
}
