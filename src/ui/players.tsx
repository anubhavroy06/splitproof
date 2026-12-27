import type { ReactNode } from 'react'
import { applyRule, type Answer, type Fraction as FractionValue, type RuleId } from '../domain/fractions'
import { PLAYER_OF, PLAYER_RULE, type PlayerName } from '../content/rules'
import { Fraction } from './Fraction'

const SHAPES: Readonly<Record<PlayerName, ReactNode>> = {
  Mira: <circle cx="16" cy="16" r="14" className="mark-mira" />,
  Jo: <rect x="3" y="3" width="26" height="26" rx="3" className="mark-jo" />,
  Sam: <path d="M16 1l15 15-15 15L1 16z" className="mark-sam" />,
  Ravi: <path d="M9 3h14l8 13-8 13H9L1 16z" className="mark-ravi" />,
}

export function PlayerMark({ name }: { name: PlayerName }) {
  return (
    <svg viewBox="0 0 32 32" className="player-mark" aria-hidden="true" focusable="false">
      {SHAPES[name]}
      <text x="16" y="22" textAnchor="middle" className="mark-letter">
        {name[0]}
      </text>
    </svg>
  )
}

export function Choice({ side, pair }: { side: Answer; pair: readonly [FractionValue, FractionValue] }) {
  if (side === 'equal') return <>Equal</>
  if (side === 'undecided') return <>No choice</>
  return <Fraction value={side === 'left' ? pair[0] : pair[1]} size="medium" />
}

export function Votes({ pair, rule = 'larger' }: { pair: readonly [FractionValue, FractionValue]; rule?: RuleId }) {
  const votes = (['size', rule] as const).map((id) => [PLAYER_OF[id], applyRule(id, ...pair)] as const)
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

export function RuleCards({ rule = 'larger' }: { rule?: RuleId }) {
  return (
    <ul className="rules" aria-label="The two rules">
      {(['size', rule] as const).map((id) => (
        <li key={id} className="rule">
          <h3>
            <PlayerMark name={PLAYER_OF[id]} /> {PLAYER_OF[id]}’s rule
          </h3>
          <p>{PLAYER_RULE[id]}</p>
        </li>
      ))}
    </ul>
  )
}
