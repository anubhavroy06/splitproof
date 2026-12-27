import { factsFor, type Half, type Pair } from './facts'
import type { Comparison } from './fractions'

export type Method = 'units' | 'half' | 'missing'
export const METHODS: readonly Method[] = ['units', 'half', 'missing']

/** Each step is something the learner fills in and this file can check exactly. */
export type Steps =
  | { readonly method: 'units'; readonly bottom: number; readonly tops: readonly [number, number] }
  | { readonly method: 'half'; readonly sides: readonly [Half, Half] }
  | { readonly method: 'missing'; readonly counts: readonly [number, number]; readonly larger: Comparison }
export type Proof = Steps & { readonly conclusion: Comparison }

export type ProofResult =
  /** One step is not true. `side` is the fraction it belongs to, when there is one. */
  | { readonly kind: 'step'; readonly step: 'bottom' | 'top' | 'half' | 'count' | 'larger'; readonly side: 0 | 1 | null }
  /** Every step is true, but together they do not decide this pair. */
  | { readonly kind: 'short'; readonly why: 'same-side' | 'unequal-counts' }
  /** The steps decide the pair the other way. */
  | { readonly kind: 'conclusion' }
  | { readonly kind: 'complete' }

export const MAX_BOTTOM = 999

/** One half decides a pair only when the fractions are on different sides of it, or when one of them is on it. */
export function halfSettles(pair: Pair): boolean {
  const [a, b] = factsFor(pair).half
  return a !== b || a === 'at'
}

/** Comparing what is missing needs no further proof when the counts match or the pieces are the same size. */
export function missingSettles([a, b]: Pair): boolean {
  return a.d - a.n === b.d - b.n || a.d === b.d
}

export function checkProof(pair: Pair, proof: Proof): ProofResult {
  const facts = factsFor(pair)
  const sides = [0, 1] as const
  switch (proof.method) {
    case 'units': {
      const { bottom, tops } = proof
      const fits = Number.isInteger(bottom) && bottom > 0 && bottom <= MAX_BOTTOM && pair.every(({ d }) => bottom % d === 0)
      if (!fits) return { kind: 'step', step: 'bottom', side: null }
      const wrong = sides.find((side) => tops[side] * pair[side].d !== pair[side].n * bottom)
      if (wrong !== undefined) return { kind: 'step', step: 'top', side: wrong }
      break
    }
    case 'half': {
      const wrong = sides.find((side) => proof.sides[side] !== facts.half[side])
      if (wrong !== undefined) return { kind: 'step', step: 'half', side: wrong }
      if (!halfSettles(pair)) return { kind: 'short', why: 'same-side' }
      break
    }
    case 'missing': {
      const wrong = sides.find((side) => proof.counts[side] !== facts.missing.counts[side])
      if (wrong !== undefined) return { kind: 'step', step: 'count', side: wrong }
      if (proof.larger !== facts.missing.larger) return { kind: 'step', step: 'larger', side: null }
      if (!missingSettles(pair)) return { kind: 'short', why: 'unequal-counts' }
      break
    }
  }
  return proof.conclusion === facts.order ? { kind: 'complete' } : { kind: 'conclusion' }
}
