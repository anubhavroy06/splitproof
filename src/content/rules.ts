import type { FaultyRule, RuleId } from '../domain/fractions'

export type PlayerName = 'Mira' | 'Jo' | 'Sam' | 'Ravi'

export const PLAYER_OF: Readonly<Record<RuleId, PlayerName>> = { size: 'Mira', larger: 'Jo', gap: 'Sam', bottom: 'Ravi' }

/** Each player's rule in the words that player would use. */
export const PLAYER_RULE: Readonly<Record<RuleId, string>> = {
  size: 'Picture both amounts on the same whole. Pick the one that covers more.',
  larger: 'Pick the fraction with the bigger top and the bigger bottom number. If neither has both, pass.',
  gap: 'Count the pieces that are missing. Pick the fraction that is missing fewer.',
  bottom: 'Smaller bottom number means bigger pieces. Pick the fraction with the smaller bottom number.',
}

/** What each player notices that is true, so the rule reads as a sensible idea that goes too far. */
export const PLAYER_VOICE: Readonly<Record<FaultyRule, string>> = {
  larger: '“More is more, right? So I look for bigger numbers.”',
  gap: '“If less is missing, more must be there.”',
  bottom: '“Thirds are bigger than ninths, so I go with thirds.”',
}

export interface SuspectCopy {
  readonly name: string
  readonly does: string
}

export const SUSPECTS: Readonly<Record<RuleId, SuspectCopy>> = {
  size: { name: 'True size', does: 'Picks the greater amount. Says equal when the amounts match.' },
  larger: {
    name: 'Larger numbers',
    does: 'Picks the side where the top and bottom are both bigger. Can’t decide otherwise.',
  },
  gap: {
    name: 'Fewer missing pieces',
    does: 'Picks the side missing fewer pieces. Says equal when both miss the same number.',
  },
  bottom: {
    name: 'Smaller bottom number',
    does: 'Picks the side with the smaller bottom number. Can’t decide when they match.',
  },
}
