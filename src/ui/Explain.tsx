import { useRef, useState } from 'react'
import { hasAdvanced, isExplanationValid, type ExplainId } from '../domain/lesson'
import { EXPLAIN_OPTIONS } from '../content/lesson'
import { CommitButton, RadioSet, useFocusOnChange } from './controls'
import { MathText } from './Fraction'
import type { ScreenProps } from './Demo'

export const explanation = (id: ExplainId) => EXPLAIN_OPTIONS.find((option) => option.id === id)

export function Explain({ run, dispatch, go }: ScreenProps) {
  const [tried, setTried] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const feedback = useRef<HTMLHeadingElement>(null)
  const { explain } = run
  const closed = hasAdvanced(run, 'explain')
  const attempts = run.events.flatMap((event) => (event.type === 'explain' ? [event.option] : []))
  useFocusOnChange(explain.stage === 'feedback' ? feedback : heading, `${explain.stage}${attempts.length}`)

  const next = () => {
    dispatch({ type: 'advance', from: 'explain' })
    go('transfer')
  }

  if (closed) {
    return (
      <div className="screen screen-narrow">
        <h1 tabIndex={-1}>My explanation</h1>
        <p className="lead">This step is finished, so it is here for review only.</p>
        <ol className="attempts">
          {attempts.map((id, index) => (
            <li key={index}>
              <p>
                <strong>{index === 0 ? 'First choice' : `Retry ${index}`}:</strong>{' '}
                <MathText>{explanation(id)?.text ?? ''}</MathText>
              </p>
              <p>
                <MathText>{explanation(id)?.feedback ?? ''}</MathText>
              </p>
            </li>
          ))}
        </ol>
        <CommitButton className="button button-main" onClick={() => go('transfer')}>
          Continue
        </CommitButton>
      </div>
    )
  }

  if (explain.stage === 'feedback') {
    const valid = isExplanationValid(explain.pick)
    return (
      <div className="screen screen-narrow">
        <h1 tabIndex={-1}>Why did the answer change?</h1>
        <blockquote className="chosen">
          <MathText>{explanation(explain.pick)?.text ?? ''}</MathText>
        </blockquote>
        <section className="feedback" aria-labelledby="explain-result">
          <h2 id="explain-result" ref={feedback} tabIndex={-1}>
            {valid ? 'That reason works' : 'That reason has a gap'}
          </h2>
          <p>
            <MathText>{explanation(explain.pick)?.feedback ?? ''}</MathText>
          </p>
          <p className="small">
            {valid
              ? 'Picking a good reason from a list is a start. Saying it in your own words is stronger evidence.'
              : 'Your first choice stays on your evidence card. A retry is saved next to it.'}
          </p>
        </section>
        <div className="actions">
          {!valid && (
            <CommitButton
              className="button button-main"
              onClick={() => {
                setTried(false)
                dispatch({ type: 'explain/retry' })
              }}
            >
              Try another reason
            </CommitButton>
          )}
          <CommitButton className={valid ? 'button button-main' : 'button'} onClick={next}>
            Try fresh fractions
          </CommitButton>
        </div>
      </div>
    )
  }

  return (
    <form
      className="screen screen-narrow"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        setTried(true)
        dispatch({ type: 'explain/commit' })
      }}
    >
      <h1 ref={heading} tabIndex={-1}>
        Why did the answer change?
      </h1>
      <p className="lead">
        <MathText>3/5 was greater than 2/4, but 3/7 is not.</MathText> Which argument proves that <MathText>2/4 is greater than 3/7?</MathText>
      </p>
      <RadioSet<ExplainId>
        legend={<span className="sr-only">Choose a reason</span>}
        variant="list"
        value={explain.pick}
        onChange={(option) => dispatch({ type: 'explain/pick', option })}
        error={tried && !explain.pick ? 'Choose a reason first.' : null}
        options={EXPLAIN_OPTIONS.map(({ id, text }) => ({ value: id, label: <MathText>{text}</MathText> }))}
      />
      <CommitButton type="submit" className="button button-main">
        Check my reason
      </CommitButton>
    </form>
  )
}
