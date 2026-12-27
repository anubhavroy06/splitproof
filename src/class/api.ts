import type {
  ApiError, ClassState, CreateBody, Created, LearnerState, ResponseBody, RoundBody, TeacherState,
} from '../shared/api'

export class ApiFailure extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly retryAfter = 0,
  ) {
    super(message)
  }
}

const OFFLINE = 'SplitProof can’t reach the class right now.'
const TIMEOUT = 8000

interface Call {
  readonly method: 'GET' | 'POST' | 'DELETE'
  readonly key?: string
  readonly body?: unknown
  readonly timeout?: number
  readonly signal?: AbortSignal
}

export async function call<T>(path: string, { method, key, body, timeout = TIMEOUT, signal }: Call): Promise<T> {
  const limit = AbortSignal.timeout(timeout)
  let response: Response
  let data: unknown
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(key ? { 'X-Class-Key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    })
    data = await response.json()
  } catch {
    throw new ApiFailure('offline', OFFLINE)
  }
  if (response.ok) return data as T
  const error = (data as Partial<ApiError> | null)?.error
  throw new ApiFailure(error?.code ?? 'offline', error?.message ?? OFFLINE, Number(response.headers.get('Retry-After')) || 0)
}

export interface Session {
  readonly role: 'teacher' | 'learner'
  readonly code: string
  readonly key: string
}

const at = (session: Session, action: string) => `class/${session.code}${action}`

export const createClass = async (body: CreateBody): Promise<Session> => ({
  role: 'teacher',
  ...(await call<Created>('class', { method: 'POST', body })),
})
export const joinClass = async (code: string): Promise<Session> => ({
  role: 'learner',
  ...(await call<Created>(`class/${code}/join`, { method: 'POST', body: {} })),
})
export const readClass = <T extends ClassState = TeacherState | LearnerState>(session: Session, signal?: AbortSignal) =>
  call<T>(at(session, '/state'), { method: 'GET', key: session.key, signal })
export const sendResponse = (session: Session, body: ResponseBody) =>
  call<{ saved: true }>(at(session, '/response'), { method: 'POST', key: session.key, body })
export const changeRound = (session: Session, body: RoundBody) =>
  call<TeacherState>(at(session, '/round'), { method: 'POST', key: session.key, body })
export const endClass = (session: Session) => call<{ ended: true }>(at(session, ''), { method: 'DELETE', key: session.key })

const STORE = 'splitproof-class'

/** Kept for this tab only, so a refresh does not lose the class. */
export function loadSession(): Session | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORE) ?? 'null') as Partial<Session> | null
    const valid = value && (value.role === 'teacher' || value.role === 'learner') && value.code && value.key
    return valid ? (value as Session) : null
  } catch {
    return null
  }
}

export function saveSession(session: Session | null): void {
  try {
    if (session) sessionStorage.setItem(STORE, JSON.stringify(session))
    else sessionStorage.removeItem(STORE)
  } catch {
    // Storage can be switched off. The class still works until the page reloads.
  }
}
