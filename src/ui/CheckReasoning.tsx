import { useEffect, useId, useRef, useState } from 'react'
import { ApiFailure, call } from '../class/api'
import { FEEDBACK, LOCAL, PRIVATE, claimMessage } from '../content/feedback'
import { REASON_LIMIT, parseReasonReply, type Pair, type ReasonTask } from '../shared/api'
import { MODEL_FEEDBACK_APPROVED } from '../shared/release'
import { routeWords } from '../shared/route'
import { CommitButton } from './controls'
import { MathText } from './Fraction'

interface Result {
  readonly claim: string | null
  readonly text: string
  /** The exact words this result belongs to, when a model could still say more about them. */
  readonly ask: string | null
  /** A model chose this, so the learner can wave it away. */
  readonly guess?: boolean
}

const RESTING = 'Reasoning feedback is resting right now. Try reading your reason to someone and ask what they would change.'
const SLOW = 'That is a lot of checks. Take a short break, then try again.'

/** The part that needs no connection. It always runs first, whatever else is available. */
function checkHere(words: string, pair: Pair): Result | { readonly error: string } {
  const route = routeWords(words, pair)
  if (route.kind === 'block') {
    if (route.code === 'private') return { error: PRIVATE[route.found] }
    return { error: route.code === 'empty' ? 'Write a few words first.' : 'That is too long to check. Try a shorter reason.' }
  }
  if (route.kind === 'local') return { claim: route.claim.text, text: claimMessage(route.claim), ask: null }
  if (route.kind === 'clarify') return { claim: null, text: FEEDBACK[route.code], ask: null }
  const { claims, unread } = route.report
  return { claim: null, text: claims.length > 0 ? LOCAL.fine : unread.includes('unclear') ? LOCAL.unread : LOCAL.none, ask: words.trim() }
}

/** Optional, and only after all three first answers are locked, so it cannot change them. */
export function CheckReasoning({
  pair,
  task,
  start,
  model = MODEL_FEEDBACK_APPROVED,
}: {
  pair: Pair
  task: ReasonTask
  start: string
  model?: boolean
}) {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const pending = useRef<AbortController | null>(null)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(start)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    if (open) field.current?.focus()
  }, [open])
  useEffect(() => () => pending.current?.abort(), [])

  if (!open) return <CommitButton onClick={() => setOpen(true)}>Check my explanation</CommitButton>

  /** Any change to the words cancels a check in progress, so a late reply can never sit under different words. */
  const clear = () => {
    pending.current?.abort()
    pending.current = null
    setBusy(false)
    setResult(null)
    setError(null)
  }

  const check = () => {
    clear()
    const found = checkHere(text, pair)
    if (!('error' in found)) return setResult(found)
    setError(found.error)
    field.current?.focus()
  }

  const askModel = async (words: string) => {
    clear()
    const mine = new AbortController()
    pending.current = mine
    setBusy(true)
    let answer = RESTING
    try {
      const reply = parseReasonReply(
        await call('reason', { method: 'POST', body: { version: 2, task, text: words }, timeout: 6000, signal: mine.signal }),
      )
      if (reply && reply.feedback !== 'claim') answer = FEEDBACK[reply.feedback]
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.code === 'slow_down') answer = SLOW
    }
    if (pending.current !== mine) return
    pending.current = null
    setBusy(false)
    setResult({ claim: null, text: answer, ask: null, guess: answer !== RESTING && answer !== SLOW })
  }

  return (
    <section className="check-reasoning" aria-label="Check my explanation">
      <label htmlFor={id} className="words-label">
        My explanation
      </label>
      <textarea
        id={id}
        ref={field}
        rows={3}
        maxLength={REASON_LIMIT}
        value={text}
        aria-describedby={`${id}-note${error ? ` ${id}-error` : ''}`}
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          setText(event.target.value)
          clear()
        }}
      />
      <p id={`${id}-note`} className="small">
        This checks number steps, such as 5/8 = 35/56, on this device. {model ? 'This step sends nothing' : 'Nothing is sent'}, and it is not scored.
      </p>
      {error && (
        <p id={`${id}-error`} className="error" role="alert">
          {error}
        </p>
      )}
      <CommitButton onClick={check}>Check my number steps</CommitButton>
      <div role="status">
        {busy && <p className="notice">Checking…</p>}
        {result && (
          <div className="notice">
            {result.claim && (
              <p>
                <strong>
                  Look at this: <MathText>{result.claim}</MathText>
                </strong>
              </p>
            )}
            <p>
              <MathText>{result.text}</MathText>
            </p>
            {result.guess && (
              <CommitButton className="link-button" onClick={clear}>
                That’s not what I meant
              </CommitButton>
            )}
          </div>
        )}
      </div>
      {model && result?.ask && (
        <>
          <p className="small">You can also ask an AI about the rest. Your words go to an AI on Cloudflare, which picks one of a few set replies. It can be wrong. SplitProof doesn’t save your words.</p>
          <CommitButton onClick={() => void askModel(result.ask as string)}>Ask the AI</CommitButton>
        </>
      )}
    </section>
  )
}
