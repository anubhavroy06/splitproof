import { useRef, useState } from 'react'
import { RULE_IDS, applyRule, compare, type Answer, type RuleId } from '../domain/fractions'
import {
  chooseSecret,
  removedBy,
  settledAt,
  suspects,
  type MarkCheck,
  type Mystery as MysteryState,
  type MysteryAction,
  type NameCheck,
  type Pair,
} from '../domain/mystery'
import { SUSPECTS } from '../content/rules'
import { orderSentence, symbol } from '../content/words'
import { CommitButton, RadioSet, useFocusOnChange } from './controls'
import { MathText } from './Fraction'
import { NumberLine } from './NumberLine'
import { PairBuilder } from './PairBuilder'
import { randomUnit } from './random'
import { Burst, HiddenFace } from './Stage'

const pairText = ([left, right]: Pair) => `${symbol(left)} and ${symbol(right)}`
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

export function answerText(answer: Answer, [left, right]: Pair): string {
  if (answer === 'undecided') return '“My rule can’t decide.”'
  if (answer === 'equal') return '“They are equal.”'
  return `“I pick ${symbol(answer === 'left' ? left : right)}.”`
}

function markMessage(check: MarkCheck): string {
  switch (check.kind) {
    case 'none':
      return 'Your tests do not rule anyone out yet, and you have not marked anyone. Try a pair where the rules disagree.'
    case 'fits':
      return `Look at “${SUSPECTS[check.rule].name}” again. It would have given every answer you have seen, so it is still a suspect.`
    case 'missed':
      return `Your marks are right so far, but your tests rule out ${check.count} more. Which rule would have answered differently?`
    case 'right':
      return check.left === 1
        ? 'Your marks fit the evidence. One suspect is left. Name the rule below.'
        : `Your marks fit the evidence. ${check.left} suspects are left. Try a pair where they disagree.`
  }
}

function nameMessage(check: NameCheck): string {
  switch (check.kind) {
    case 'open':
      return `That rule fits your tests, but so do others. ${check.left} suspects are left. Find a pair where they disagree.`
    case 'rule':
      return `Look at test ${check.test + 1}. The rule you named would have answered differently there.`
    case 'test':
      return 'Your rule fits every test. Now find the test that settled it. After which test was only one suspect left?'
  }
}

function TestList({ tests }: Pick<MysteryState, 'tests'>) {
  return (
    <ol className="mystery-tests">
      {tests.map((test, index) => (
        <li key={index}>
          <MathText>{pairText(test.pair)}</MathText>: <MathText>{answerText(test.answer, test.pair)}</MathText>
          {test.guided && <span className="tag">guided</span>}
        </li>
      ))}
    </ol>
  )
}

function Solved({ state, dispatch }: { state: MysteryState; dispatch: (action: MysteryAction) => void }) {
  const { tests, secret } = state
  const removed = removedBy(tests)
  const best = removed.indexOf(Math.max(...removed))
  const settled = settledAt(tests)
  const guided = tests.filter((test) => test.guided).length
  const pair = (index: number) => pairText(tests[index]?.pair as Pair)
  return (
    <>
      <p className="lead">
        The mystery player uses <strong>{SUSPECTS[secret].name}</strong>. {SUSPECTS[secret].does}
      </p>
      <p>
        You used {plural(tests.length, 'test')}
        {guided > 0 && `, including ${guided} from the guided solution`}
        {state.hints > 0 && ` and opened ${plural(state.hints, 'hint')}`}.{' '}
        {best === settled ? (
          <>
            Test {settled + 1}, <MathText>{pair(settled)}</MathText>, was the most useful. It ruled out {removed[settled]} and
            settled the case.
          </>
        ) : (
          <>
            Test {best + 1}, <MathText>{pair(best)}</MathText>, was the most useful. It ruled out {removed[best]}. Test{' '}
            {settled + 1}, <MathText>{pair(settled)}</MathText>, settled the case.
          </>
        )}
      </p>
      <TestList tests={tests} />
      <p>What made that pair such a good test?</p>
      <CommitButton
        className="button button-main"
        onClick={() => dispatch({ type: 'again', secret: chooseSecret(randomUnit, secret) })}
      >
        Play again
      </CommitButton>
    </>
  )
}

function TestHint({ hint, dispatch }: { hint: MysteryState['hint']; dispatch: (action: MysteryAction) => void }) {
  return (
    <div className="test-hint">
      <div role="status">
        {hint && (
          <p>
            Your tests can’t yet tell “{SUSPECTS[hint.between[0]].name}” from “{SUSPECTS[hint.between[1]].name}”. What pair would they answer
            differently?
          </p>
        )}
        {hint?.level === 2 && (
          <p>
            One pair that separates them: <MathText>{pairText(hint.pair)}</MathText>. What would each rule say?
          </p>
        )}
      </div>
      {hint?.level !== 2 && (
        <CommitButton className="link-button" onClick={() => dispatch({ type: 'hint' })}>
          {hint ? 'Show me a pair' : 'Hint: what to test next'}
        </CommitButton>
      )}
    </div>
  )
}

function GuidedNotes({ tests }: Pick<MysteryState, 'tests'>) {
  const guided = tests.filter((test) => test.guided)
  if (guided.length === 0) return null
  return (
    <section className="worked" aria-labelledby="guided-title">
      <h2 id="guided-title">Two pairs that separate every rule</h2>
      <p>SplitProof ran these two tests. Find the row that matches the player’s answers in both columns.</p>
      <div className="table-scroll" role="region" aria-label="What each rule would say" tabIndex={0}>
        <table className="trials">
          <thead>
            <tr>
              <th scope="col">Rule</th>
              {guided.map(({ pair }, i) => (
                <th scope="col" key={i}>
                  <MathText>{pairText(pair)}</MathText>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {RULE_IDS.map((rule) => (
              <tr key={rule}>
                <th scope="row">{SUSPECTS[rule].name}</th>
                {guided.map(({ pair }, i) => (
                  <td key={i}>
                    <MathText>{answerText(applyRule(rule, ...pair), pair)}</MathText>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function Mystery({ state, dispatch }: { state: MysteryState; dispatch: (action: MysteryAction) => void }) {
  const { tests, marks, solved } = state
  const [named, setNamed] = useState<RuleId | null>(null)
  const [settling, setSettling] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const answer = useRef<HTMLHeadingElement>(null)
  useFocusOnChange(answer, tests.length === 0 ? null : tests.length)
  useFocusOnChange(heading, solved)

  const latest = tests.at(-1)
  const useless = latest && removedBy(tests).at(-1) === 0
  const left = suspects(tests).length
  // The emphasis moves only after the learner's own marks are right, so it gives nothing away.
  const ready = left === 1 && state.markCheck?.kind === 'right'

  if (solved) {
    return (
      <div className="screen screen-narrow">
        <h1 ref={heading} tabIndex={-1}>
          Case solved
        </h1>
        <Burst />
        <Solved
          state={state}
          dispatch={(action) => {
            setNamed(null)
            setSettling(null)
            setTried(false)
            dispatch(action)
          }}
        />
      </div>
    )
  }

  return (
    <div className="screen">
      <h1 ref={heading} tabIndex={-1}>
        Mystery Player
      </h1>
      <p className="lead">Someone is choosing between fractions with one of four rules. Build pairs, watch the answers, and work out which rule it is.</p>
      <div className="split">
        <section aria-labelledby="ask-title" className="mystery-ask">
          <h2 id="ask-title">Build a test</h2>
          <PairBuilder pair={state.draft} onChange={(pair) => dispatch({ type: 'draft', pair })} />
          <CommitButton className={ready ? 'button' : 'button button-main'} onClick={() => dispatch({ type: 'ask' })}>
            Ask the player
          </CommitButton>
          {latest ? (
            <div className="answer">
              <h3 ref={answer} tabIndex={-1}>
                Test {tests.length}: <MathText>{pairText(latest.pair)}</MathText>
              </h3>
              <div className="hidden-player">
                <HiddenFace />
                <p className="says">
                  <MathText>{answerText(latest.answer, latest.pair)}</MathText>
                </p>
              </div>
              {useless &&
                (left === 1 ? (
                  <p>Only one suspect was left before this test. You have enough to name the rule.</p>
                ) : (
                  <p>All your remaining suspects would say the same thing. Try a pair where they disagree.</p>
                ))}
              <details className="aside" key={tests.length}>
                <summary>See both amounts</summary>
                <NumberLine left={latest.pair[0]} right={latest.pair[1]} />
                <p>
                  <MathText>{orderSentence(compare(...latest.pair), latest.pair)}</MathText>
                </p>
              </details>
            </div>
          ) : (
            <div className="hidden-player">
              <HiddenFace />
              <p className="waiting">Choose four numbers, then ask. You can run as many tests as you like.</p>
            </div>
          )}
          {tests.length > 0 && left > 1 && <TestHint hint={state.hint} dispatch={dispatch} />}
        </section>

        <form
          className="board"
          onSubmit={(event) => {
            event.preventDefault()
            dispatch({ type: 'check' })
          }}
        >
          <fieldset>
            <legend>
              <h2>Suspect board</h2>
            </legend>
            <p className="small">Mark each rule that your tests rule out.</p>
            {RULE_IDS.map((rule) => (
              <label key={rule} className="suspect">
                <input type="checkbox" checked={marks.includes(rule)} onChange={() => dispatch({ type: 'mark', rule })} />
                <span className="suspect-face">
                  <strong>{SUSPECTS[rule].name}</strong>
                  <span className="small">{SUSPECTS[rule].does}</span>
                  <span className="suspect-state">{marks.includes(rule) ? 'Ruled out' : 'Suspect'}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <CommitButton type="submit" aria-disabled={tests.length === 0 || undefined}>
            Check my marks
          </CommitButton>
          <p role="status" className="board-status">
            {state.markCheck && (tests.length === 0 ? 'Ask the player about a pair first.' : markMessage(state.markCheck))}
          </p>
        </form>
      </div>

      {tests.length > 0 && (
        <section aria-labelledby="tests-title" className="report-section">
          <h2 id="tests-title">Your tests</h2>
          <TestList tests={tests} />
          {!tests.some(({ guided }) => guided) && (
            <CommitButton className="link-button" onClick={() => dispatch({ type: 'guide' })}>
              Show a guided solution
            </CommitButton>
          )}
        </section>
      )}
      <GuidedNotes tests={tests} />

      {tests.length > 0 && (
        <form
          className="report-section name-rule"
          aria-labelledby="name-title"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            setTried(true)
            if (named && settling !== null) dispatch({ type: 'name', rule: named, test: Number(settling) })
          }}
        >
          <h2 id="name-title">Name the rule</h2>
          <RadioSet<RuleId>
            legend="Which rule is the player using?"
            variant="pills"
            value={named}
            onChange={setNamed}
            error={tried && !named ? 'Choose a rule first.' : null}
            options={RULE_IDS.map((rule) => ({ value: rule, label: SUSPECTS[rule].name }))}
          />
          <RadioSet<string>
            legend="Which test settled it?"
            variant="pills"
            value={settling}
            onChange={setSettling}
            error={tried && settling === null ? 'Choose a test first.' : null}
            options={tests.map((test, index) => ({
              value: String(index),
              label: (
                <span>
                  Test {index + 1}: <MathText>{pairText(test.pair)}</MathText>
                </span>
              ),
            }))}
          />
          <CommitButton type="submit" className={ready ? 'button button-main' : 'button'}>
            Name the rule
          </CommitButton>
          <p role="status" className="board-status">
            {state.nameCheck && <MathText>{nameMessage(state.nameCheck)}</MathText>}
          </p>
        </form>
      )}
    </div>
  )
}
