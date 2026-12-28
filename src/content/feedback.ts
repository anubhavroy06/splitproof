import type { FeedbackId } from '../shared/api'
import type { Claim } from '../shared/arithmetic'
import type { PrivateKind } from '../shared/private'

/** Everything reasoning feedback can say. A model only ever picks an id from this list. */
export const FEEDBACK: Readonly<Record<Exclude<FeedbackId, 'claim'>, string>> = {
  instruction: 'This reads like a note to a computer, so SplitProof did not check it. How would you explain your answer to a friend?',
  answer_only: 'That is your answer. What makes it true? Try the size of the pieces, or how far each one is from one half.',
  thin: 'Tell me a little more. What did you do with the two fractions, and what did it show?',
  quoted: 'You wrote what someone else says, or what would happen if something were true. What do you think, and why?',
  half: 'This sounds like comparing with one half, and that can settle it. Can you show it a second way?',
  same_pieces: 'This sounds like making the pieces the same size, and that can settle it. Can you show it a second way?',
  missing_size: 'This sounds like comparing how much is missing, and that can settle it. How do you know which missing amount is bigger?',
  whole_number: 'This sounds like comparing the top and bottom as separate numbers. Would that work for 4/9 and 3/5?',
  missing_count: 'This sounds like counting missing pieces. Would that work for 1/2 and 5/8?',
  piece_size_only: 'This sounds like using the size of one piece. Would that work for 1/2 and 5/8?',
  none: 'I can’t find a reason about size here yet. How far is each fraction from one half?',
  ask_size: 'You wrote about what is missing. Do you mean how many pieces are missing, or how big the missing part is?',
  unsure: 'I’m not sure how to read this. Try naming the size of the pieces, or compare each fraction with one half.',
}

export const LOCAL = {
  fine: 'These number steps are right. SplitProof can’t tell whether they prove your answer. Which one shows it?',
  none: 'There is no number step to check here. Read it back. Does it say how big the pieces are, or compare each fraction with one half?',
  unread: 'There is a number step here that SplitProof can’t read, so it did not judge it. You could write it like 1/2 = 2/4.',
} as const

/** What is wrong with one number claim. The exact value of a wrong side is left for the learner to find. */
export function claimMessage({ kind, verdict, instead }: Claim): string {
  if (verdict === 'undefined') return 'This divides by zero, and nothing can be shared into zero equal parts. What did you mean to divide by?'
  if (verdict === 'close') return `These are close, but not exactly equal.${instead ? ` You could write ${instead}.` : ''}`
  if (kind === 'conclusion') return 'This does not match the amounts. Your steps may still be right. Which one do they support?'
  return 'Work that step out again. What do you get?'
}

export const PRIVATE: Readonly<Record<PrivateKind, string>> = {
  email: 'That looks like an email address. Take it out, then check again.',
  web: 'That looks like a web address. Take it out, then check again.',
  phone: 'That looks like a phone number. Take it out, then check again.',
  handle: 'That looks like a username. Take it out, then check again.',
  name: 'That may tell us who you are. Take out names and places, then check again.',
}
