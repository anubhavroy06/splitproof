import { useCallback, useEffect, useRef, useState } from 'react'
import { POLL_SECONDS, type ClassState } from '../shared/api'
import { ApiFailure, readClass, type Session } from './api'

const SLOWEST = 60

export const nextDelay = (failures: number, retryAfter: number): number =>
  Math.max(retryAfter, Math.min(SLOWEST, POLL_SECONDS * 2 ** failures))

/** Reads the class every few seconds. It stops while the tab is hidden and slows down after errors. */
export function useClass<T extends ClassState>(session: Session, watching: boolean) {
  const [state, setState] = useState<T | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  const [gone, setGone] = useState<string | null>(null)
  const version = useRef(0)

  /** A change made here is newer than any read that is still on its way. */
  const update = useCallback((next: T) => {
    version.current++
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
    const read = async () => {
      clearTimeout(timer)
      if (busy || document.hidden || stop.signal.aborted) return
      busy = true
      let retryAfter = 0
      const started = version.current
      try {
        const next = await readClass<T>(session, stop.signal)
        failures = 0
        if (!stop.signal.aborted && version.current === started) {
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
      timer = setTimeout(() => void read(), nextDelay(failures, retryAfter) * 1000)
    }
    const wake = () => void read()
    document.addEventListener('visibilitychange', wake)
    void read()
    return () => {
      stop.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [session, needed, gone])

  return { state, trouble, gone, update, setGone }
}
