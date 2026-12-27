import type { Comparison } from './fractions'

export type TransferId = 'T1' | 'T2' | 'T3'
export type ReasonId = 'half' | 'units' | 'equiv' | 'digits' | 'gap' | 'unsure'

export const TRANSFER_IDS: readonly TransferId[] = ['T1', 'T2', 'T3']

const KEY: Readonly<Record<TransferId, { side: Comparison; reason: ReasonId }>> = {
  T1: { side: 'right', reason: 'half' },
  T2: { side: 'left', reason: 'units' },
  T3: { side: 'equal', reason: 'equiv' },
}

const DISTRACTORS: readonly string[] = ['digits', 'gap', 'unsure']

export function isReasonFor(id: string, reasonId: string): boolean {
  if (!Object.hasOwn(KEY, id)) return false
  return DISTRACTORS.includes(reasonId) || KEY[id as TransferId].reason === reasonId
}

export function isCorrectPick(id: string, pick: string): boolean {
  return Object.hasOwn(KEY, id) && KEY[id as TransferId].side === pick
}

export function isValidReason(id: string, reasonId: string): boolean {
  return Object.hasOwn(KEY, id) && KEY[id as TransferId].reason === reasonId
}

/** Judges a choice and reason pair only. First-attempt eligibility lives in the reducer. */
export function checkTransfer(id: string, pick: string, reasonId: string): boolean {
  return isCorrectPick(id, pick) && isValidReason(id, reasonId)
}
