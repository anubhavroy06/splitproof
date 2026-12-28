import { useRef, useState } from 'react'
import { compare, labPair } from '../domain/fractions'
import { currentPhase, hasAdvanced, type Action, type Run } from '../domain/lesson'
import { CONFIDENCE_LABELS } from '../content/lesson'
import { CommitButton, ComparisonChoice, ConfidenceChoice, useFocusOnChange } from './controls'
import { NumberLine } from './NumberLine'
import { MathText } from './Fraction'
import { RuleCards, Votes } from './players'
import { Hook, MoreToTry } from './Stage'
import { sideSymbol } from '../content/words'

const PAIR = labPair('A', 5)
const TRUTH = compare(...PAIR)

export interface ScreenProps {
  run: Run
  dispatch: (action: Action) => void
  go: (route: string) => void
  onReset: () => void
}

export function Demo({ run, dispatch, go, onReset }: ScreenProps) {
  const [tried, setTried] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const rules = useRef<HTMLHeadingElement>(null)
  const { entry } = run
  useFocusOnChange(entry.stage === 'ruled' ? rules : heading, entry.stage)

  if (entry.stage === 'choosing') {
    return (
      <div className="screen">
        <div className="opening">
          <form
            className="opening-form"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              setTried(true)
              dispatch({ type: 'entry/commit' })
            }}
          >
            <h1 ref={heading} tabIndex={-1}>
              Which is greater?
            </h1>
            <ComparisonChoice
              legend={<span className="sr-only">Choose the greater fraction, or equal</span>}
              pair={PAIR}
              value={entry.pick}
              onChange={(pick) => dispatch({ type: 'entry/pick', pick })}
              error={tried && !entry.pick ? 'Choose a fraction or Equal first.' : null}
            />
            <ConfidenceChoice
              value={entry.confidence}
              onChange={(confidence) => dispatch({ type: 'entry/confidence', confidence })}
              error={tried && !entry.confidence ? 'Choose how sure you are. A guess is fine.' : null}
            />
            <CommitButton type="submit" className="button button-main">
              Lock in my answer
            </CommitButton>
          </form>
          <Hook />
        </div>
        <MoreToTry />
      </div>
    )
  }

  const first = run.events.find((event) => event.type === 'entry')
  const identify = run.events.find((event) => event.type === 'identify')
  const moved = hasAdvanced(run, 'demo')

  return (
    <div className="screen">
      {moved && (
        <section className="notice" aria-labelledby="resume-title">
          <h2 id="resume-title">You have a run in progress</h2>
          <p>Your answers are still here. This page is now for review.</p>
          <div className="actions">
            <CommitButton className="button button-main" onClick={() => go(currentPhase(run))}>
              Resume my run
            </CommitButton>
            <CommitButton className="button" onClick={onReset}>
              Start over
            </CommitButton>
          </div>
        </section>
      )}
      <h1 ref={heading} tabIndex={-1}>
        They both got it right.
      </h1>
      <p className="lead">
        {first && (
          <>
            You chose <MathText>{sideSymbol(first.pick, PAIR)}</MathText> ({CONFIDENCE_LABELS[first.confidence].toLowerCase()}
            ).{' '}
            {first.pick === TRUTH ? 'That is right too.' : 'The strips show what happened.'}{' '}
          </>
        )}
        <MathText>3/5 is a little more than one half, and 2/4 is exactly one half.</MathText>
      </p>
      <div className="split">
        <div>
          <Votes pair={PAIR} />
          {entry.stage === 'asked' && (
            <section aria-labelledby="ask-title" className="ask">
              <h2 id="ask-title">Does this one answer tell you how each of them was thinking?</h2>
              <div className="actions">
                <CommitButton onClick={() => dispatch({ type: 'entry/identify', answer: 'yes' })}>Yes, it does</CommitButton>
                <CommitButton onClick={() => dispatch({ type: 'entry/identify', answer: 'no' })}>No, it doesn’t</CommitButton>
              </div>
            </section>
          )}
        </div>
        <figure className="evidence">
          <NumberLine left={PAIR[0]} right={PAIR[1]} />
          <figcaption>Two equal wholes. The amounts share one line from 0 to 1.</figcaption>
        </figure>
      </div>
      {entry.stage === 'ruled' && (
        <section aria-labelledby="rules-title" className="rules-section">
          <h2 id="rules-title" ref={rules} tabIndex={-1}>
            Same answer, different rules
          </h2>
          <p>
            {identify?.answer === 'yes' ? 'It can feel that way, but it can’t. ' : 'Right, it can’t. '}
            Two different rules can give the same answer. One of these rules will break on other fractions.
          </p>
          <RuleCards />
          {!moved && (
            <CommitButton
              className="button button-main"
              onClick={() => {
                dispatch({ type: 'advance', from: 'demo' })
                go('lab')
              }}
            >
              Design a test
            </CommitButton>
          )}
        </section>
      )}
    </div>
  )
}
