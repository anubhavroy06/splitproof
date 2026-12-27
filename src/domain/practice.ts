import { halfOf, type Pair } from './facts'
import { compare, isStrictReversal, labPair, labSettings, LAB_IDS, type FaultyRule, type Fraction } from './fractions'
import type { ReasonId } from './scoring'

/** What a practice pair is for. A faulty rule means the pair catches that rule. */
export type Goal = FaultyRule | 'close' | 'equal'
export const GOALS: readonly Goal[] = ['larger', 'gap', 'bottom', 'close', 'equal']

export interface PracticeItem {
  readonly pair: Pair
  readonly goal: Goal
}

const FRACTIONS: readonly Fraction[] = Array.from({ length: 11 }, (_, i) => i + 2).flatMap((d) =>
  Array.from({ length: d - 1 }, (_, i) => ({ n: i + 1, d })),
)
const name = ([a, b]: Pair) => [`${a.n}/${a.d}`, `${b.n}/${b.d}`].sort().join(' ')

/** Pairs a learner has met, or will meet, somewhere they are recorded. Practice never gives those away. */
const TAKEN: ReadonlySet<string> = new Set([
  ...LAB_IDS.flatMap((id) => labSettings(id).map((k) => name(labPair(id, k)))),
  ...(
    [
      [{ n: 4, d: 9 }, { n: 3, d: 5 }],
      [{ n: 5, d: 8 }, { n: 4, d: 7 }],
      [{ n: 3, d: 6 }, { n: 4, d: 8 }],
      [{ n: 1, d: 2 }, { n: 5, d: 8 }],
    ] as const
  ).map(name),
])

const fits: Readonly<Record<Goal, (pair: Pair) => boolean>> = {
  larger: (pair) => isStrictReversal(...pair, 'larger'),
  gap: (pair) => isStrictReversal(...pair, 'gap'),
  bottom: (pair) => isStrictReversal(...pair, 'bottom') && pair[0].n > 1 && pair[1].n > 1,
  // Both on the same side of one half and less than a tenth apart, so one half alone cannot settle it.
  close: ([a, b]) =>
    compare(a, b) !== 'equal' && a.d !== b.d && a.n !== b.n && halfOf(a) === halfOf(b) && Math.abs(a.n * b.d - b.n * a.d) * 10 < a.d * b.d,
  equal: ([a, b]) => compare(a, b) === 'equal' && a.d !== b.d,
}

const POOLS = Object.fromEntries(
  GOALS.map((goal) => [
    goal,
    FRACTIONS.flatMap((a) => FRACTIONS.map((b): Pair => [a, b])).filter((pair) => !TAKEN.has(name(pair)) && pair.every(({ d }) => d <= 10) && fits[goal](pair)),
  ]),
) as unknown as Readonly<Record<Goal, readonly Pair[]>>
export const poolFor = (goal: Goal): readonly Pair[] => POOLS[goal]

/** A small repeatable generator (mulberry32), so a seed always gives the same practice. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

/** Starts with the rule the learner actually selected, then moves on. It reads recorded choices only. */
export function goalsFrom(items: readonly { readonly reason: ReasonId }[] | null): readonly Goal[] {
  const picked = new Set(items?.map(({ reason }) => reason))
  const first: Goal[] = [...(picked.has('digits') ? (['larger'] as const) : []), ...(picked.has('gap') ? (['gap'] as const) : [])]
  if (items && first.length === 0) first.push('close')
  return [...new Set<Goal>([...first, 'larger', 'gap', 'bottom', 'equal', 'close'])]
}

/** The next pair for these goals. The greater side is balanced, and nothing in `seen` comes back. */
export function nextPractice(goals: readonly Goal[], seen: readonly PracticeItem[], random: () => number): PracticeItem {
  const goal = goals[seen.length % goals.length] as Goal
  const used = new Set(seen.map(({ pair }) => name(pair)))
  const fresh = POOLS[goal].filter((pair) => !used.has(name(pair)))
  const pool = fresh.length > 0 ? fresh : POOLS[goal]
  const lefts = seen.filter(({ pair }) => compare(...pair) === 'left').length
  const rights = seen.filter(({ pair }) => compare(...pair) === 'right').length
  const wanted = lefts === rights ? null : lefts > rights ? 'right' : 'left'
  const balanced = goal === 'equal' || !wanted ? pool : pool.filter((pair) => compare(...pair) === wanted)
  const from = balanced.length > 0 ? balanced : pool
  return { goal, pair: from[Math.floor(random() * from.length)] as Pair }
}
