import { useRef, useState } from 'react'
import {
  classifyLab,
  compare,
  applyRule,
  firstReversal,
  labRule,
  labPair,
  labSettings,
  type Comparison,
  type LabId,
} from '../domain/fractions'
import { buildReport, discovery, hintLevel, isLabOpen, trialsFor, type TrialEvidence } from '../domain/lesson'
import { LAB_COPY } from '../content/lesson'
import { fractionName, orderSentence, sideSymbol } from '../content/words'
import { CommitButton, RadioSet, useFocusOnChange } from './controls'
import { NumberLine } from './NumberLine'
import { Fraction, MathText } from './Fraction'
import { PlayerMark, Votes } from './players'
import { Burst } from './Stage'
import { PLAYER_OF, PLAYER_RULE } from '../content/rules'
import type { ScreenProps } from './Demo'

export function EvidenceReplay({ lab, k }: { lab: LabId; k: number }) {
  const start = labSettings(lab)[0] as number
  const [showing, setShowing] = useState<'before' | 'after'>('after')
  const shown = showing === 'before' ? start : k
  const pair = labPair(lab, shown)
  return (
    <figure className="evidence">
      {k !== start && (
        <div className="toggle" role="group" aria-label="Compare with the starting fractions">
          {(['before', 'after'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={showing === value} onClick={() => setShowing(value)}>
              {value === 'before' ? 'Before' : 'After my change'}
            </button>
          ))}
        </div>
      )}
      <NumberLine left={pair[0]} right={pair[1]} />
      <figcaption aria-live="polite">
        <MathText>{orderSentence(compare(...pair), pair)}</MathText> <MathText>{LAB_COPY[lab].because[classifyLab(lab, shown)]}</MathText>
      </figcaption>
    </figure>
  )
}

export function WorkedExample({ lab }: { lab: LabId }) {
  const rule = labRule(lab)
  const settings = labSettings(lab)
  const last = firstReversal(lab)
  const steps = settings.slice(0, last === undefined ? settings.length : settings.indexOf(last) + 1)
  return (
    <section className="worked" aria-labelledby={`worked-${lab}`}>
      <h2 id={`worked-${lab}`}>Worked example</h2>
      <p>
        <MathText>{LAB_COPY[lab].replay}</MathText> SplitProof made these steps. They don’t count as your tests.
      </p>
      <ol className="worked-steps">
        {steps.map((k) => {
          const pair = labPair(lab, k)
          return (
            <li key={k}>
              <NumberLine left={pair[0]} right={pair[1]} />
              <p>
                <MathText>{orderSentence(compare(...pair), pair)}</MathText> {PLAYER_OF[rule]} picks{' '}
                <MathText>{sideSymbol(applyRule(rule, ...pair) === 'left' ? 'left' : 'right', pair)}</MathText>.
              </p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

const OUTCOME_LABEL = { agree: 'Agree', tie: 'Tie', minimal: 'Opposite sides', other: 'Opposite sides' } as const

export function TrialTable({ lab, trials }: { lab: LabId; trials: readonly TrialEvidence[] }) {
  return (
    <div className="table-scroll" role="region" aria-label="Table of my tests" tabIndex={0}>
    <table className="trials">
      <caption>My tests, in the order I ran them</caption>
      <thead>
        <tr>
          <th scope="col">Test</th>
          <th scope="col">I predicted</th>
          <th scope="col">Greater</th>
          <th scope="col">Rules</th>
        </tr>
      </thead>
      <tbody>
        {trials.map((trial, index) => {
          const pair = labPair(lab, trial.k)
          return (
            <tr key={index}>
              <th scope="row">
                <Fraction value={LAB_COPY[lab].moving === 'left' ? pair[0] : pair[1]} />
                {trial.repeat && <span className="tag">repeat</span>}
              </th>
              <td>
                <MathText>{sideSymbol(trial.prediction, pair)}</MathText>{' '}
                <span className="verdict">{trial.predictionCorrect ? '✓ matched' : '✗ missed'}</span>
              </td>
              <td>
                <MathText>{sideSymbol(compare(...pair), pair)}</MathText>
              </td>
              <td>{OUTCOME_LABEL[trial.outcome]}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
    </div>
  )
}

export function Lab({ lab, run, dispatch, go }: ScreenProps & { lab: LabId }) {
  const copy = LAB_COPY[lab]
  const optional = lab === 'C' || lab === 'D'
  const state = run.labs[lab]
  const open = isLabOpen(run, lab)
  const [tried, setTried] = useState(false)
  const settings = labSettings(lab)
  const ascending = [...settings].sort((a, b) => a - b)
  const min = ascending[0] as number
  const max = ascending.at(-1) as number
  const pair = labPair(lab, state.k)
  const revealed = state.stage === 'revealed'
  const found = discovery(run, lab)
  const hints = hintLevel(run, lab)
  const trials = trialsFor(run, lab)
  const evidence = buildReport(run).labs[lab]
  const outcome = revealed ? copy.outcomes[classifyLab(lab, state.k)] : null
  const truth = revealed ? compare(...pair) : null

  const resultHeading = useRef<HTMLHeadingElement>(null)
  const worked = useRef<HTMLDivElement>(null)
  const controls = useRef<HTMLFieldSetElement>(null)
  useFocusOnChange(resultHeading, trials.length)
  useFocusOnChange(worked, found === 'guided')

  const set = (k: number) => {
    setTried(false)
    dispatch({ type: 'lab/set', lab, k })
  }

  const finish = (
    <CommitButton
      className="button button-main"
      onClick={() => {
        dispatch({ type: 'advance', from: 'lab' })
        go('explain')
      }}
    >
      Explain why it changed
    </CommitButton>
  )

  const leave = lab !== 'A' && (
    <CommitButton className="button button-main" onClick={() => go(optional ? 'rules' : 'report')}>
      {optional ? 'Back to the three rules' : 'Back to my evidence'}
    </CommitButton>
  )

  if (!open) {
    return (
      <div className="screen">
        <h1 tabIndex={-1}>My tests</h1>
        <p className="lead">This step is finished, so it is here for review only.</p>
        {trials.length > 0 && <TrialTable lab={lab} trials={evidence.trials} />}
        <WorkedExample lab={lab} />
        <CommitButton className="button button-main" onClick={() => go('explain')}>
          Go to the explanation
        </CommitButton>
      </div>
    )
  }

  return (
    <div className="screen">
      <h1 tabIndex={-1}>{copy.title}</h1>
      <p className="lead">{copy.question}</p>
      {optional && (
        <p className="rule-line">
          <PlayerMark name={PLAYER_OF[labRule(lab)]} />
          <span>
            <strong>{PLAYER_OF[labRule(lab)]}’s rule:</strong> {PLAYER_RULE[labRule(lab)]}
          </span>
        </p>
      )}
      <div className="split lab-split">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            setTried(true)
            if (!state.prediction || revealed) return
            setTried(false)
            dispatch({ type: 'lab/commit', lab })
          }}
        >
          <div className="bench">
            <span className={copy.moving === 'left' ? 'bench-live' : ''}>
              <Fraction value={pair[0]} size="large" />
            </span>
            <span className="bench-versus">and</span>
            <span className={copy.moving === 'right' ? 'bench-live' : ''}>
              <Fraction value={pair[1]} size="large" />
            </span>
          </div>
          <fieldset className="stepper" ref={controls} tabIndex={-1}>
            <legend>{copy.control}</legend>
            <div className="stepper-row">
              <button
                type="button"
                className="step"
                aria-label={`Make the ${copy.part} number smaller`}
                aria-disabled={state.k === min}
                onClick={() => state.k > min && set(state.k - 1)}
              >
                −
              </button>
              <div className="stepper-values">
                {ascending.map((k) => (
                  <label key={k}>
                    <input
                      type="radio"
                      name={`setting-${lab}`}
                      value={k}
                      checked={state.k === k}
                      onChange={() => set(k)}
                    />
                    <span>{k}</span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                className="step"
                aria-label={`Make the ${copy.part} number bigger`}
                aria-disabled={state.k === max}
                onClick={() => state.k < max && set(state.k + 1)}
              >
                +
              </button>
            </div>
            <p className="sr-only" aria-live="polite">
              Comparing {fractionName(pair[0])} and {fractionName(pair[1])}
            </p>
          </fieldset>
          {!revealed && (
            <>
              <RadioSet<Comparison>
                legend="Your prediction: which is greater?"
                variant="pills"
                value={state.prediction}
                onChange={(prediction) => dispatch({ type: 'lab/predict', lab, prediction })}
                error={tried && !state.prediction ? 'Make a prediction first.' : null}
                options={[
                  { value: 'left', label: <Fraction value={pair[0]} /> },
                  { value: 'equal', label: 'Equal' },
                  { value: 'right', label: <Fraction value={pair[1]} /> },
                ]}
              />
              <CommitButton type="submit" className="button button-main">
                Test my prediction
              </CommitButton>
            </>
          )}
          <details className="aside">
            <summary>What counts as smallest?</summary>
            <p>{copy.note}</p>
          </details>
        </form>

        <div className="result">
          {outcome && truth ? (
            <section aria-labelledby={`result-${lab}`}>
              <h2 id={`result-${lab}`} ref={resultHeading} tabIndex={-1}>
                {outcome.heading}
              </h2>
              {['minimal', 'other'].includes(classifyLab(lab, state.k)) && <Burst />}
              <Votes pair={pair} rule={labRule(lab)} />
              <p className="prediction">
                {state.prediction === truth ? (
                  '✓ Your prediction matched.'
                ) : (
                  <>
                    ✗ Your prediction missed. You said{' '}
                    <MathText>{sideSymbol(state.prediction as Comparison, pair)}</MathText>.
                  </>
                )}
              </p>
              <EvidenceReplay key={trials.length} lab={lab} k={state.k} />
              <p>{outcome.body}</p>
              <div className="actions">
                {lab === 'A' && found !== 'none' && finish}
                {found !== 'none' && leave}
                <CommitButton
                  onClick={() => {
                    dispatch({ type: 'lab/edit', lab })
                    controls.current?.focus()
                  }}
                >
                  Try another change
                </CommitButton>
              </div>
            </section>
          ) : (
            <p className="waiting">
              {trials.length === 0
                ? 'Change the number, predict, then test. The result will appear here.'
                : 'Make a prediction for this pair. Your earlier tests are saved below.'}
            </p>
          )}

          <section className="help" aria-label="Hints">
            {hints > 0 && (
              <ol className="hints">
                {copy.hints.slice(0, hints).map((hint) => (
                  <li key={hint}>
                    <MathText>{hint}</MathText>
                  </li>
                ))}
              </ol>
            )}
            <div className="actions">
              {hints < 2 && found === 'none' && (
                <CommitButton className="link-button" onClick={() => dispatch({ type: 'lab/hint', lab })}>
                  {hints === 0 ? 'Show a hint' : 'Show the second hint'}
                </CommitButton>
              )}
              {trials.length > 0 && found === 'none' && (
                <CommitButton className="link-button" onClick={() => dispatch({ type: 'lab/guide', lab })}>
                  Show a guided solution
                </CommitButton>
              )}
            </div>
            {found === 'none' && <p className="small">Using help is fine. Your evidence card will say so.</p>}
          </section>
        </div>
      </div>

      {found !== 'none' && (
        <div ref={worked} tabIndex={-1}>
          <WorkedExample lab={lab} />
          {found === 'guided' && (
            <div className="actions">
              <p className="small">Recorded as a guided solution.</p>
              {!revealed && lab === 'A' && finish}
              {!revealed && leave}
            </div>
          )}
          {found === 'own' && !revealed && lab === 'A' && finish}
        </div>
      )}
      {trials.length > 0 && <TrialTable lab={lab} trials={evidence.trials} />}
      {lab === 'B' && (
        <p>
          <a href="#report">Leave practice and return to my evidence</a>
        </p>
      )}
      {optional && found === 'none' && (
        <p>
          <a href="#rules">Leave this rule and return to the three rules</a>
        </p>
      )}
    </div>
  )
}
