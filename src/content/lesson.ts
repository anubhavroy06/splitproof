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
  readonly moving: 'left' | 'right'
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
    moving: 'left',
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
    moving: 'right',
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
  C: {
    title: 'Can you break Sam’s rule?',
    question: 'What is the smallest top number that makes Mira and Sam choose opposite sides?',
    note: 'Smallest means closest to the starting 3. A tie is a useful clue, but it is not an opposite choice.',
    control: 'Top number of the right fraction',
    part: 'top',
    moving: 'right',
    hints: [
      'Sam counts missing pieces. Is one missing half the same size as one missing eighth?',
      'Rename 1/2 in eighths, then compare the number of pieces.',
    ],
    outcomes: {
      agree: {
        heading: 'They still agree',
        body: 'Sam’s rule works here. What happens to the right side as you add eighths?',
      },
      tie: {
        heading: 'It is a tie, and Sam missed it',
        body: 'The amounts are equal, but Sam still picked 1/2 because it is missing fewer pieces. Can you get opposite choices?',
      },
      minimal: {
        heading: 'You split them',
        body: 'They chose opposite sides, and no smaller edit does it. One missing half is bigger than three missing eighths.',
      },
      other: {
        heading: 'They chose opposite sides',
        body: 'That breaks Sam’s rule. Is there a smaller top number that also does it?',
      },
    },
    because: {
      agree: 'Three eighths fall short of one half, which is 4/8.',
      tie: 'Four eighths and one half cover the same amount.',
      minimal: '1/2 is the same as 4/8, and the right side has more eighths than that.',
      other: '1/2 is the same as 4/8, and the right side has more eighths than that.',
    },
    replay: 'The pieces stay the same size. Each step fills one more eighth, but 1/2 is always missing fewer pieces.',
  },
  D: {
    title: 'Can you break Ravi’s rule?',
    question: 'What is the smallest top number that makes Mira and Ravi choose opposite sides?',
    note: 'Smallest means closest to the starting 1. A tie is a useful clue, but it is not an opposite choice.',
    control: 'Top number of the right fraction',
    part: 'top',
    moving: 'right',
    hints: [
      'Ravi is right that a third is bigger than a ninth. How many ninths would you need to cover the same amount?',
      'Rename 1/3 in ninths, then compare the number of pieces.',
    ],
    outcomes: {
      agree: {
        heading: 'They still agree',
        body: 'Ravi’s rule works here. What happens to the right side as you take more ninths?',
      },
      tie: {
        heading: 'It is a tie, and Ravi missed it',
        body: 'The amounts are equal, but Ravi still picked 1/3 because its pieces are bigger. Can you get opposite choices?',
      },
      minimal: {
        heading: 'You split them',
        body: 'They chose opposite sides, and no smaller edit does it. Enough small pieces can cover more than one big piece.',
      },
      other: {
        heading: 'They chose opposite sides',
        body: 'That breaks Ravi’s rule. Is there a smaller top number that also does it?',
      },
    },
    because: {
      agree: '1/3 is the same as 3/9, and the right side has fewer ninths than that.',
      tie: 'Three ninths and one third cover the same amount.',
      minimal: '1/3 is the same as 3/9, and the right side has more ninths than that.',
      other: '1/3 is the same as 3/9, and the right side has more ninths than that.',
    },
    replay: 'The pieces stay the same size. Each step takes one more ninth, but Ravi only looks at the bottom numbers.',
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
    text: 'I compared the bottom numbers. 7 is more than 4, so 3/7 is less than 2/4.',
    feedback:
      'The bottom number tells you the size of one piece, but not how many pieces there are. 5/8 has a bigger bottom number than 1/2, yet 5/8 is greater. What else has to be compared?',
  },
  {
    id: 'half',
    text: 'I compared each with one half. 3/7 is less than one half, and 2/4 is one half.',
    feedback:
      'That fits. Half of 7 is 3.5, so three sevenths fall short of one half. The order changed when the left side crossed one half.',
  },
  {
    id: 'missing',
    text: 'I counted the missing pieces. 3/7 is missing 4, and 2/4 is missing only 2.',
    feedback:
      'Counting missing pieces ignores their size. 1/2 is missing one piece and 8/10 is missing two, yet 8/10 is greater. How big is each missing piece?',
  },
  {
    id: 'units',
    text: 'I renamed both in fourteenths. 3/7 is 6/14, and 2/4 is the same as 7/14.',
    feedback:
      'That fits. With equal-sized pieces you can compare the counts directly, and 7 is one more than 6.',
  },
  {
    id: 'whole',
    text: 'I looked at the two wholes. One is cut into 7 parts, and the other into 4.',
    feedback:
      'The number of cuts does not change the whole. Both strips are the same length. How much of each strip is covered?',
  },
]

export interface TransferItem {
  readonly id: TransferId
  readonly pair: readonly [Fraction, Fraction]
  readonly reasons: readonly { readonly id: ReasonId; readonly text: string }[]
  readonly explanation: string
}

const UNSURE = 'I’m not sure yet.'

export const TRANSFER_ITEMS: readonly TransferItem[] = [
  {
    id: 'T1',
    pair: [{ n: 4, d: 9 }, { n: 3, d: 5 }],
    reasons: [
      { id: 'gap', text: 'I counted the missing pieces. 4/9 is missing 5, and 3/5 is missing 2.' },
      { id: 'digits', text: 'I compared tops, then bottoms. 4 is more than 3, and 9 is more than 5.' },
      { id: 'half', text: 'I compared each with one half. 4/9 is less than one half, and 3/5 is more.' },
      { id: 'unsure', text: UNSURE },
    ],
    explanation: '4/9 is just under one half, because half of 9 is 4.5. 3/5 is over one half, because half of 5 is 2.5.',
  },
  {
    id: 'T2',
    pair: [{ n: 5, d: 8 }, { n: 4, d: 7 }],
    reasons: [
      { id: 'units', text: 'I renamed both in fifty-sixths. 5/8 is 35/56, and 4/7 is 32/56.' },
      { id: 'digits', text: 'I compared tops, then bottoms. 5 is more than 4, and 8 is more than 7.' },
      { id: 'gap', text: 'I counted the missing pieces. 5/8 is missing 3, and 4/7 is missing 3.' },
      { id: 'unsure', text: UNSURE },
    ],
    explanation: '5/8 is 35/56 and 4/7 is 32/56. The pieces are now the same size, so 35 of them beats 32.',
  },
  {
    id: 'T3',
    pair: [{ n: 3, d: 6 }, { n: 4, d: 8 }],
    reasons: [
      { id: 'digits', text: 'I compared tops, then bottoms. 3 is less than 4, and 6 is less than 8.' },
      { id: 'equiv', text: 'I simplified both fractions. 3/6 is one half, and 4/8 is one half.' },
      { id: 'gap', text: 'I counted the missing pieces. 3/6 is missing 3, and 4/8 is missing 4.' },
      { id: 'unsure', text: UNSURE },
    ],
    explanation: '3 is half of 6, and 4 is half of 8. Both fractions name the same amount.',
  },
]

export const reasonText = (id: TransferId, reason: ReasonId): string =>
  TRANSFER_ITEMS.find((item) => item.id === id)?.reasons.find((option) => option.id === reason)?.text ?? ''

/** One question for the learner, chosen from what was selected and nothing else. */
export function followUp(reason: ReasonId, valid: boolean, correct: boolean): string {
  if (valid) {
    return correct
      ? 'Can you prove it a second way?'
      : 'Your reason can settle this. Read it again and check which side it supports.'
  }
  if (reason === 'digits') return 'Try your rule on 4/9 and 3/5. What does it pick? Which is greater?'
  if (reason === 'gap') return 'Try your rule on 1/2 and 5/8. What does it pick? Which is greater?'
  return 'Which pieces are bigger? How far is each fraction from one half?'
}
