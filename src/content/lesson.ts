import type { Classification, Fraction, LabId } from '../domain/fractions'
import type { Confidence, ExplainId } from '../domain/lesson'
import type { ReasonId, TransferId } from '../domain/scoring'

export const CONFIDENCE_LABELS: Readonly<Record<Confidence, string>> = {
  guessing: 'Guessing',
  unsure: 'Unsure',
  sure: 'Sure',
}

export interface LabCopy {
  readonly title: string
  readonly question: string
  readonly note: string
  readonly control: string
  readonly part: 'top' | 'bottom'
  readonly hints: readonly [string, string]
  readonly outcomes: Readonly<Record<Classification, { heading: string; body: string }>>
  readonly because: Readonly<Record<Classification, string>>
  readonly replay: string
}

export const LAB_COPY: Readonly<Record<LabId, LabCopy>> = {
  A: {
    title: 'Can you break one of their rules?',
    question: 'What is the smallest bottom number that makes Mira and Jo choose opposite sides?',
    note: 'Smallest means closest to the starting 5, in whatever order you test. A tie is a useful clue, but it is not an opposite choice.',
    control: 'Bottom number of the left fraction',
    part: 'bottom',
    hints: [
      'You always take three pieces. What happens to each piece when the same whole is cut into more equal parts?',
      'Compare each fraction with one half. Which side of one half does it sit on?',
    ],
    outcomes: {
      agree: {
        heading: 'They still agree',
        body: 'This test does not separate the two rules. What happens to three pieces as the number of equal parts grows?',
      },
      tie: {
        heading: 'It is a tie, and Jo missed it',
        body: 'Jo’s shortcut has already failed here: the amounts are equal, but Jo still picked a side. Now for the harder challenge. Make them choose opposite sides.',
      },
      minimal: {
        heading: 'You split them',
        body: 'They chose opposite sides, and no smaller edit does it. Bigger numbers did not mean a bigger fraction.',
      },
      other: {
        heading: 'They chose opposite sides',
        body: 'That breaks Jo’s rule. Is there a smaller bottom number that also does it?',
      },
    },
    because: {
      agree: 'Three pieces of this size still reach past one half.',
      tie: 'Both amounts land exactly on one half.',
      minimal: 'Three pieces of this size stop short of one half, and 2/4 is exactly one half.',
      other: 'Three pieces of this size stop short of one half, and 2/4 is exactly one half.',
    },
    replay: 'Three pieces each time. The whole stays the same, but it is cut into more parts, so each piece shrinks.',
  },
  B: {
    title: 'Mirror challenge',
    question: 'Start at 8 and go down. What is the smallest change to the top number that makes Mira and Jo choose opposite sides?',
    note: 'Smallest change means closest to the starting 8. This is practice. It does not alter your saved answers.',
    control: 'Top number of the right fraction',
    part: 'top',
    hints: [
      'The pieces stay the same size this time. What changes when you take fewer of them?',
      'Rename 3/5 in tenths, then compare the number of pieces.',
    ],
    outcomes: {
      agree: {
        heading: 'They still agree',
        body: 'The right side is still greater. What happens when you take fewer tenths?',
      },
      tie: {
        heading: 'It is a tie, and Jo missed it',
        body: 'The amounts are equal, but Jo still picked a side. Can you get opposite choices?',
      },
      minimal: {
        heading: 'You split them again',
        body: 'They chose opposite sides, and no smaller change from 8 does it.',
      },
      other: {
        heading: 'They chose opposite sides',
        body: 'That works. Is there a change closer to 8 that also does it?',
      },
    },
    because: {
      agree: 'The right side takes more tenths than 3/5, which is 6/10.',
      tie: '3/5 is the same amount as 6/10.',
      minimal: 'The right side takes fewer tenths than 3/5, which is 6/10.',
      other: 'The right side takes fewer tenths than 3/5, which is 6/10.',
    },
    replay: 'The pieces stay the same size. Taking fewer of them makes the right side smaller.',
  },
}

export interface ExplainOption {
  readonly id: ExplainId
  readonly text: string
  readonly feedback: string
}

export const EXPLAIN_OPTIONS: readonly ExplainOption[] = [
  {
    id: 'denominator',
    text: 'A bigger bottom number always makes any fraction smaller.',
    feedback:
      'That goes too far. 5/8 has a bigger bottom number than 1/2, yet 5/8 is greater. The idea only works here because the top number and the whole both stayed fixed.',
  },
  {
    id: 'half',
    text: 'Three pieces of the same whole got smaller. At 3/6 they reach one half, and at 3/7 they fall short.',
    feedback:
      'That fits. The top number and the whole stayed fixed, so more parts meant smaller pieces. The order changed when the left side crossed one half.',
  },
  {
    id: 'missing',
    text: '3/7 is missing four pieces and 2/4 is missing two. Fewer missing pieces always means a greater fraction.',
    feedback:
      'Counting missing pieces ignores their size. 1/2 is missing one piece and 8/10 is missing two, yet 8/10 is greater.',
  },
  {
    id: 'units',
    text: 'Use fourteenths. 3/7 is 6/14 and 2/4 is 7/14, so the right side has one more equal piece.',
    feedback:
      'That fits. With equal-sized pieces you can compare the counts directly, and 7 is one more than 6.',
  },
  {
    id: 'whole',
    text: 'The left fraction now describes a different whole, so its size cannot be compared.',
    feedback:
      'The whole never changed. Both strips are the same length. What changed is how many equal parts the left one is cut into.',
  },
]

export interface TransferItem {
  readonly id: TransferId
  readonly pair: readonly [Fraction, Fraction]
  readonly reasons: readonly { readonly id: ReasonId; readonly text: string }[]
  readonly explanation: string
}

const UNSURE = 'I went by how the two fractions looked. I do not have a reason that I could prove yet.'

export const TRANSFER_ITEMS: readonly TransferItem[] = [
  {
    id: 'T1',
    pair: [{ n: 4, d: 9 }, { n: 3, d: 5 }],
    reasons: [
      { id: 'gap', text: 'The gaps are 9 − 4 = 5 and 5 − 3 = 2. A smaller gap always means a greater fraction.' },
      { id: 'unsure', text: UNSURE },
      { id: 'half', text: 'Use one half as a marker. The left fraction is below it, and the right fraction is above it.' },
      { id: 'digits', text: 'Look at 4 and 9 next to 3 and 5. Larger numbers always mean a greater fraction.' },
    ],
    explanation: '4/9 is just under one half, because half of 9 is 4.5. 3/5 is over one half, because half of 5 is 2.5.',
  },
  {
    id: 'T2',
    pair: [{ n: 5, d: 8 }, { n: 4, d: 7 }],
    reasons: [
      { id: 'digits', text: 'Look at 5 and 8 next to 4 and 7. Larger numbers always mean a greater fraction.' },
      { id: 'units', text: 'Use fifty-sixths. The left fraction is 35/56, and the right fraction is 32/56.' },
      { id: 'gap', text: 'The gaps are 8 − 5 = 3 and 7 − 4 = 3. Equal gaps always mean equal fractions.' },
      { id: 'unsure', text: UNSURE },
    ],
    explanation: '5/8 is 35/56 and 4/7 is 32/56. The pieces are now the same size, so 35 of them beats 32.',
  },
  {
    id: 'T3',
    pair: [{ n: 3, d: 6 }, { n: 4, d: 8 }],
    reasons: [
      { id: 'unsure', text: UNSURE },
      { id: 'digits', text: 'Look at 4 and 8 next to 3 and 6. Larger numbers always mean a greater fraction.' },
      { id: 'gap', text: 'The gaps are 6 − 3 = 3 and 8 − 4 = 4. A smaller gap always means a greater fraction.' },
      { id: 'equiv', text: 'Simplify each fraction. The left one becomes one half, and the right one becomes one half.' },
    ],
    explanation: '3 is half of 6, and 4 is half of 8. Both fractions name the same amount.',
  },
]
