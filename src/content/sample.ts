import type { Pair, RoundResult } from '../shared/api'

/** 24 invented responses for the sample board. They do not come from students. */
export const SAMPLE_PAIR: Pair = [{ n: 5, d: 8 }, { n: 4, d: 7 }]

export const SAMPLE_ROUNDS: readonly [RoundResult, RoundResult] = [
  {
    round: 1,
    tallies: [
      { pick: 'left', reason: 'units', count: 11, sure: 8 },
      { pick: 'left', reason: 'digits', count: 5, sure: 4 },
      { pick: 'left', reason: 'unsure', count: 2, sure: null },
      { pick: 'equal', reason: 'gap', count: 4, sure: 3 },
      { pick: 'right', reason: 'unsure', count: 2, sure: null },
    ],
  },
  {
    round: 2,
    tallies: [
      { pick: 'left', reason: 'units', count: 15, sure: 13 },
      { pick: 'left', reason: 'digits', count: 3, sure: 2 },
      { pick: 'left', reason: 'unsure', count: 2, sure: null },
      { pick: 'equal', reason: 'gap', count: 3, sure: 1 },
      { pick: 'right', reason: 'unsure', count: 1, sure: null },
    ],
  },
]
