import { useRef, useState } from 'react'
import { MIN_RESPONSES, type Pair, type RoundBody, type TeacherState } from '../shared/api'
import { symbol } from '../content/words'
import { CommitButton, useFocusOnChange } from '../ui/controls'
import { MathText } from '../ui/Fraction'
import { ApiFailure, changeRound, endClass, type Session } from './api'
import { Board } from './Board'
import { PairChoice } from './PairChoice'
import { QrCode } from './QrCode'
import { useClass } from './useClass'

const joinLink = (code: string) => `${window.location.origin}/#join=${code}`

function Invite({ code }: { code: string }) {
  const link = joinLink(code)
  const [copied, setCopied] = useState('')
  return (
    <div className="invite">
      <div>
        <p>Class code</p>
        <p className="code" aria-label={[...code].join(' ')}>
          {code}
        </p>
        <p className="join-link">{link}</p>
        <CommitButton
          onClick={() => {
            navigator.clipboard.writeText(link).then(
              () => setCopied('Link copied.'),
              () => setCopied('This browser blocked copying. Select the link above instead.'),
            )
          }}
        >
          Copy the join link
        </CommitButton>
        <p role="status" className="small">
          {copied}
        </p>
      </div>
      <QrCode link={link} />
    </div>
  )
}

export function Teacher({ session, onLeave }: { session: Session; onLeave: (message: string) => void }) {
  const { state, trouble, gone, update } = useClass<TeacherState>(session, true)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [next, setNext] = useState<Pair | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useFocusOnChange(heading, state && `${state.round}${state.status}`)

  if (gone) {
    return (
      <div className="screen screen-narrow">
        <h1 tabIndex={-1}>This class has ended</h1>
        <p className="lead">A class closes when you end it, or 24 hours after it starts.</p>
        <CommitButton className="button button-main" onClick={() => onLeave('')}>
          Back to Class
        </CommitButton>
      </div>
    )
  }
  if (!state) {
    return (
      <div className="screen screen-narrow">
        <h1 tabIndex={-1}>Class {session.code}</h1>
        <p role="status">{trouble ? `${trouble} Trying again.` : 'Opening your class…'}</p>
      </div>
    )
  }

  const act = async (work: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setProblem(null)
    try {
      await work()
    } catch (error) {
      setProblem(error instanceof ApiFailure ? error.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const change = (body: RoundBody) =>
    act(async () => {
      update(await changeRound(session, body))
      setNext(null)
    })

  const { pair, round, firstRound, status, joined, received, results } = state
  const open = status === 'open'
  const second = round > firstRound
  const waiting = MIN_RESPONSES - received
  return (
    <div className="screen class-screen">
      <h1 ref={heading} tabIndex={-1}>
        {open ? (second ? 'Second vote' : 'Class vote') : 'What the class chose'}
      </h1>
      <p className="class-pair">
        <MathText>{`Which is greater, ${symbol(pair[0])} or ${symbol(pair[1])}?`}</MathText>
      </p>
      {open && !second && <Invite code={session.code} />}
      {open ? (
        <section className="received" aria-labelledby="received-title">
          <h2 id="received-title" className="sr-only">
            Votes received
          </h2>
          <p role="status">
            <strong className="big-count">{received}</strong> of {joined} {joined === 1 ? 'learner' : 'learners'} answered
          </p>
          <p className="small">
            {waiting > 0
              ? `Results open after ${MIN_RESPONSES} answers, so nobody’s vote stands out. ${waiting} more to go.`
              : 'Choices stay hidden from everyone until you show them.'}
          </p>
          <CommitButton
            className="button button-main"
            disabled={busy || waiting > 0}
            onClick={() => change({ action: 'show', round })}
          >
            Show results
          </CommitButton>
        </section>
      ) : (
        <div className="actions no-print">
          {second ? (
            <CommitButton className="button button-main" disabled={busy} onClick={() => setNext(pair)}>
              Choose another pair
            </CommitButton>
          ) : (
            <CommitButton className="button button-main" disabled={busy} onClick={() => change({ action: 'again', round })}>
              Vote again
            </CommitButton>
          )}
        </div>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {trouble && <p className="notice">{trouble} The votes sent so far are saved, and SplitProof is trying again.</p>}
      {results.length > 0 && (
        <>
          {open && <p>The first vote is below. The second vote stays hidden until you show it.</p>}
          <Board pair={pair} results={results} />
        </>
      )}

      {next && (
        <form
          className="report-section no-print"
          aria-label="Another pair"
          onSubmit={(event) => {
            event.preventDefault()
            void change({ action: 'pair', round, pair: next })
          }}
        >
          <h2>Another pair</h2>
          <PairChoice pair={next} onChange={setNext} />
          <p className="small">This clears the votes for the current pair and starts a new first vote.</p>
          <div className="actions">
            <CommitButton type="submit" className="button button-main" disabled={busy}>
              Start this vote
            </CommitButton>
            <CommitButton onClick={() => setNext(null)}>Keep the current pair</CommitButton>
          </div>
        </form>
      )}
      <div className="actions no-print class-foot">
        {!next && (open || !second) && (
          <CommitButton className="link-button" onClick={() => setNext(pair)}>
            Choose another pair
          </CommitButton>
        )}
        {results.length > 0 && (
          <CommitButton className="link-button" onClick={() => window.print()}>
            Print this board
          </CommitButton>
        )}
        <CommitButton className="link-button" onClick={() => dialog.current?.showModal()}>
          End class
        </CommitButton>
        <span className="small">Class code {session.code}</span>
      </div>

      <dialog ref={dialog} className="dialog" aria-labelledby="end-title">
        <h2 id="end-title">End this class?</h2>
        <p>This deletes the class and every vote. Learners will see that the class has ended.</p>
        <div className="actions">
          <button type="button" className="button" onClick={() => dialog.current?.close()}>
            Keep the class open
          </button>
          <button
            type="button"
            className="button button-main"
            onClick={() => {
              dialog.current?.close()
              void act(async () => {
                await endClass(session)
                onLeave('The class has ended, and its votes are deleted.')
              })
            }}
          >
            End class and delete votes
          </button>
        </div>
      </dialog>
    </div>
  )
}
