import type { FaultyRule } from '../domain/fractions'
import type { Half, Pair } from '../domain/facts'
import { factsFor } from '../domain/facts'
import type { Goal } from '../domain/practice'
import type { Method, ProofResult } from '../domain/proof'
import { PLAYER_OF } from './rules'
import { fractionName, orderSentence, symbol } from './words'

export const METHOD_NAMES: Readonly<Record<Method, string>> = {
  units: 'Make equal-sized pieces',
  half: 'Compare each with one half',
  missing: 'Compare what is missing',
}

export const HALF_NAMES: Readonly<Record<Half, string>> = {
  below: 'Less than one half',
  at: 'Exactly one half',
  above: 'More than one half',
}

const PLURAL = (d: number) => fractionName({ n: 2, d }).replace(/^two /, '')

/** What to say about a proof. Each message names the step, never the answer to it. */
export function proofMessage(pair: Pair, method: Method, result: ProofResult): string {
  const at = (side: 0 | 1 | null) => symbol(pair[side ?? 0])
  switch (result.kind) {
    case 'complete':
      return `That proves it. ${orderSentence(factsFor(pair).order, pair)} ${method === 'half' ? 'One half sits between them, or on one of them.' : method === 'units' ? 'The pieces are the same size, so you can compare how many there are.' : 'The one that is missing less covers more.'}`
    case 'conclusion':
      return 'Every step is right, but they point to a different answer. Read them again. Which side do they support?'
    case 'short':
      return result.why === 'same-side'
        ? 'Both statements are true, but both fractions are on the same side of one half. That does not settle it. Which other method could?'
        : 'All of that is true. The missing amounts have different counts and different-sized pieces, so the next step is to show how you know which is bigger. Equal-sized pieces can do that.'
    case 'step':
      switch (result.step) {
        case 'bottom':
          return `Look at the new bottom number. Can you cut both ${PLURAL(pair[0].d)} and ${PLURAL(pair[1].d)} into pieces of that size?`
        case 'top':
          return `Look at ${at(result.side)} again. You changed the bottom number. What happens to the top so the amount stays the same?`
        case 'half':
          return `Look at ${at(result.side)} again. What is half of ${pair[result.side ?? 0].d}?`
        case 'count':
          return `Look at ${at(result.side)} again. How many pieces would fill the whole?`
        case 'larger':
          return 'The counts are right. Now think about the size of each missing piece. Which missing amount is bigger?'
      }
  }
}

const TRAP: Readonly<Record<FaultyRule, string>> = {
  larger: 'looks for bigger numbers',
  gap: 'counts missing pieces',
  bottom: 'looks for the smaller bottom number',
}

/** Shown after the learner has answered a practice pair. */
export function goalNote(goal: Goal): string {
  if (goal === 'equal') return 'Different numbers can name the same amount.'
  if (goal === 'close') return 'These two are close, and both are on the same side of one half. You need more than one half to settle it.'
  return `${PLAYER_OF[goal]} ${TRAP[goal]}. That rule picks the wrong one here.`
}
