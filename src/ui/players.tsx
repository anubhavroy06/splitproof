import { compare, shortcut, type Fraction as FractionValue, type Shortcut, type Comparison } from '../domain/fractions'
import { Fraction } from './Fraction'

export type PlayerName = 'Mira' | 'Jo'

export function PlayerMark({ name }: { name: PlayerName }) {
  return (
    <svg viewBox="0 0 32 32" className="player-mark" aria-hidden="true" focusable="false">
      {name === 'Mira' ? (
        <circle cx="16" cy="16" r="14" className="mark-mira" />
      ) : (
        <rect x="3" y="3" width="26" height="26" rx="3" className="mark-jo" />
      )}
      <text x="16" y="22" textAnchor="middle" className="mark-letter">
        {name[0]}
      </text>
    </svg>
  )
}

export function Choice({ side, pair }: { side: Comparison | Shortcut; pair: readonly [FractionValue, FractionValue] }) {
  if (side === 'equal') return <>Equal</>
  if (side === 'undecided') return <>No choice</>
  return <Fraction value={side === 'left' ? pair[0] : pair[1]} size="medium" />
}

export function Votes({ pair }: { pair: readonly [FractionValue, FractionValue] }) {
  const votes: readonly [PlayerName, Comparison | Shortcut][] = [
    ['Mira', compare(...pair)],
    ['Jo', shortcut(...pair)],
  ]
  return (
    <ul className="votes" aria-label="What each player chose">
      {votes.map(([name, side]) => (
        <li key={name} className="vote">
          <PlayerMark name={name} />
          <span className="vote-name">{name} chose</span>
          <span className="vote-side">
            <Choice side={side} pair={pair} />
          </span>
        </li>
      ))}
    </ul>
  )
}

export function RuleCards() {
  return (
    <ul className="rules" aria-label="The two rules">
      <li className="rule">
        <h3>
          <PlayerMark name="Mira" /> Mira’s rule
        </h3>
        <p>Picture both amounts on the same whole. Pick the one that covers more.</p>
      </li>
      <li className="rule">
        <h3>
          <PlayerMark name="Jo" /> Jo’s rule
        </h3>
        <p>Pick the fraction with the bigger top and the bigger bottom number. If neither has both, pass.</p>
      </li>
    </ul>
  )
}
