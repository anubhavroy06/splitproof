import { discussion, keySplit, presetFor, summarize, type PickSummary, type ReasonKind } from '../content/class'
import { fractionName, symbol } from '../content/words'
import type { Pair, RoundResult } from '../shared/api'
import { MathText } from '../ui/Fraction'

function kindLabel(kind: ReasonKind, preset: boolean): string {
  if (kind === 'works') return preset ? 'Valid reason' : 'Method that can work'
  if (kind === 'partial') return 'Doesn’t settle this pair'
  return kind === 'faulty' ? 'Rule that can fail' : 'Not sure'
}

function Bar({ pick, most }: { pick: PickSummary; most: number }) {
  const segments = pick.reasons.map((reason, i) => ({
    ...reason,
    start: (pick.reasons.slice(0, i).reduce((sum, { count }) => sum + count, 0) / most) * 100,
    width: (reason.count / most) * 100,
  }))
  return (
    <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="bar" aria-hidden="true" focusable="false">
      {segments.map(({ id, kind, start, width }) => (
        <rect key={id} x={start} y="0" width={width} height="10" className={`bar-${kind}`} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  )
}

function Round({ pair, result, title }: { pair: Pair; result: RoundResult; title: string }) {
  const picks = summarize(pair, result)
  const most = Math.max(...picks.map(({ count }) => count), 1)
  const preset = presetFor(pair) !== undefined
  const name = (side: PickSummary['side']) => (side === 'equal' ? 'Equal' : symbol(side === 'left' ? pair[0] : pair[1]))
  return (
    <section className="round" aria-label={title}>
      <h2>{title}</h2>
      <p className="key-split">
        <MathText>{keySplit(pair, result)}</MathText>
      </p>
      <ul className="picks">
        {picks.map((pick) => (
          <li key={pick.side}>
            <p className="pick-name">
              <span>
                <MathText>{name(pick.side)}</MathText>
              </span>
              <span>
                {pick.count} {pick.count === 1 ? 'learner' : 'learners'}
                {pick.correct && <strong> (correct)</strong>}
              </span>
            </p>
            {pick.count > 0 && <Bar pick={pick} most={most} />}
            <ul className="pick-reasons">
              {pick.reasons.map(({ id, kind, text, count, sure }) => (
                <li key={id}>
                  <span className={`swatch swatch-${kind}`} aria-hidden="true" />
                  <span>
                    <strong>
                      {count} · {kindLabel(kind, preset)}
                    </strong>
                    {kind !== 'unsure' && (
                      <>
                        : <MathText>{text}</MathText>
                      </>
                    )}{' '}
                    {sure !== null && <span className="small">{sure} said “sure”</span>}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Board({ pair, results }: { pair: Pair; results: readonly RoundResult[] }) {
  const latest = results.at(-1)
  if (!latest) return null
  return (
    <>
      <div className={results.length > 1 ? 'rounds rounds-two' : 'rounds'}>
        {results.map((result, index) => (
          <Round key={result.round} pair={pair} result={result} title={index === 0 ? 'First vote' : 'Second vote'} />
        ))}
      </div>
      <section className="discuss" aria-labelledby="discuss-title">
        <h2 id="discuss-title">Ask the class</h2>
        <p className="says">
          <MathText>{discussion(pair, latest)}</MathText>
        </p>
      </section>
    </>
  )
}

export const pairName = (pair: Pair) => `${fractionName(pair[0])} and ${fractionName(pair[1])}`
