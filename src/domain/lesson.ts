import {
  classifyLab,
  compare,
  labPair,
  labSettings,
  LAB_IDS,
  type Classification,
  type Comparison,
  type LabId,
} from './fractions'
import {
  TRANSFER_IDS,
  checkTransfer,
  isCorrectPick,
  isReasonFor,
  type ReasonId,
  type TransferId,
} from './scoring'

export type Confidence = 'guessing' | 'unsure' | 'sure'
export type ExplainId = 'half' | 'units' | 'denominator' | 'missing' | 'whole'
export type Phase = 'demo' | 'lab' | 'explain' | 'transfer' | 'report' | 'remix' | 'lab-c' | 'lab-d'

const PICKS: readonly string[] = ['left', 'right', 'equal']
/** The new pair that asks for the learner's own words before any options appear. */
export const WORDS_ITEM: TransferId = 'T2'
export const WORDS_LIMIT = 280
const CONFIDENCES: readonly string[] = ['guessing', 'unsure', 'sure']
const EXPLAIN_IDS: readonly string[] = ['half', 'units', 'denominator', 'missing', 'whole']
const VALID_EXPLANATIONS: readonly string[] = ['half', 'units']

export type LessonEvent =
  | { readonly type: 'entry'; readonly pick: Comparison; readonly confidence: Confidence }
  | { readonly type: 'identify'; readonly answer: 'yes' | 'no' }
  | {
      readonly type: 'trial'
      readonly lab: LabId
      readonly k: number
      readonly prediction: Comparison
      readonly outcome: Classification
    }
  | { readonly type: 'hint'; readonly lab: LabId; readonly level: 1 | 2 }
  | { readonly type: 'guided'; readonly lab: LabId }
  | { readonly type: 'explain'; readonly option: ExplainId }
  | {
      readonly type: 'transfer'
      readonly id: TransferId
      readonly pick: Comparison
      readonly confidence: Confidence
      readonly reason: ReasonId
    }
  | { readonly type: 'practice'; readonly id: TransferId; readonly pick: Comparison; readonly reason: ReasonId }
  | { readonly type: 'advance'; readonly from: 'demo' | 'lab' | 'explain' }

export type EntryState =
  | { readonly stage: 'choosing'; readonly pick: Comparison | null; readonly confidence: Confidence | null }
  | { readonly stage: 'asked' }
  | { readonly stage: 'ruled' }

export interface LabState {
  readonly stage: 'predicting' | 'revealed'
  readonly k: number
  readonly prediction: Comparison | null
}

export type ExplainState =
  | { readonly stage: 'choosing'; readonly pick: ExplainId | null }
  | { readonly stage: 'feedback'; readonly pick: ExplainId }

export type TransferState =
  | {
      readonly stage: 'choice'
      readonly index: number
      readonly pick: Comparison | null
      readonly confidence: Confidence | null
    }
  | {
      readonly stage: 'reason'
      readonly index: number
      readonly pick: Comparison
      readonly confidence: Confidence
      readonly reason: ReasonId | null
    }
  | { readonly stage: 'done' }

/** The learner's own words. Kept beside the events, because they never count towards a score. */
export type Words = { readonly how: 'written'; readonly text: string } | { readonly how: 'aloud' | 'skipped' }

export interface Run {
  readonly events: readonly LessonEvent[]
  readonly entry: EntryState
  readonly labs: Readonly<Record<LabId, LabState>>
  readonly explain: ExplainState
  readonly transfer: TransferState
  readonly words: Words | null
  /** Set when a teacher opens the optional labs from the guide. */
  readonly preview: boolean
}

export type Action =
  | { type: 'entry/pick'; pick: Comparison }
  | { type: 'entry/confidence'; confidence: Confidence }
  | { type: 'entry/commit' }
  | { type: 'entry/identify'; answer: 'yes' | 'no' }
  | { type: 'advance'; from: 'demo' | 'lab' | 'explain' }
  | { type: 'labs/preview' }
  | { type: 'lab/set'; lab: LabId; k: number }
  | { type: 'lab/predict'; lab: LabId; prediction: Comparison }
  | { type: 'lab/commit'; lab: LabId }
  | { type: 'lab/edit'; lab: LabId }
  | { type: 'lab/hint'; lab: LabId }
  | { type: 'lab/guide'; lab: LabId }
  | { type: 'explain/pick'; option: ExplainId }
  | { type: 'explain/commit' }
  | { type: 'explain/retry' }
  | { type: 'transfer/pick'; pick: Comparison }
  | { type: 'transfer/confidence'; confidence: Confidence }
  | { type: 'transfer/lock' }
  | { type: 'transfer/words'; words: Words }
  | { type: 'transfer/reason'; reason: ReasonId }
  | { type: 'transfer/commit' }
  | { type: 'practice/commit'; id: TransferId; pick: Comparison; reason: ReasonId }
  | { type: 'reset' }

const freshLab = (id: LabId): LabState => ({
  stage: 'predicting',
  k: labSettings(id)[0] as number,
  prediction: null,
})

export function createRun(): Run {
  return {
    events: [],
    entry: { stage: 'choosing', pick: null, confidence: null },
    labs: { A: freshLab('A'), B: freshLab('B'), C: freshLab('C'), D: freshLab('D') },
    explain: { stage: 'choosing', pick: null },
    transfer: { stage: 'choice', index: 0, pick: null, confidence: null },
    words: null,
    preview: false,
  }
}

/** True while the learner should explain in their own words, before any listed reason is shown. */
export function needsWords({ transfer, words }: Run): boolean {
  return transfer.stage === 'reason' && TRANSFER_IDS[transfer.index] === WORDS_ITEM && words === null
}

const isLab = (value: string): value is LabId => (LAB_IDS as readonly string[]).includes(value)

export function hasAdvanced(run: Run, from: 'demo' | 'lab' | 'explain'): boolean {
  return run.events.some((event) => event.type === 'advance' && event.from === from)
}

export type TrialEvent = Extract<LessonEvent, { type: 'trial' }>
export type TransferEvent = Extract<LessonEvent, { type: 'transfer' }>

export function trialsFor(run: Run, lab: LabId): readonly TrialEvent[] {
  return run.events.filter((event): event is TrialEvent => event.type === 'trial' && event.lab === lab)
}

export function hintLevel(run: Run, lab: LabId): 0 | 1 | 2 {
  const count = run.events.filter((event) => event.type === 'hint' && event.lab === lab).length
  return count === 0 ? 0 : count === 1 ? 1 : 2
}

export type Discovery = 'none' | 'own' | 'guided'

/** Whether the smallest reversal was found before or after the worked solution opened. */
export function discovery(run: Run, lab: LabId): Discovery {
  for (const event of run.events) {
    if (event.type === 'guided' && event.lab === lab) return 'guided'
    if (event.type === 'trial' && event.lab === lab && event.outcome === 'minimal') return 'own'
  }
  return 'none'
}

export const isExplanationValid = (option: string): boolean => VALID_EXPLANATIONS.includes(option)

export function canEnter(run: Run, phase: Phase): boolean {
  switch (phase) {
    case 'demo':
    case 'report':
      return true
    case 'lab':
      return hasAdvanced(run, 'demo')
    case 'explain':
      return hasAdvanced(run, 'lab')
    case 'transfer':
      return hasAdvanced(run, 'explain')
    case 'remix':
      return run.transfer.stage === 'done'
    case 'lab-c':
    case 'lab-d':
      return run.preview || discovery(run, 'A') !== 'none'
  }
}

export function currentPhase(run: Run): Phase {
  if (run.transfer.stage === 'done') return 'report'
  if (canEnter(run, 'transfer')) return 'transfer'
  if (canEnter(run, 'explain')) return 'explain'
  if (canEnter(run, 'lab')) return 'lab'
  return 'demo'
}

export function isLabOpen(run: Run, lab: LabId): boolean {
  if (lab === 'A') return canEnter(run, 'lab') && !hasAdvanced(run, 'lab')
  return canEnter(run, lab === 'B' ? 'remix' : 'lab-c')
}

const isExplainOpen = (run: Run) => canEnter(run, 'explain') && !hasAdvanced(run, 'explain')

const record = (run: Run, event: LessonEvent): readonly LessonEvent[] => [...run.events, Object.freeze(event)]

const withLab = (run: Run, lab: LabId, next: LabState): Run => ({ ...run, labs: { ...run.labs, [lab]: next } })

function canAdvance(run: Run, from: 'demo' | 'lab' | 'explain'): boolean {
  if (hasAdvanced(run, from)) return false
  if (from === 'demo') return run.entry.stage === 'ruled'
  if (from === 'lab') return canEnter(run, 'lab') && discovery(run, 'A') !== 'none'
  return canEnter(run, 'explain') && run.explain.stage === 'feedback'
}

/** Invalid transitions return the same run object unchanged. */
export function reduce(run: Run, action: Action): Run {
  switch (action.type) {
    case 'entry/pick':
      if (run.entry.stage !== 'choosing' || !PICKS.includes(action.pick)) return run
      return { ...run, entry: { ...run.entry, pick: action.pick } }

    case 'entry/confidence':
      if (run.entry.stage !== 'choosing' || !CONFIDENCES.includes(action.confidence)) return run
      return { ...run, entry: { ...run.entry, confidence: action.confidence } }

    case 'entry/commit': {
      if (run.entry.stage !== 'choosing') return run
      const { pick, confidence } = run.entry
      if (!pick || !confidence) return run
      return { ...run, events: record(run, { type: 'entry', pick, confidence }), entry: { stage: 'asked' } }
    }

    case 'entry/identify':
      if (run.entry.stage !== 'asked' || !['yes', 'no'].includes(action.answer)) return run
      return {
        ...run,
        events: record(run, { type: 'identify', answer: action.answer }),
        entry: { stage: 'ruled' },
      }

    case 'advance':
      if (!canAdvance(run, action.from)) return run
      return { ...run, events: record(run, { type: 'advance', from: action.from }) }

    case 'labs/preview':
      return run.preview ? run : { ...run, preview: true }

    case 'lab/set':
      if (!isLab(action.lab) || !isLabOpen(run, action.lab)) return run
      if (!labSettings(action.lab).includes(action.k) || run.labs[action.lab].k === action.k) return run
      return withLab(run, action.lab, { stage: 'predicting', k: action.k, prediction: null })

    case 'lab/predict': {
      if (!isLab(action.lab) || !isLabOpen(run, action.lab) || !PICKS.includes(action.prediction)) return run
      const lab = run.labs[action.lab]
      if (lab.stage !== 'predicting') return run
      return withLab(run, action.lab, { ...lab, prediction: action.prediction })
    }

    case 'lab/commit': {
      if (!isLab(action.lab) || !isLabOpen(run, action.lab)) return run
      const { stage, k, prediction } = run.labs[action.lab]
      if (stage !== 'predicting' || !prediction) return run
      const outcome = classifyLab(action.lab, k)
      return withLab(
        { ...run, events: record(run, { type: 'trial', lab: action.lab, k, prediction, outcome }) },
        action.lab,
        { stage: 'revealed', k, prediction },
      )
    }

    case 'lab/edit': {
      if (!isLab(action.lab) || !isLabOpen(run, action.lab)) return run
      const lab = run.labs[action.lab]
      if (lab.stage !== 'revealed') return run
      return withLab(run, action.lab, { stage: 'predicting', k: lab.k, prediction: null })
    }

    case 'lab/hint': {
      if (!isLab(action.lab) || !isLabOpen(run, action.lab)) return run
      const level = hintLevel(run, action.lab)
      if (level === 2) return run
      return { ...run, events: record(run, { type: 'hint', lab: action.lab, level: level === 0 ? 1 : 2 }) }
    }

    case 'lab/guide':
      if (!isLab(action.lab) || !isLabOpen(run, action.lab)) return run
      if (trialsFor(run, action.lab).length === 0 || discovery(run, action.lab) !== 'none') return run
      return { ...run, events: record(run, { type: 'guided', lab: action.lab }) }

    case 'explain/pick':
      if (!isExplainOpen(run) || run.explain.stage !== 'choosing') return run
      if (!EXPLAIN_IDS.includes(action.option)) return run
      return { ...run, explain: { stage: 'choosing', pick: action.option } }

    case 'explain/commit': {
      if (!isExplainOpen(run) || run.explain.stage !== 'choosing' || !run.explain.pick) return run
      const option = run.explain.pick
      return {
        ...run,
        events: record(run, { type: 'explain', option }),
        explain: { stage: 'feedback', pick: option },
      }
    }

    case 'explain/retry':
      if (!isExplainOpen(run) || run.explain.stage !== 'feedback') return run
      return { ...run, explain: { stage: 'choosing', pick: null } }

    case 'transfer/pick':
      if (!canEnter(run, 'transfer') || run.transfer.stage !== 'choice') return run
      if (!PICKS.includes(action.pick)) return run
      return { ...run, transfer: { ...run.transfer, pick: action.pick } }

    case 'transfer/confidence':
      if (!canEnter(run, 'transfer') || run.transfer.stage !== 'choice') return run
      if (!CONFIDENCES.includes(action.confidence)) return run
      return { ...run, transfer: { ...run.transfer, confidence: action.confidence } }

    case 'transfer/lock': {
      if (!canEnter(run, 'transfer') || run.transfer.stage !== 'choice') return run
      const { index, pick, confidence } = run.transfer
      if (!pick || !confidence) return run
      return { ...run, transfer: { stage: 'reason', index, pick, confidence, reason: null } }
    }

    case 'transfer/words': {
      if (!needsWords(run)) return run
      const { words } = action
      if (words.how !== 'written') {
        return ['aloud', 'skipped'].includes(words.how) ? { ...run, words: { how: words.how } } : run
      }
      const text = words.text.trim()
      if (!text || text.length > WORDS_LIMIT) return run
      return { ...run, words: { how: 'written', text } }
    }

    case 'transfer/reason': {
      if (run.transfer.stage !== 'reason') return run
      if (!isReasonFor(TRANSFER_IDS[run.transfer.index] as string, action.reason)) return run
      return { ...run, transfer: { ...run.transfer, reason: action.reason } }
    }

    case 'transfer/commit': {
      if (run.transfer.stage !== 'reason' || !run.transfer.reason) return run
      const { index, pick, confidence, reason } = run.transfer
      const id = TRANSFER_IDS[index] as TransferId
      const next = index + 1
      return {
        ...run,
        events: record(run, { type: 'transfer', id, pick, confidence, reason }),
        transfer:
          next === TRANSFER_IDS.length
            ? { stage: 'done' }
            : { stage: 'choice', index: next, pick: null, confidence: null },
      }
    }

    case 'practice/commit':
      if (run.transfer.stage !== 'done' || !PICKS.includes(action.pick)) return run
      if (!isReasonFor(action.id, action.reason)) return run
      return {
        ...run,
        events: record(run, { type: 'practice', id: action.id, pick: action.pick, reason: action.reason }),
      }

    case 'reset':
      return createRun()

    default:
      return run
  }
}

export interface TrialEvidence extends TrialEvent {
  readonly predictionCorrect: boolean
  readonly repeat: boolean
}

export interface LabEvidence {
  readonly trials: readonly TrialEvidence[]
  readonly firstTries: readonly TrialEvidence[]
  readonly predictedCorrectly: number
  readonly discovery: Discovery
  readonly hints: 0 | 1 | 2
  readonly highlight: TrialEvidence | null
}

function labEvidence(run: Run, lab: LabId): LabEvidence {
  const seen = new Set<number>()
  const trials = trialsFor(run, lab).map((trial): TrialEvidence => {
    const repeat = seen.has(trial.k)
    seen.add(trial.k)
    return { ...trial, repeat, predictionCorrect: compare(...labPair(lab, trial.k)) === trial.prediction }
  })
  const firstTries = trials.filter((trial) => !trial.repeat)
  const byOutcome = (outcome: Classification) => firstTries.find((trial) => trial.outcome === outcome)
  return {
    trials,
    firstTries,
    predictedCorrectly: firstTries.filter((trial) => trial.predictionCorrect).length,
    discovery: discovery(run, lab),
    hints: hintLevel(run, lab),
    highlight: byOutcome('minimal') ?? byOutcome('other') ?? byOutcome('tie') ?? firstTries.at(-1) ?? null,
  }
}

export interface Report {
  readonly status: 'empty' | 'partial' | 'complete'
  readonly entry: Extract<LessonEvent, { type: 'entry' }> | null
  readonly labs: Readonly<Record<LabId, LabEvidence>>
  readonly explanations: readonly ExplainId[]
  readonly transfer: {
    readonly completed: number
    readonly total: number
    /** Null until every first response is committed, so nothing leaks early. */
    readonly results: null | {
      readonly correct: number
      readonly justified: number
      readonly items: readonly (TransferEvent & { readonly correct: boolean; readonly justified: boolean })[]
    }
  }
  readonly practiceCount: number
  readonly words: Words | null
}

export function buildReport(run: Run): Report {
  const { events } = run
  const first = events.filter((event): event is TransferEvent => event.type === 'transfer')
  const items = first.map((event) => ({
    ...event,
    correct: isCorrectPick(event.id, event.pick),
    justified: checkTransfer(event.id, event.pick, event.reason),
  }))
  const complete = run.transfer.stage === 'done'
  return {
    status: complete ? 'complete' : events.length === 0 ? 'empty' : 'partial',
    entry: events.find((event) => event.type === 'entry') ?? null,
    labs: { A: labEvidence(run, 'A'), B: labEvidence(run, 'B'), C: labEvidence(run, 'C'), D: labEvidence(run, 'D') },
    explanations: events.flatMap((event) => (event.type === 'explain' ? [event.option] : [])),
    transfer: {
      completed: first.length,
      total: TRANSFER_IDS.length,
      results: complete
        ? {
            items,
            correct: items.filter((item) => item.correct).length,
            justified: items.filter((item) => item.justified).length,
          }
        : null,
    },
    practiceCount: events.filter((event) => event.type === 'practice').length,
    words: run.words,
  }
}
