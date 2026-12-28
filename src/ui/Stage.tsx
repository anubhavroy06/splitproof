import type { PlayerName } from '../content/rules'

const BODIES = {
  Mira: { shape: <circle cx="50" cy="50" r="44" />, className: 'face-mira' },
  Jo: { shape: <rect x="9" y="9" width="82" height="82" rx="10" />, className: 'face-jo' },
} as const

/** The same shapes as the small player marks, drawn as characters. */
function Face({ name }: { name: Extract<PlayerName, 'Mira' | 'Jo'> }) {
  const { shape, className } = BODIES[name]
  return (
    <svg viewBox="0 0 100 100" className={`face ${className}`} aria-hidden="true" focusable="false">
      {shape}
      <g className="face-eyes">
        <circle cx="35" cy="43" r="8" />
        <circle cx="65" cy="43" r="8" />
      </g>
      <g className="face-pupils">
        <circle cx="33" cy="44" r="4" />
        <circle cx="63" cy="44" r="4" />
      </g>
      <path d="M34 65q16 12 32 0" className="face-mouth" />
    </svg>
  )
}

/** The player whose rule is still a secret. */
export function HiddenFace() {
  return (
    <svg viewBox="0 0 100 100" className="face face-hidden" aria-hidden="true" focusable="false">
      <path d="M50 5c28 0 41 18 41 44v46l-14-9-13 9-14-9-14 9-13-9-14 9V49C9 23 22 5 50 5z" />
      <g className="face-eyes">
        <circle cx="35" cy="43" r="8" />
        <circle cx="65" cy="43" r="8" />
      </g>
      <g className="face-pupils">
        <circle cx="33" cy="44" r="4" />
        <circle cx="63" cy="44" r="4" />
      </g>
    </svg>
  )
}

/** Says why the first puzzle matters. It must not say who the players are or what they chose before the learner answers. */
export function Hook() {
  return (
    <aside className="hook" aria-labelledby="hook-title">
      <h2 id="hook-title">A right answer can hide a rule that breaks.</h2>
      <div className="faces">
        <Face name="Mira" />
        <Face name="Jo" />
      </div>
      <p>Lock in your answer to meet two players. Then find the fractions that give one of them away.</p>
    </aside>
  )
}

const MORE = [
  {
    href: '#mystery',
    title: 'Unmask a hidden rule',
    text: 'Someone is choosing fractions. Test them until you know how.',
    art: (
      <>
        <circle cx="26" cy="26" r="17" className="art-paper" />
        <path d="M39 39l14 14" className="art-line" />
        <path d="M21 22c0-7 11-7 11 0 0 5-6 4-6 10M26 36v1" className="art-line" />
      </>
    ),
  },
  {
    href: '#challenge',
    title: 'Stump a friend',
    text: 'Build a pair that breaks a rule and send the link.',
    art: (
      <>
        <rect x="4" y="12" width="22" height="34" rx="3" className="art-orange" />
        <rect x="34" y="12" width="22" height="34" rx="3" className="art-paper" />
        <path d="M9 29h12M39 29h12" className="art-line" />
      </>
    ),
  },
  {
    href: '#class',
    title: 'Vote together',
    text: 'Run a live vote and see the reasons behind each answer.',
    art: (
      <>
        <rect x="4" y="30" width="13" height="24" className="art-paper" />
        <rect x="24" y="8" width="13" height="46" className="art-orange" />
        <rect x="44" y="20" width="13" height="34" className="art-paper" />
      </>
    ),
  },
] as const

export function MoreToTry() {
  return (
    <section className="more" aria-labelledby="more-title">
      <h2 id="more-title">More to try</h2>
      <ul>
        {MORE.map(({ href, title, text, art }) => (
          <li key={href}>
            <a href={href}>
              <svg viewBox="0 0 60 60" aria-hidden="true" focusable="false">
                {art}
              </svg>
              <strong>{title}</strong>
              <span>{text}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Paper pieces that fly out once when a learner works something out. Hidden from readers, and absent with reduced motion. */
export function Burst() {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: 14 }, (_, index) => (
        <i key={index} />
      ))}
    </span>
  )
}
