import { useRef, useState } from 'react'
import { applyRule, compare, type Comparison, type FaultyRule } from '../domain/fractions'
import { breaksRule, challengeHash, type Challenge as ChallengeLink } from '../domain/challenge'
import { PLAYER_OF, PLAYER_RULE } from '../content/rules'
import { orderSentence, sideSymbol } from '../content/words'
import { CommitButton, ComparisonChoice, RadioSet, useFocusOnChange } from './controls'
import { MathText } from './Fraction'
import { Burst } from './Stage'
import { NumberLine } from './NumberLine'
import { PairBuilder } from './PairBuilder'
import { PlayerMark } from './players'

const FAULTY: readonly FaultyRule[] = ['larger', 'gap', 'bottom']

const WHY: Readonly<Record<FaultyRule, string>> = {
  larger: 'Bigger numbers do not have to make a bigger amount. A bigger bottom number cuts the whole into smaller pieces.',
  gap: 'Counting missing pieces leaves out their size. One big missing piece can be more than several small ones.',
  bottom: 'Bigger pieces help only if there are enough of them. This rule forgets to count the pieces.',
}

function ruleSays({ rule, pair }: ChallengeLink): string {
  const answer = applyRule(rule, ...pair)
  const player = PLAYER_OF[rule]
  if (answer === 'undecided') return `${player}’s rule can’t decide.`
  return answer === 'equal' ? `${player}’s rule says they are equal.` : `${player}’s rule picks ${sideSymbol(answer, pair)}.`
}

function Evidence({ challenge }: { challenge: ChallengeLink }) {
  const { pair } = challenge
  return (
    <figure className="evidence">
      <NumberLine left={pair[0]} right={pair[1]} />
      <figcaption>
        <MathText>{`${orderSentence(compare(...pair), pair)} ${ruleSays(challenge)}`}</MathText>
      </figcaption>
    </figure>
  )
}

export function MakeChallenge() {
  const [rule, setRule] = useState<FaultyRule>('larger')
  const [pair, setPair] = useState<ChallengeLink['pair']>([{ n: 1, d: 2 }, { n: 1, d: 3 }])
  const [tested, setTested] = useState(false)
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const [round, setRound] = useState(0)
  const result = useRef<HTMLHeadingElement>(null)
  const link = useRef<HTMLInputElement>(null)
  useFocusOnChange(result, round)

  const challenge = { rule, pair }
  const works = breaksRule(rule, pair)
  const edit = (change: () => void) => {
    change()
    setTested(false)
    setCopied(null)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.current?.value ?? '')
      setCopied('yes')
    } catch {
      link.current?.select()
      setCopied('no')
    }
  }

  return (
    <div className="screen">
      <h1 tabIndex={-1}>Challenge a friend</h1>
      <p className="lead">Build a pair that makes a rule give the wrong answer. Then send it to someone and see what they choose.</p>
      <div className="split">
        <div>
          <RadioSet<FaultyRule>
            legend="Which rule will you break?"
            variant="list"
            value={rule}
            onChange={(next) => edit(() => setRule(next))}
            options={FAULTY.map((value) => ({
              value,
              label: (
                <span className="rule-line">
                  <PlayerMark name={PLAYER_OF[value]} />
                  <span>
                    <strong>{PLAYER_OF[value]}:</strong> {PLAYER_RULE[value]}
                  </span>
                </span>
              ),
            }))}
          />
        </div>
        <div>
          <PairBuilder pair={pair} onChange={(next) => edit(() => setPair(next))} />
          <CommitButton
            className={tested && works ? 'button' : 'button button-main'}
            onClick={() => {
              setTested(true)
              setCopied(null)
              setRound(round + 1)
            }}
          >
            Test my pair
          </CommitButton>
          {tested && (
            <section className="challenge-result" aria-labelledby="challenge-result">
              <h2 id="challenge-result" ref={result} tabIndex={-1}>
                {works ? `You broke ${PLAYER_OF[rule]}’s rule` : 'The rule survives this pair'}
              </h2>
              {works && <Burst />}
              <Evidence challenge={challenge} />
              {works ? (
                <>
                  <label htmlFor="challenge-link">Your challenge link</label>
                  <input
                    id="challenge-link"
                    ref={link}
                    readOnly
                    value={`${window.location.origin}${window.location.pathname}${challengeHash(challenge)}`}
                    onFocus={(event) => event.target.select()}
                  />
                  <CommitButton className="button button-main" onClick={() => void copy()}>
                    Copy link
                  </CommitButton>
                  <p role="status">
                    {copied === 'yes' ? 'Link copied.' : copied === 'no' ? 'Your browser blocked copying. The link is selected, so you can copy it yourself.' : ''}
                  </p>
                  <p className="small">The link holds only the rule and the two fractions.</p>
                </>
              ) : (
                <p>What could you change so the rule picks the wrong side?</p>
              )}
            </section>
          )}
        </div>
      </div>
      <p>
        <a href="#rules">Back to the three rules</a>
      </p>
    </div>
  )
}

export function TakeChallenge({ challenge, go }: { challenge: ChallengeLink; go: (route: string) => void }) {
  const { rule, pair } = challenge
  const [pick, setPick] = useState<Comparison | null>(null)
  const [locked, setLocked] = useState(false)
  const [tried, setTried] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useFocusOnChange(heading, locked)
  const truth = compare(...pair)

  if (!locked) {
    return (
      <form
        className="screen screen-narrow"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          setTried(true)
          if (pick) setLocked(true)
        }}
      >
        <h1 ref={heading} tabIndex={-1}>
          A challenge for you
        </h1>
        <p className="lead">Someone built this pair to break a rule. Which fraction is greater?</p>
        <ComparisonChoice
          legend={<span className="sr-only">Choose the greater fraction, or equal</span>}
          pair={pair}
          value={pick}
          onChange={setPick}
          error={tried && !pick ? 'Choose a fraction or Equal first.' : null}
        />
        <CommitButton type="submit" className="button button-main">
          Lock in my answer
        </CommitButton>
      </form>
    )
  }

  return (
    <div className="screen screen-narrow">
      <h1 ref={heading} tabIndex={-1}>
        {pick === truth ? 'You got it, and the rule didn’t' : 'This pair is a tricky one'}
      </h1>
      <p className="lead">
        You chose <MathText>{sideSymbol(pick as Comparison, pair)}</MathText>.
      </p>
      <Evidence challenge={challenge} />
      <section className="challenge-result" aria-labelledby="why-title">
        <h2 id="why-title">Why {PLAYER_OF[rule]}’s rule fails here</h2>
        <p className="rule-line">
          <PlayerMark name={PLAYER_OF[rule]} />
          <span>
            <strong>{PLAYER_OF[rule]}’s rule:</strong> {PLAYER_RULE[rule]}
          </span>
        </p>
        <p>{WHY[rule]}</p>
      </section>
      <div className="actions">
        <CommitButton className="button button-main" onClick={() => go('challenge')}>
          Send one back
        </CommitButton>
        <CommitButton onClick={() => go('demo')}>Learn how to break rules</CommitButton>
      </div>
    </div>
  )
}
