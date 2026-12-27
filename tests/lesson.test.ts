import { describe, expect, test } from 'vitest'
import { buildReport, canEnter, createRun, currentPhase, discovery, needsWords, reduce, type Action, type Run } from '../src/domain/lesson'
import type { LabId } from '../src/domain/fractions'

const play = (run: Run, ...actions: Action[]) => actions.reduce(reduce, run)

const toLab: Action[] = [
  { type: 'entry/pick', pick: 'left' },
  { type: 'entry/confidence', confidence: 'sure' },
  { type: 'entry/commit' },
  { type: 'entry/identify', answer: 'no' },
  { type: 'advance', from: 'demo' },
]
const trial = (k: number, prediction: 'left' | 'right' | 'equal', lab: LabId = 'A'): Action[] => [
  { type: 'lab/set', lab, k },
  { type: 'lab/predict', lab, prediction },
  { type: 'lab/commit', lab },
]
const toTransfer: Action[] = [
  ...toLab,
  ...trial(7, 'right'),
  { type: 'advance', from: 'lab' },
  { type: 'explain/pick', option: 'half' },
  { type: 'explain/commit' },
  { type: 'advance', from: 'explain' },
]
const answer = (
  pick: 'left' | 'right' | 'equal',
  reason: Extract<Action, { type: 'transfer/reason' }>['reason'],
): Action[] => [
  { type: 'transfer/pick', pick },
  { type: 'transfer/confidence', confidence: 'sure' },
  { type: 'transfer/lock' },
  { type: 'transfer/reason', reason },
  { type: 'transfer/commit' },
]
const perfect = [...answer('right', 'half'), ...answer('left', 'units'), ...answer('equal', 'equiv')]

describe('transitions', () => {
  test('incomplete or repeated commits change nothing', () => {
    const start = createRun()
    expect(reduce(start, { type: 'entry/commit' })).toBe(start)
    const committed = play(start, ...toLab.slice(0, 3))
    expect(reduce(committed, { type: 'entry/commit' })).toBe(committed)
    expect(reduce(committed, { type: 'entry/pick', pick: 'right' })).toBe(committed)
    const tested = play(start, ...toLab, ...trial(6, 'equal'))
    expect(reduce(tested, { type: 'lab/commit', lab: 'A' })).toBe(tested)
    expect(reduce(tested, { type: 'lab/predict', lab: 'A', prediction: 'left' })).toBe(tested)
  })

  test('later steps cannot be entered or driven early', () => {
    const start = createRun()
    for (const phase of ['lab', 'explain', 'transfer', 'remix'] as const) expect(canEnter(start, phase)).toBe(false)
    expect(play(start, ...trial(7, 'right'), ...perfect, { type: 'advance', from: 'lab' })).toBe(start)
    const lab = play(start, ...toLab)
    expect(reduce(lab, { type: 'advance', from: 'lab' })).toBe(lab)
    expect(play(lab, ...trial(5, 'left', 'B'))).toBe(lab)
  })

  test('unknown values are rejected', () => {
    const lab = play(createRun(), ...toLab)
    for (const action of [
      { type: 'lab/set', lab: 'A', k: 10 },
      { type: 'lab/set', lab: 'A', k: 5.5 },
      { type: 'lab/set', lab: 'Z', k: 5 },
      { type: 'lab/predict', lab: 'A', prediction: 'up' },
      { type: 'nonsense' },
    ]) {
      expect(reduce(lab, action as Action)).toBe(lab)
    }
    const transfer = play(createRun(), ...toTransfer, ...answer('right', 'half').slice(0, 3))
    expect(reduce(transfer, { type: 'transfer/reason', reason: 'units' })).toBe(transfer)
  })

  test('changing the number discards the pending prediction and keeps trials', () => {
    const run = play(createRun(), ...toLab, ...trial(5, 'left'), { type: 'lab/set', lab: 'A', k: 6 })
    expect(run.labs.A).toEqual({ stage: 'predicting', k: 6, prediction: null })
    const pending = play(run, { type: 'lab/predict', lab: 'A', prediction: 'left' }, { type: 'lab/set', lab: 'A', k: 8 })
    expect(pending.labs.A.prediction).toBeNull()
    expect(buildReport(pending).labs.A.trials).toHaveLength(1)
  })

  test('reset returns a clean run', () => {
    expect(play(createRun(), ...toTransfer, ...perfect, { type: 'reset' })).toEqual(createRun())
  })
})

describe('evidence', () => {
  test('finding the split and predicting it are separate facts', () => {
    const run = play(createRun(), ...toLab, ...trial(9, 'left'), ...trial(7, 'left'), ...trial(5, 'left'), {
      type: 'lab/set',
      lab: 'A',
      k: 7,
    }, ...trial(7, 'right').slice(1))
    const { A } = buildReport(run).labs
    expect(A.discovery).toBe('own')
    expect(A.highlight).toMatchObject({ k: 7, prediction: 'left', predictionCorrect: false, repeat: false })
    expect(A.trials.at(-1)).toMatchObject({ k: 7, repeat: true, predictionCorrect: true })
    expect(A.firstTries).toHaveLength(3)
    expect(A.predictedCorrectly).toBe(1)
  })

  test('hints and guidance are recorded, and guidance needs an attempt', () => {
    const lab = play(createRun(), ...toLab)
    expect(reduce(lab, { type: 'lab/guide', lab: 'A' })).toBe(lab)
    const hinted = play(lab, { type: 'lab/hint', lab: 'A' }, { type: 'lab/hint', lab: 'A' }, { type: 'lab/hint', lab: 'A' })
    expect(buildReport(hinted).labs.A.hints).toBe(2)
    const guided = play(hinted, ...trial(6, 'equal'), { type: 'lab/guide', lab: 'A' })
    expect(guided.events.filter(({ type }) => type === 'trial')).toHaveLength(1)
    expect(discovery(play(guided, ...trial(7, 'right')), 'A')).toBe('guided')
    expect(canEnter(play(guided, { type: 'advance', from: 'lab' }), 'explain')).toBe(true)
  })

  test('an explanation retry keeps the first choice', () => {
    const run = play(createRun(), ...toLab, ...trial(7, 'right'), { type: 'advance', from: 'lab' },
      { type: 'explain/pick', option: 'denominator' }, { type: 'explain/commit' }, { type: 'explain/retry' },
      { type: 'explain/pick', option: 'units' }, { type: 'explain/commit' })
    expect(buildReport(run).explanations).toEqual(['denominator', 'units'])
  })

  test('fresh items are scored only on the first pair of responses', () => {
    const run = play(createRun(), ...toTransfer, ...answer('right', 'gap'), ...answer('right', 'units'))
    expect(buildReport(run).transfer).toEqual({ completed: 2, total: 3, results: null })
    const done = play(run, ...answer('equal', 'equiv'))
    expect(currentPhase(done)).toBe('report')
    expect(buildReport(done).transfer.results).toMatchObject({ correct: 2, justified: 1 })
    const practiced = play(done, { type: 'practice/commit', id: 'T1', pick: 'right', reason: 'half' }, ...perfect)
    expect(buildReport(practiced)).toMatchObject({ practiceCount: 1, transfer: { results: { correct: 2, justified: 1 } } })
  })

  test('two more rules open after the first is broken, or from the guide, and stay out of the fresh results', () => {
    const lab = play(createRun(), ...toLab)
    expect(canEnter(lab, 'lab-c')).toBe(false)
    expect(play(lab, ...trial(5, 'right', 'C'))).toBe(lab)
    const preview = reduce(createRun(), { type: 'labs/preview' })
    expect(canEnter(preview, 'lab-d')).toBe(true)
    expect(buildReport(preview).status).toBe('empty')
    const broken = play(lab, ...trial(7, 'right'), ...trial(3, 'left', 'C'), ...trial(4, 'equal', 'C'), ...trial(5, 'left', 'C'), ...trial(4, 'right', 'D'))
    const { labs } = buildReport(broken)
    expect(labs.C.trials.map(({ outcome }) => outcome)).toEqual(['agree', 'tie', 'minimal'])
    expect(labs.C.predictedCorrectly).toBe(2)
    expect([labs.C.discovery, labs.D.discovery, labs.B.discovery]).toEqual(['own', 'own', 'none'])
    expect(currentPhase(broken)).toBe('lab')
  })

  test('own words are asked for once, before the second reason, and never change a score', () => {
    const second = play(createRun(), ...toTransfer, ...answer('right', 'half'), ...answer('left', 'units').slice(0, 3))
    expect(needsWords(second)).toBe(true)
    for (const text of ['', '   ', 'x'.repeat(281)]) {
      expect(reduce(second, { type: 'transfer/words', words: { how: 'written', text } })).toBe(second)
    }
    const results = [
      { how: 'written', text: '<b>35 pieces</b>' } as const, { how: 'aloud' } as const, { how: 'skipped' } as const,
    ].map((words) => {
      const saved = play(second, { type: 'transfer/words', words })
      expect(needsWords(saved)).toBe(false)
      expect(saved.events).toBe(second.events)
      expect(reduce(saved, { type: 'transfer/words', words: { how: 'aloud' } })).toBe(saved)
      const done = play(saved, ...answer('left', 'units').slice(3), ...answer('equal', 'equiv'))
      expect(buildReport(done).words).toEqual(words)
      return buildReport(done).transfer
    })
    expect(results[1]).toEqual(results[0])
    expect(results[2]).toEqual(results[0])
  })

  test('random action sequences never change a committed first attempt', () => {
    let seed = 7
    const next = (size: number) => (seed = (seed * 48271) % 2147483647) % size
    const pool: Action[] = [
      ...toTransfer, ...perfect, ...answer('left', 'digits'), ...answer('equal', 'gap'),
      ...trial(5, 'left'), ...trial(6, 'equal'), ...trial(5, 'left', 'B'), { type: 'explain/retry' },
      { type: 'transfer/words', words: { how: 'skipped' } }, { type: 'lab/hint', lab: 'A' }, { type: 'lab/guide', lab: 'A' },
      { type: 'practice/commit', id: 'T1', pick: 'right', reason: 'half' },
    ]
    let finished = 0
    for (let round = 0; round < 60; round++) {
      let run = round % 2 ? createRun() : play(createRun(), ...toTransfer)
      let entry = ''
      let first: string[] = []
      for (let step = 0; step < 400; step++) {
        run = reduce(run, pool[next(pool.length)] as Action)
        const answers = run.events.filter(({ type }) => type === 'transfer').map((event) => JSON.stringify(event))
        expect(answers.slice(0, first.length)).toEqual(first)
        expect(answers.length).toBeLessThanOrEqual(3)
        first = answers
        const opening = JSON.stringify(run.events.find(({ type }) => type === 'entry') ?? '')
        if (entry !== '""' && entry !== '') expect(opening).toBe(entry)
        entry = opening
      }
      if (run.transfer.stage === 'done') finished++
    }
    expect(finished).toBeGreaterThan(20)
  })

  test('guidance and mirror practice never change the three fresh items', () => {
    const done = play(createRun(), ...toTransfer, ...perfect)
    const before = buildReport(done).transfer
    const mirrored = play(done, ...trial(8, 'right', 'B'), ...trial(6, 'equal', 'B'), ...trial(4, 'left', 'B'), ...trial(5, 'left', 'B'))
    expect(buildReport(mirrored).transfer).toEqual(before)
    expect(buildReport(mirrored).labs.B.trials.map(({ outcome }) => outcome)).toEqual(['agree', 'tie', 'other', 'minimal'])
    expect(before.results).toMatchObject({ correct: 3, justified: 3 })
  })
})
