import { useRef, useState } from 'react'
import type { Comparison } from '../domain/fractions'
import type { Confidence } from '../domain/lesson'
import type { ReasonId } from '../domain/scoring'
import { classReasons, presetFor } from '../content/class'
import { sideSymbol, symbol } from '../content/words'
import type { LearnerState } from '../shared/api'
import { CommitButton, ComparisonChoice, ConfidenceChoice, RadioSet, useFocusOnChange } from '../ui/controls'
import { MathText } from '../ui/Fraction'
import { ApiFailure, sendResponse, type Session } from './api'
import { useClass } from './useClass'

type Answer = NonNullable<LearnerState['mine']>

function Vote({ state, onSend }: { state: LearnerState; onSend: (answer: Answer) => Promise<string | null> }) {
  const { pair, mine } = state
  const [pick, setPick] = useState<Comparison | null>(mine?.pick ?? null)
  const [confidence, setConfidence] = useState<Confidence | null>(mine?.confidence ?? null)
  const [reason, setReason] = useState<ReasonId | null>(mine?.reason ?? null)
  const [step, setStep] = useState<'choice' | 'reason'>('choice')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useFocusOnChange(heading, step)

  return (
    <form
      className="screen screen-narrow"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        setTried(true)
        if (!pick || !confidence || busy) return
        if (step === 'choice') {
          setTried(false)
          setStep('reason')
          return
        }
        if (!reason) return
        setBusy(true)
        setProblem(null)
        void onSend({ pick, confidence, reason }).then((message) => {
          setProblem(message)
          setBusy(false)
        })
      }}
    >
      <h1 ref={heading} tabIndex={-1}>
        {step === 'choice' ? 'Which is greater?' : 'How did you decide?'}
      </h1>
      {step === 'choice' ? (
        <>
          <ComparisonChoice
            legend={<span className="sr-only">Choose the greater fraction, or equal</span>}
            pair={pair}
            value={pick}
            onChange={setPick}
            error={tried && !pick ? 'Choose a fraction or Equal first.' : null}
          />
          <ConfidenceChoice
            value={confidence}
            onChange={setConfidence}
            error={tried && !confidence ? 'Choose how sure you are. A guess is fine.' : null}
          />
          <CommitButton type="submit" className="button button-main">
            Next: my reason
          </CommitButton>
        </>
      ) : (
        <>
          <RadioSet<ReasonId>
            legend={presetFor(pair) ? 'Which argument proves the comparison?' : 'Which is closest to what you did?'}
            variant="list"
            value={reason}
            onChange={setReason}
            error={tried && !reason ? 'Choose a reason first.' : null}
            options={classReasons(pair).map(({ id, text }) => ({ value: id, label: <MathText>{text}</MathText> }))}
          />
          {problem && (
            <p className="error" role="alert">
              {problem} Your answer is still here.
            </p>
          )}
          <div className="actions">
            <CommitButton type="submit" className="button button-main" disabled={busy}>
              {busy ? 'Sending…' : 'Send my answer'}
            </CommitButton>
            <CommitButton onClick={() => setStep('choice')}>Back</CommitButton>
          </div>
        </>
      )}
    </form>
  )
}

export function Learner({ session, onLeave }: { session: Session; onLeave: (message: string) => void }) {
  const [editing, setEditing] = useState(false)
  // Someone who is still answering has nothing to watch for, so only waiting learners check for news.
  const [idle, setIdle] = useState(true)
  const { state, trouble, gone, update, setGone } = useClass<LearnerState>(session, idle)
  const heading = useRef<HTMLHeadingElement>(null)
  const answering = state !== null && state.status === 'open' && (editing || state.mine === null)
  if (state && idle === answering) setIdle(!answering)
  useFocusOnChange(heading, state && !answering ? `${state.round}${state.status}` : null)

  if (gone) {
    return (
      <div className="screen screen-narrow">
        <h1 tabIndex={-1}>This class is not open</h1>
        <p className="lead">Your teacher may have ended it. Classes also close 24 hours after they start.</p>
        <CommitButton className="button button-main" onClick={() => onLeave('')}>
          Back to Class
        </CommitButton>
      </div>
    )
  }
  if (!state) {
    return (
      <div className="screen screen-narrow">
        <h1 tabIndex={-1}>Joining class {session.code}</h1>
        <p role="status">{trouble ? `${trouble} Trying again.` : 'One moment…'}</p>
      </div>
    )
  }

  if (answering) {
    return (
      <Vote
        key={state.round}
        state={state}
        onSend={async (mine) => {
          try {
            await sendResponse(session, { round: state.round, ...mine })
            setEditing(false)
            update({ ...state, mine })
            return null
          } catch (error) {
            const failure = error instanceof ApiFailure ? error : new ApiFailure('offline', 'Something went wrong.')
            if (failure.code === 'no_class' || failure.code === 'not_allowed') setGone(failure.message)
            if (failure.code === 'moved_on') {
              // Reading again shows the results screen or the next vote.
              setEditing(false)
              setIdle(true)
              update({ ...state, status: 'shown' })
              return null
            }
            return failure.message
          }
        }}
      />
    )
  }

  const { pair, mine, status } = state
  return (
    <div className="screen screen-narrow">
      <h1 ref={heading} tabIndex={-1}>
        {status === 'open' ? 'Answer sent' : 'Look at the class board'}
      </h1>
      <p className="lead">
        {status === 'open'
          ? 'Wait here while the others answer. You can change your answer until your teacher shows the results.'
          : 'Your teacher is showing the results. This page will change when the next vote starts.'}
      </p>
      {mine && (
        <div className="notice">
          <p>
            <MathText>{`${symbol(pair[0])} and ${symbol(pair[1])}: you chose ${sideSymbol(mine.pick, pair)}.`}</MathText>
          </p>
          <p>
            <MathText>{classReasons(pair).find(({ id }) => id === mine.reason)?.text ?? ''}</MathText>
          </p>
        </div>
      )}
      {status === 'open' && (
        <CommitButton className="button button-main" onClick={() => setEditing(true)}>
          Change my answer
        </CommitButton>
      )}
      {trouble && (
        <p className="small" role="status">
          {trouble} Trying again.
        </p>
      )}
      <p className="small">Your answer has no name on it. Your teacher sees totals for the class, not individual answers.</p>
      <CommitButton className="link-button" onClick={() => onLeave('')}>
        Leave this class
      </CommitButton>
    </div>
  )
}
