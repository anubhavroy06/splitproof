import { useEffect, useId, useRef, useState } from 'react'
import { ApiFailure, call } from '../class/api'
import { FEEDBACK, LOCAL, PRIVATE } from '../content/feedback'
import type { Health, Pair, ReasonReply } from '../shared/api'
import { REASON_LIMIT } from '../shared/api'
import { checkArithmetic } from '../shared/arithmetic'
import { findPrivate } from '../shared/private'
import { CommitButton } from './controls'
import { MathText } from './Fraction'

type Result = { readonly step: string | null; readonly text: string }

const RESTING = 'Reasoning feedback is resting right now. Try reading your reason to someone and ask what they would change.'

/** Optional, and only after all three first answers are locked, so it cannot change them. */
export function CheckReasoning({ pair, start }: { pair: Pair; start: string }) {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(start)
  const [model, setModel] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    if (!open) return
    field.current?.focus()
    const stop = new AbortController()
    call<Health>('health', { method: 'GET', timeout: 4000, signal: stop.signal }).then(
      ({ ai }) => setModel(ai === true),
      () => !stop.signal.aborted && setModel(false),
    )
    return () => stop.abort()
  }, [open])

  if (!open) return <CommitButton onClick={() => setOpen(true)}>Check my explanation</CommitButton>

  const check = async () => {
    setResult(null)
    setError(null)
    const words = text.trim()
    const found = findPrivate(words)
    if (!words || (model && found)) {
      setError(found ? PRIVATE[found] : 'Write a few words first.')
      field.current?.focus()
      return
    }
    const { checked, wrong } = checkArithmetic(words, pair)
    if (wrong) return setResult({ step: wrong, text: FEEDBACK.step })
    if (!model) return setResult({ step: null, text: checked ? LOCAL.fine : LOCAL.none })
    setBusy(true)
    try {
      const { feedback, step } = await call<ReasonReply>('reason', { method: 'POST', body: { pair, text: words }, timeout: 5000 })
      setResult({ step, text: Object.hasOwn(FEEDBACK, feedback) ? FEEDBACK[feedback] : RESTING })
    } catch (failure) {
      setResult({ step: null, text: failure instanceof ApiFailure && failure.code === 'slow_down' ? 'That is a lot of checks. Take a short break, then try again.' : RESTING })
    } finally {
      setBusy(false)
    }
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
          setResult(null)
          setError(null)
        }}
      />
      <p id={`${id}-note`} className="small">
        {model
          ? 'This sends your words to Cloudflare to choose feedback. SplitProof doesn’t save them. Don’t include your name.'
          : 'This checks number steps, such as 5/8 = 35/56, on this device. Nothing is sent, and it is not scored.'}
      </p>
      {error && (
        <p id={`${id}-error`} className="error" role="alert">
          {error}
        </p>
      )}
      <CommitButton disabled={busy || model === null} onClick={() => void check()}>
        {busy ? 'Checking…' : model ? 'Check my reasoning' : 'Check my number steps'}
      </CommitButton>
      <div role="status">
        {result && (
          <div className="notice">
            {result.step && (
              <p>
                <strong>
                  Check this step: <MathText>{result.step}</MathText>
                </strong>
              </p>
            )}
            <p>
              <MathText>{result.text}</MathText>
            </p>
            <CommitButton
              className="link-button"
              onClick={() => {
                setResult(null)
                field.current?.focus()
              }}
            >
              That’s not what I meant
            </CommitButton>
          </div>
        )}
      </div>
    </section>
  )
}
