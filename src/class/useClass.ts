import { useCallback, useEffect, useRef, useState } from 'react'
import { randomUnit } from '../ui/random'
import { POLL_SECONDS, revisionOf, type ClassState } from '../shared/api'
import { ApiFailure, readClass, type Session } from './api'

const SLOWEST = 60
/** After this long with no change, a class is probably over and only its tabs are left open. */
const QUIET = 20 * 60_000

export const pollSeconds = (state: ClassState | null, quiet = false): number => {
  if (quiet) return SLOWEST
  if (state?.role === 'learner') return POLL_SECONDS.learner
  return state?.status === 'shown' ? POLL_SECONDS.showing : POLL_SECONDS.counting
}

/** `spread` runs from 0 to 1. It adds up to a quarter, so a class that joins together does not keep asking together. */
export const nextDelay = (base: number, failures: number, retryAfter: number, spread: number): number =>
  Math.max(retryAfter, Math.min(SLOWEST, base * 2 ** failures)) * (1 + spread / 4)

const sameNews = (a: ClassState | null, b: ClassState) => JSON.stringify(a) === JSON.stringify(b)

/** Reads the class every few seconds, one request at a time. It stops while the tab is hidden and slows down after errors. */
export function useClass<T extends ClassState>(session: Session, watching: boolean) {
  const [state, setState] = useState<T | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  const [gone, setGone] = useState<string | null>(null)
  const version = useRef(0)
  const latest = useRef<T | null>(null)

  /** A change made here is newer than any read that is still on its way. */
  const update = useCallback((next: T) => {
    version.current++
    latest.current = next
    setState(next)
    setTrouble(null)
  }, [])

  const needed = watching || state === null
  useEffect(() => {
    if (!needed || gone) return
    const stop = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let failures = 0
    let busy = false
    let changed = Date.now()
    const read = async () => {
      clearTimeout(timer)
      if (busy || document.hidden || stop.signal.aborted) return
      busy = true
      let retryAfter = 0
      const started = version.current
      try {
        const next = await readClass<T>(session, stop.signal)
        failures = 0
        const known = latest.current
        if (!stop.signal.aborted && version.current === started && (!known || revisionOf(next) >= revisionOf(known))) {
          if (!sameNews(known, next)) changed = Date.now()
          latest.current = next
          setState(next)
          setTrouble(null)
        }
      } catch (error) {
        if (stop.signal.aborted) return
        const failure = error instanceof ApiFailure ? error : new ApiFailure('offline', '')
        if (failure.code === 'no_class' || failure.code === 'not_allowed') {
          setGone(failure.message)
          return
        }
        failures++
        retryAfter = failure.retryAfter
        setTrouble(failure.message)
      } finally {
        busy = false
      }
      timer = setTimeout(() => void read(), nextDelay(pollSeconds(latest.current, Date.now() - changed > QUIET), failures, retryAfter, randomUnit()) * 1000)
    }
    const wake = () => void read()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    void read()
    return () => {
      stop.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [session, needed, gone])

  return { state, trouble, gone, update, setGone }
}
