import { labRule, type LabId } from '../domain/fractions'
import { canEnter, discovery } from '../domain/lesson'
import { PLAYER_OF, PLAYER_RULE, PLAYER_VOICE } from '../content/rules'
import { CommitButton } from './controls'
import { PlayerMark } from './players'
import type { ScreenProps } from './Demo'

const LABS: readonly { lab: LabId; phase: 'lab' | 'lab-c' | 'lab-d' }[] = [
  { lab: 'A', phase: 'lab' },
  { lab: 'C', phase: 'lab-c' },
  { lab: 'D', phase: 'lab-d' },
]
const STATUS = { none: 'Not broken yet', own: 'You broke it', guided: 'You saw it break' } as const

export function Rules({ run, go }: ScreenProps) {
  const next = LABS.find(({ lab, phase }) => discovery(run, lab) === 'none' && canEnter(run, phase))
  return (
    <div className="screen">
      <h1 tabIndex={-1}>Three rules to break</h1>
      <p className="lead">
        Each player has an idea that is partly right. Start where the rule works, then change one number until it fails.
      </p>
      <ul className="rule-shelf">
        {LABS.map(({ lab, phase }) => {
          const rule = labRule(lab)
          const player = PLAYER_OF[rule]
          const found = discovery(run, lab)
          const open = canEnter(run, phase)
          return (
            <li key={lab}>
              <h2>
                <PlayerMark name={player} /> {player}’s rule
              </h2>
              <p className="voice">{PLAYER_VOICE[rule]}</p>
              <p>{PLAYER_RULE[rule]}</p>
              <p className="small">{open ? STATUS[found] : lab === 'A' ? 'Opens after the first puzzle' : 'Opens after you break Jo’s rule'}</p>
              {open && (
                <CommitButton
                  className={next?.lab === lab ? 'button button-main' : 'button'}
                  onClick={() => go(phase)}
                >
                  {found === 'none' ? `Test ${player}’s rule` : `Look at ${player}’s tests again`}
                </CommitButton>
              )}
            </li>
          )
        })}
      </ul>
      {!canEnter(run, 'lab') && (
        <CommitButton className={next ? 'button' : 'button button-main'} onClick={() => go('demo')}>
          Start with the first puzzle
        </CommitButton>
      )}
      {canEnter(run, 'lab-c') && (
        <p>
          Found a good pair? <a href="#challenge">Challenge a friend with it</a>
        </p>
      )}
      <p className="small">The players are invented. Their choices are scripted, and they do not describe anyone in your class.</p>
    </div>
  )
}
