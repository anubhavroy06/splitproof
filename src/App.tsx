import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from 'react'
import { canEnter, createRun, currentPhase, reduce, type Phase } from './domain/lesson'
import { Demo } from './ui/Demo'
import { Lab } from './ui/Lab'
import { Explain } from './ui/Explain'
import { Transfer } from './ui/Transfer'
import { Report } from './ui/Report'
import { Guide } from './ui/Guide'
import { Rules } from './ui/Rules'
import { Mystery } from './ui/Mystery'
import { chooseSecret, createMystery, reduceMystery } from './domain/mystery'
import { randomUnit } from './ui/random'
import { CommitButton } from './ui/controls'

type Route = Phase | 'rules' | 'mystery' | 'guide' | 'unknown'

const STEPS: readonly { phase: Phase; label: string }[] = [
  { phase: 'demo', label: 'Puzzle' },
  { phase: 'lab', label: 'Test' },
  { phase: 'explain', label: 'Explain' },
  { phase: 'transfer', label: 'New pairs' },
  { phase: 'report', label: 'Evidence' },
]

const TITLES: Readonly<Record<Route, string>> = {
  demo: 'Which is greater?',
  lab: 'Test the rules',
  explain: 'Explain',
  transfer: 'On your own',
  report: 'My evidence',
  remix: 'Mirror challenge',
  'lab-c': 'Test Sam’s rule',
  'lab-d': 'Test Ravi’s rule',
  rules: 'Three rules to break',
  mystery: 'Mystery Player',
  guide: 'Guide',
  unknown: 'Page not found',
}

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '')
  if (name === '') return 'demo'
  return Object.hasOwn(TITLES, name) ? (name as Route) : 'unknown'
}

function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

const readHash = () => window.location.hash

function Mark() {
  return (
    <svg viewBox="0 0 36 36" className="mark" aria-hidden="true" focusable="false">
      <circle cx="13" cy="8" r="6" className="mark-top" />
      <path d="M2 20.5h18l3-5H2zM34 15.5H25l-3 5h12z" className="mark-bar" />
      <rect x="17" y="24" width="11" height="11" className="mark-bottom" />
    </svg>
  )
}

export function App() {
  const [run, dispatch] = useReducer(reduce, undefined, createRun)
  const route = parseRoute(useSyncExternalStore(subscribe, readHash))
  const [mystery, play] = useReducer(reduceMystery, undefined, () => createMystery(chooseSecret(randomUnit)))
  const main = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const lastFocus = useRef<{ route: Route; run: number } | null>(null)
  const [generation, renew] = useReducer((count: number) => count + 1, 0)

  const go = useCallback((next: string) => {
    window.location.hash = next
  }, [])

  useEffect(() => {
    document.title = `${TITLES[route]} | SplitProof`
    const previous = lastFocus.current
    lastFocus.current = { route, run: generation }
    if (!previous || (previous.route === route && previous.run === generation)) return
    window.scrollTo(0, 0)
    main.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [route, generation])

  const inLesson = route !== 'guide' && route !== 'unknown' && route !== 'rules' && route !== 'mystery'
  const inLearn = inLesson || route === 'rules'
  const locked = inLesson && !canEnter(run, route)
  const started = run.events.length > 0
  const active = currentPhase(run)
  const askReset = () => dialog.current?.showModal()
  const props = { run, dispatch, go, onReset: askReset }

  const reset = () => {
    dispatch({ type: 'reset' })
    dialog.current?.close()
    renew()
    go('demo')
  }

  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          main.current?.focus()
        }}
      >
        Skip to the activity
      </a>
      <header className="site-header">
        <a href="#demo" className="brand">
          <Mark />
          <span>SplitProof</span>
        </a>
        <nav className="places" aria-label="Main">
          <a href={`#${active}`} aria-current={inLearn ? 'true' : undefined}>
            Learn
          </a>
          <a href="#mystery" aria-current={route === 'mystery' ? 'page' : undefined}>
            Mystery Player
          </a>
        </nav>
        <div className="header-links">
          <a href="#guide" aria-current={route === 'guide' ? 'page' : undefined}>
            Guide
          </a>
          {started && (
            <CommitButton className="link-button" onClick={askReset}>
              Start over
            </CommitButton>
          )}
        </div>
      </header>

      {inLearn && <nav className="steps" aria-label="Steps">
        <ol>
          {STEPS.map(({ phase, label }) => {
            const available = canEnter(run, phase) && (phase !== 'report' || started)
            return (
              <li key={phase} className={route === phase ? 'is-here' : undefined}>
                {available ? (
                  <a href={`#${phase}`} aria-current={route === phase ? 'step' : undefined}>
                    {label}
                  </a>
                ) : (
                  <span>
                    {label}
                    <span className="sr-only"> (not open yet)</span>
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </nav>}

      <main id="main" ref={main} tabIndex={-1} key={generation}>
        {route === 'unknown' ? (
          <div className="screen screen-narrow">
            <h1 tabIndex={-1}>That link does not match a page</h1>
            <p className="lead">{started ? 'Your answers are still here.' : 'The puzzle takes about three minutes.'}</p>
            <CommitButton className="button button-main" onClick={() => go(active)}>
              {started ? 'Resume my run' : 'Start the puzzle'}
            </CommitButton>
          </div>
        ) : locked ? (
          <div className="screen screen-narrow">
            <h1 tabIndex={-1}>This step is not open yet</h1>
            <p className="lead">
              {started
                ? 'Finish the step you are on, and this one will open.'
                : 'Each step builds on the one before, so start with the first puzzle.'}
            </p>
            <CommitButton className="button button-main" onClick={() => go(active)}>
              {started ? 'Resume my run' : 'Start the puzzle'}
            </CommitButton>
          </div>
        ) : route === 'demo' ? (
          <Demo {...props} />
        ) : route === 'lab' ? (
          <Lab key="A" lab="A" {...props} />
        ) : route === 'explain' ? (
          <Explain {...props} />
        ) : route === 'transfer' ? (
          <Transfer {...props} />
        ) : route === 'report' ? (
          <Report {...props} />
        ) : route === 'remix' ? (
          <Lab key="B" lab="B" {...props} />
        ) : route === 'lab-c' ? (
          <Lab key="C" lab="C" {...props} />
        ) : route === 'lab-d' ? (
          <Lab key="D" lab="D" {...props} />
        ) : route === 'rules' ? (
          <Rules {...props} />
        ) : route === 'mystery' ? (
          <Mystery state={mystery} dispatch={play} />
        ) : (
          <Guide {...props} />
        )}
      </main>

      <dialog ref={dialog} className="dialog" aria-labelledby="reset-title">
        <h2 id="reset-title">Start over?</h2>
        <p>This clears every answer, hint, and result. You can’t undo it.</p>
        <div className="actions">
          <button type="button" className="button" onClick={() => dialog.current?.close()}>
            Keep my answers
          </button>
          <button type="button" className="button button-main" onClick={reset}>
            Clear everything
          </button>
        </div>
      </dialog>
    </>
  )
}
