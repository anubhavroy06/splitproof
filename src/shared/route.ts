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
  | { readonly kind: 'clarify'; readonly code: 'instruction' | 'answer_only' | 'quoted'; readonly report: ClaimReport }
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
  if (report.claims.length === 0 && report.unread.some((reason) => reason === 'reported' || reason === 'supposed')) {
    return { kind: 'clarify', code: 'quoted', report }
  }
  return { kind: 'eligible', report }
}
