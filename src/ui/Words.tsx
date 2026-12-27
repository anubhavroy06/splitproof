import { useId, useRef, useState } from 'react'
import { WORDS_LIMIT, type Words } from '../domain/lesson'
import { CommitButton } from './controls'

/** Asks for the learner's own words before any listed reason appears. */
export function WordsStep({ onDone }: { onDone: (words: Words) => void }) {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [tried, setTried] = useState(false)
  const left = WORDS_LIMIT - text.length
  const error = tried && !text.trim() ? 'Write a few words first, or choose another button.' : null

  const save = () => {
    setTried(true)
    if (text.trim()) onDone({ how: 'written', text })
    else field.current?.focus()
  }

  return (
    <div className="words">
      <label htmlFor={id} className="words-label">
        How do you know? Write it, or say it aloud.
      </label>
      <textarea
        id={id}
        ref={field}
        rows={4}
        maxLength={WORDS_LIMIT}
        value={text}
        aria-describedby={`${id}-note${error ? ` ${id}-error` : ''}`}
        aria-invalid={error ? true : undefined}
        onChange={(event) => setText(event.target.value)}
      />
      <p id={`${id}-note`} className="small">
        {left} characters left. Your words stay on this page and are not scored.
      </p>
      {error && (
        <p id={`${id}-error`} className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <CommitButton className="button button-main" onClick={save}>
          Save my words
        </CommitButton>
        <CommitButton onClick={() => onDone({ how: 'aloud' })}>I said it aloud</CommitButton>
        <CommitButton className="link-button" onClick={() => onDone({ how: 'skipped' })}>
          Skip
        </CommitButton>
      </div>
    </div>
  )
}

export function InMyWords({ words }: { words: Words | null }) {
  if (!words || words.how === 'skipped') return null
  return (
    <div className="my-words">
      <p>
        <strong>In my words</strong>
      </p>
      {words.how === 'written' ? (
        <blockquote className="chosen">{words.text}</blockquote>
      ) : (
        <p>I said my reason aloud.</p>
      )}
    </div>
  )
}
