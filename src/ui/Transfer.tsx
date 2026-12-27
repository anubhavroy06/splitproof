import { useRef, useState } from 'react'
import { compare, type Comparison } from '../domain/fractions'
import { WORDS_ITEM, buildReport, needsWords } from '../domain/lesson'
import { checkTransfer, isCorrectPick, isValidReason, type ReasonId } from '../domain/scoring'
import { TRANSFER_ITEMS, followUp, reasonText, type TransferItem } from '../content/lesson'
import { orderSentence, sideSymbol } from '../content/words'
import { CommitButton, ComparisonChoice, ConfidenceChoice, RadioSet, useFocusOnChange } from './controls'
import { CheckReasoning } from './CheckReasoning'
import { MathText } from './Fraction'
import { NumberLine } from './NumberLine'
import { ProveIt } from './ProveIt'
import { InMyWords, WordsStep } from './Words'
import type { ScreenProps } from './Demo'

const reasonOptions = (item: TransferItem) =>
  item.reasons.map(({ id, text }) => ({ value: id, label: <MathText>{text}</MathText> }))

export function resultLine(item: TransferItem, pick: Comparison, reason: ReasonId): string {
  if (checkTransfer(item.id, pick, reason)) return 'Right choice, with a reason that proves it.'
  if (isCorrectPick(item.id, pick)) return 'Right choice, but the reason does not prove it yet.'
  if (isValidReason(item.id, reason)) return 'The reason is sound, but the choice does not match it.'
  return 'Not this time. Look at the strips to see why.'
}

/** The exact reason the learner selected, with one question that suits it. */
export function SelectedReason({ item, pick, reason }: { item: TransferItem; pick: Comparison; reason: ReasonId }) {
  return (
    <>
      <p>
        I selected: <q><MathText>{reasonText(item.id, reason)}</MathText></q>
      </p>
      <p>
        <b className="next-label">Next question:</b>{' '}
        <MathText>{followUp(reason, isValidReason(item.id, reason), isCorrectPick(item.id, pick))}</MathText>
      </p>
    </>
  )
}

const PROVES = 'Which argument proves the comparison?'

function Practice({ item, dispatch }: { item: TransferItem; dispatch: ScreenProps['dispatch'] }) {
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState<Comparison | null>(null)
  const [reason, setReason] = useState<ReasonId | null>(null)
  const [tried, setTried] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  if (!open) {
    return (
      <CommitButton
        className="link-button"
        onClick={() => {
          setOpen(true)
          setPick(null)
          setReason(null)
          setDone(null)
          setTried(false)
        }}
      >
        Practice this pair again
      </CommitButton>
    )
  }
  return (
    <form
      className="practice"
      noValidate
      aria-label={`Practice for item ${item.id.slice(1)}`}
      onSubmit={(event) => {
        event.preventDefault()
        setTried(true)
        if (!pick || !reason || done) return
        dispatch({ type: 'practice/commit', id: item.id, pick, reason })
        setDone(resultLine(item, pick, reason))
      }}
    >
      <p>
        <strong>Practice.</strong> Your first answer stays as it is.
      </p>
      {done ? (
        <p role="status">{done}</p>
      ) : (
        <>
          <ComparisonChoice
            legend="Which is greater?"
            pair={item.pair}
            value={pick}
            onChange={setPick}
            error={tried && !pick ? 'Choose a fraction or Equal first.' : null}
          />
          <RadioSet<ReasonId>
            legend={PROVES}
            variant="list"
            value={reason}
            onChange={setReason}
            options={reasonOptions(item)}
            error={tried && !reason ? 'Choose a reason first.' : null}
          />
        </>
      )}
      <div className="actions">
        {!done && (
          <CommitButton type="submit" className="button">
            Check practice
          </CommitButton>
        )}
        <CommitButton className="link-button" onClick={() => setOpen(false)}>
          Close practice
        </CommitButton>
      </div>
    </form>
  )
}

export function Transfer({ run, dispatch, go }: ScreenProps) {
  const [triedAt, setTriedAt] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const { transfer } = run
  const stageKey = transfer.stage === 'done' ? 'done' : `${needsWords(run) ? 'words' : transfer.stage}${transfer.index}`
  const tried = triedAt === stageKey
  useFocusOnChange(heading, stageKey)

  if (transfer.stage === 'done') {
    const results = buildReport(run).transfer.results
    return (
      <div className="screen">
        <h1 ref={heading} tabIndex={-1}>
          Your three answers
        </h1>
        <p className="lead">All three are locked in, so here is what each one shows.</p>
        <CommitButton className="button button-main" onClick={() => go('report')}>
          See my evidence
        </CommitButton>
        <ol className="reviews">
          {results?.items.map((result) => {
            const item = TRANSFER_ITEMS.find(({ id }) => id === result.id) as TransferItem
            return (
              <li key={item.id} className="review">
                <NumberLine left={item.pair[0]} right={item.pair[1]} />
                <div>
                  <h2>
                    <MathText>{orderSentence(compare(...item.pair), item.pair)}</MathText>
                  </h2>
                  <p>
                    You chose <MathText>{sideSymbol(result.pick, item.pair)}</MathText>.{' '}
                    <strong>{resultLine(item, result.pick, result.reason)}</strong>
                  </p>
                  <p>
                    <MathText>{item.explanation}</MathText>
                  </p>
                  <SelectedReason item={item} pick={result.pick} reason={result.reason} />
                  {item.id === WORDS_ITEM && (
                    <>
                      <InMyWords words={run.words} />
                      <CheckReasoning pair={item.pair} task="t2" start={run.words?.how === 'written' ? run.words.text : ''} />
                    </>
                  )}
                  <ProveIt pair={item.pair} />
                  <Practice item={item} dispatch={dispatch} />
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    )
  }

  const item = TRANSFER_ITEMS[transfer.index] as TransferItem
  const title = `On your own: ${transfer.index + 1} of ${TRANSFER_ITEMS.length}`
  const saved = transfer.index > 0 && transfer.stage === 'choice'
  const locked = transfer.stage === 'reason' && (
    <p className="lead">
      <MathText>{`Comparing ${item.pair[0].n}/${item.pair[0].d} and ${item.pair[1].n}/${item.pair[1].d}.`}</MathText>{' '}
      You locked in <MathText>{sideSymbol(transfer.pick, item.pair)}</MathText>.
    </p>
  )
  if (needsWords(run)) {
    return (
      <div className="screen screen-narrow">
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        {locked}
        <WordsStep onDone={(words) => dispatch({ type: 'transfer/words', words })} />
      </div>
    )
  }
  return (
    <form
      key={stageKey}
      className="screen screen-narrow"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        setTriedAt(stageKey)
        dispatch({ type: transfer.stage === 'choice' ? 'transfer/lock' : 'transfer/commit' })
      }}
    >
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {transfer.stage === 'choice' ? (
        <>
          <p className="lead">
            {saved ? 'Saved. ' : 'No hints this time. '}You will see how you did after all three.
          </p>
          <ComparisonChoice
            legend="Which is greater?"
            pair={item.pair}
            value={transfer.pick}
            onChange={(pick) => dispatch({ type: 'transfer/pick', pick })}
            error={tried && !transfer.pick ? 'Choose a fraction or Equal first.' : null}
          />
          <ConfidenceChoice
            value={transfer.confidence}
            onChange={(confidence) => dispatch({ type: 'transfer/confidence', confidence })}
            error={tried && !transfer.confidence ? 'Choose how sure you are. A guess is fine.' : null}
          />
          <CommitButton type="submit" className="button button-main">
            Lock my choice
          </CommitButton>
        </>
      ) : (
        <>
          {locked}
          <RadioSet<ReasonId>
            legend={PROVES}
            variant="list"
            value={transfer.reason}
            onChange={(reason) => dispatch({ type: 'transfer/reason', reason })}
            error={tried && !transfer.reason ? 'Choose a reason first.' : null}
            options={reasonOptions(item)}
          />
          <CommitButton type="submit" className="button button-main">
            Save my reason
          </CommitButton>
        </>
      )}
    </form>
  )
}
