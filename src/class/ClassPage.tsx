import { useEffect, useRef, useState } from 'react'
import { CODE_LENGTH, parseCode, type Pair } from '../shared/api'
import { SAMPLE_PAIR, SAMPLE_ROUNDS } from '../content/sample'
import { symbol } from '../content/words'
import { CommitButton, useFocusOnChange } from '../ui/controls'
import { MathText } from '../ui/Fraction'
import { ApiFailure, createClass, joinClass, loadSession, saveSession, type Session } from './api'
import { Board } from './Board'
import { Learner } from './Learner'
import { FIRST_PAIR, PairChoice } from './PairChoice'
import { Teacher } from './Teacher'

export function SampleBoard({ go }: { go: (route: string) => void }) {
  const [rounds, setRounds] = useState(1)
  const heading = useRef<HTMLHeadingElement>(null)
  useFocusOnChange(heading, rounds)
  return (
    <div className="screen class-screen">
      <p className="sample-flag">Sample data, not real students</p>
      <h1 ref={heading} tabIndex={-1}>
        What the class chose
      </h1>
      <p className="class-pair">
        <MathText>{`Which is greater, ${symbol(SAMPLE_PAIR[0])} or ${symbol(SAMPLE_PAIR[1])}?`}</MathText>
      </p>
      <div className="actions no-print">
        {rounds === 1 ? (
          <CommitButton className="button button-main" onClick={() => setRounds(2)}>
            Vote again
          </CommitButton>
        ) : (
          <CommitButton className="button button-main" onClick={() => go('class')}>
            Start a class of your own
          </CommitButton>
        )}
        <CommitButton onClick={() => window.print()}>Print this board</CommitButton>
      </div>
      <Board pair={SAMPLE_PAIR} results={SAMPLE_ROUNDS.slice(0, rounds)} />
      <p className="small">
        These 24 answers are invented to show how the board works. They are not evidence that a discussion changes anyone’s mind.
      </p>
      <a href="#class">Back to Class</a>
    </div>
  )
}

function Join({ first, onJoin, notice }: { first: string; onJoin: (session: Session) => void; notice: string }) {
  const [text, setText] = useState(first)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  return (
    <form
      noValidate
      className="join"
      onSubmit={(event) => {
        event.preventDefault()
        if (busy) return
        const code = parseCode(text)
        if (!code) {
          setProblem(`A class code has ${CODE_LENGTH} letters and numbers. Check it and try again.`)
          field.current?.focus()
          return
        }
        setBusy(true)
        setProblem(null)
        joinClass(code)
          .then(onJoin)
          .catch((error: unknown) => {
            setProblem(error instanceof ApiFailure ? error.message : 'Something went wrong. Please try again.')
            setBusy(false)
            field.current?.focus()
          })
      }}
    >
      <label htmlFor="class-code">Class code</label>
      <div className="join-row">
        <input
          id="class-code"
          ref={field}
          value={text}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? 'code-problem' : undefined}
          onChange={(event) => setText(event.target.value)}
        />
        <CommitButton type="submit" className={first ? 'button button-main' : 'button'} disabled={busy}>
          {busy ? 'Joining…' : 'Join'}
        </CommitButton>
      </div>
      {problem && (
        <p id="code-problem" className="error" role="alert">
          {problem}
        </p>
      )}
      <p role="status" className="small">
        {notice}
      </p>
    </form>
  )
}

export function ClassPage({ route, code, go }: { route: 'class' | 'join' | 'sample'; code: string; go: (route: string) => void }) {
  const [session, setSession] = useState(loadSession)
  const [notice, setNotice] = useState('')
  const [pair, setPair] = useState<Pair>(FIRST_PAIR)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useFocusOnChange(heading, session)
  useEffect(() => saveSession(session), [session])

  if (route === 'sample') return <SampleBoard go={go} />

  const leave = (message: string) => {
    setSession(null)
    setNotice(message)
    setBusy(false)
    go('class')
  }
  const enter = (next: Session) => {
    setSession(next)
    setNotice('')
    go('class')
  }
  // A link to a different class wins over the class this tab was in, but only after the learner presses Join.
  if (session && (route === 'class' || code === session.code)) {
    return session.role === 'teacher' ? (
      <Teacher key={session.code} session={session} onLeave={leave} />
    ) : (
      <Learner key={session.code} session={session} onLeave={leave} />
    )
  }

  if (route === 'join') {
    return (
      <div className="screen screen-narrow">
        <h1 ref={heading} tabIndex={-1}>
          Join your class
        </h1>
        <p className="lead">You don’t need a name or an account.</p>
        <Join key={code} first={code} onJoin={enter} notice={notice} />
        <p className="small">
          SplitProof keeps your choice, how sure you are, and your reason. It is deleted when your teacher ends the class.{' '}
          <a href="#guide">Privacy</a>
        </p>
      </div>
    )
  }

  return (
    <div className="screen">
      <h1 ref={heading} tabIndex={-1}>
        Class
      </h1>
      <p className="lead">Run one quick vote. See how many learners have the right answer for a reason that will hold up, and how many do not.</p>
      <div className="split">
        <form
          className="start-class"
          onSubmit={(event) => {
            event.preventDefault()
            if (busy) return
            setBusy(true)
            setProblem(null)
            createClass({ pair })
              .then(enter)
              .catch((error: unknown) => {
                setProblem(error instanceof ApiFailure ? error.message : 'Something went wrong. Please try again.')
                setBusy(false)
              })
          }}
        >
          <h2>For teachers</h2>
          <PairChoice pair={pair} onChange={setPair} />
          {problem && (
            <p className="error" role="alert">
              {problem} The sample class works without a connection.
            </p>
          )}
          <div className="actions">
            <CommitButton type="submit" className="button button-main" disabled={busy}>
              {busy ? 'Starting…' : 'Start a class'}
            </CommitButton>
            <CommitButton onClick={() => go('sample')}>See a sample class</CommitButton>
          </div>
          <p className="small">
            No accounts and no learner names. Your school should review SplitProof before you use this with children. Votes are deleted when
            you end the class, and a class closes after 24 hours. <a href="#guide">Privacy</a>
          </p>
        </form>
        <section aria-labelledby="join-title" className="start-class">
          <h2 id="join-title">For learners</h2>
          <p>Enter the code your teacher shows you.</p>
          <Join first="" onJoin={enter} notice={notice} />
        </section>
      </div>
    </div>
  )
}
