import { useMemo, useRef, useState } from 'react'
import { goalNote } from '../content/proof'
import { orderSentence, symbol } from '../content/words'
import { compare, type Comparison } from '../domain/fractions'
import { buildReport } from '../domain/lesson'
import { goalsFrom, nextPractice, seeded, type PracticeItem } from '../domain/practice'
import { CommitButton, ComparisonChoice, useFocusOnChange } from './controls'
import type { ScreenProps } from './Demo'
import { MathText } from './Fraction'
import { NumberLine } from './NumberLine'
import { ProveIt } from './ProveIt'
import { randomUnit } from './random'

/** Fresh pairs, starting with the rule the learner selected most recently. Nothing here is recorded. */
export function Practice({ run, go }: ScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  const goals = useMemo(() => goalsFrom(buildReport(run).transfer.results?.items ?? null), [run])
  const [random] = useState(() => seeded(Math.floor(randomUnit() * 2 ** 32)))
  const [items, setItems] = useState<readonly PracticeItem[]>(() => [nextPractice(goals, [], random)])
  const [pick, setPick] = useState<Comparison | null>(null)
  const [tried, setTried] = useState(false)
  const [locked, setLocked] = useState(false)
  useFocusOnChange(heading, `${items.length}${locked}`)

  const { pair, goal } = items.at(-1) as PracticeItem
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
          Fresh pairs
        </h1>
        <p className="lead">Pick one, then prove it. Nothing here is saved or added to your evidence card.</p>
        <ComparisonChoice
          key={items.length}
          legend={`Pair ${items.length}: which is greater?`}
          pair={pair}
          value={pick}
          onChange={setPick}
          error={tried && !pick ? 'Choose a fraction or Equal first.' : null}
        />
        <CommitButton type="submit" className="button button-main">
          Lock my choice
        </CommitButton>
      </form>
    )
  }
  return (
    <div className="screen screen-narrow">
      <h1 ref={heading} tabIndex={-1}>
        {pick === truth ? 'That matches' : 'Not this time'}
      </h1>
      <p className="lead">
        <MathText>{orderSentence(truth, pair)}</MathText>
      </p>
      <NumberLine left={pair[0]} right={pair[1]} />
      <p>
        <MathText>{goalNote(goal)}</MathText>
      </p>
      <ProveIt key={`${symbol(pair[0])} ${symbol(pair[1])}`} pair={pair} />
      <div className="actions">
        <CommitButton
          className="button button-main"
          onClick={() => {
            setItems([...items, nextPractice(goals, items, random)])
            setPick(null)
            setTried(false)
            setLocked(false)
          }}
        >
          Another pair
        </CommitButton>
        <CommitButton onClick={() => go('report')}>My evidence</CommitButton>
      </div>
    </div>
  )
}
