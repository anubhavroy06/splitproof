import type { ReasonReply } from '../shared/api'

/** Everything reasoning feedback can say. A model only ever picks one of these. */
export const FEEDBACK: Readonly<Record<ReasonReply['feedback'], string>> = {
  step: 'Work that step out again. What do you get?',
  valid: 'This sounds like a reason about size, and that can settle it. Can you show it a second way?',
  whole_number:
    'This sounds like comparing the top and bottom as separate numbers. Would that work for 4/9 and 3/5?',
  gap: 'This sounds like counting missing pieces. Would that work for 1/2 and 5/8?',
  denominator_only: 'This sounds like using the size of one piece. Would that work for 1/2 and 5/8?',
  no_reason: 'I can’t find a reason about size here yet. How far is each fraction from one half?',
  unsure: 'I’m not sure how to read this. Try naming the size of the pieces, or compare each fraction with one half.',
}

export const LOCAL = {
  fine: 'The number steps SplitProof found are right. It cannot judge the rest of your reasoning. Would your reason work for any two fractions?',
  none: 'There is no number step to check here. Read it back. Does it say how big the pieces are, or compare each fraction with one half?',
} as const

export const PRIVATE: Readonly<Record<'email' | 'web' | 'phone', string>> = {
  email: 'That looks like an email address. Take it out, then check again.',
  web: 'That looks like a web address. Take it out, then check again.',
  phone: 'That looks like a phone number. Take it out, then check again.',
}
