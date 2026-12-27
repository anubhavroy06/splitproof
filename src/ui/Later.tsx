import { useEffect, useRef, useState, type ComponentType } from 'react'
import { CommitButton } from './controls'

/** Loads an optional screen when it is opened. A failed download can be retried and never affects the lesson. */
export function Later<P extends object>({ load, props, title }: { load: () => Promise<ComponentType<P>>; props: P; title: string }) {
  const [Screen, setScreen] = useState<ComponentType<P> | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const moveFocus = useRef(false)
  useEffect(() => {
    let current = true
    load().then(
      (component) => {
        if (!current) return
        moveFocus.current = document.activeElement === heading.current
        setScreen(() => component)
      },
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [load, attempt])
  useEffect(() => {
    if (Screen && moveFocus.current) document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
  }, [Screen])
  if (Screen) return <Screen {...props} />
  return (
    <div className="screen screen-narrow">
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      {failed ? (
        <>
          <p className="lead" role="alert">
            This part needs a connection, and it could not load. Your lesson still works.
          </p>
          <CommitButton
            className="button button-main"
            onClick={() => {
              setFailed(false)
              setAttempt((count) => count + 1)
            }}
          >
            Try again
          </CommitButton>
        </>
      ) : (
        <p role="status">Opening…</p>
      )}
    </div>
  )
}
