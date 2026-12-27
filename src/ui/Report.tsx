import { applyRule, compare, labPair, labRule, type LabId } from '../domain/fractions'
import {
  WORDS_ITEM,
  buildReport,
  currentPhase,
  isExplanationValid,
  type LabEvidence,
  type Report as ReportData,
} from '../domain/lesson'
import { CONFIDENCE_LABELS, TRANSFER_ITEMS } from '../content/lesson'
import { orderSentence, sideSymbol } from '../content/words'
import { CommitButton } from './controls'
import { MathText } from './Fraction'
import { NumberLine } from './NumberLine'
import { Votes } from './players'
import { TrialTable } from './Lab'
import { explanation } from './Explain'
import { PLAYER_OF } from '../content/rules'
import { SelectedReason, resultLine } from './Transfer'
import { InMyWords } from './Words'
import type { ScreenProps } from './Demo'

function assistance({ hints, discovery }: LabEvidence): string {
  const opened = hints === 0 ? 'No hints opened' : hints === 1 ? 'One hint opened' : 'Two hints opened'
  return discovery === 'guided' ? `${opened}. Guided solution shown.` : `${opened}. No guided solution.`
}

function finding(lab: LabId, { discovery, highlight }: LabEvidence): string {
  if (discovery === 'own') return 'I found the smallest change that makes the rules choose opposite sides.'
  if (discovery === 'guided') return 'I saw the smallest change in a guided solution.'
  if (highlight?.outcome === 'other') return 'I found opposite choices, but not yet with the smallest change.'
  if (highlight?.outcome === 'tie') {
    return `I found a tie that ${PLAYER_OF[labRule(lab)]}’s rule gets wrong. I have not found opposite choices yet.`
  }
  return 'I have not separated the two rules yet.'
}

function Experiment({ lab, evidence }: { lab: LabId; evidence: LabEvidence }) {
  if (!evidence.highlight) return null
  const { highlight } = evidence
  const pair = labPair(lab, highlight.k)
  return (
    <>
      <p>
        <strong>{finding(lab, evidence)}</strong>
      </p>
      <div className="split">
        <div>
          <Votes pair={pair} rule={labRule(lab)} />
          <p>
            <MathText>{orderSentence(compare(...pair), pair)}</MathText> My first prediction was{' '}
            <MathText>{sideSymbol(highlight.prediction, pair)}</MathText>, which{' '}
            {highlight.predictionCorrect ? 'matched' : 'missed'}.{' '}
            {applyRule(labRule(lab), ...pair) !== compare(...pair) && `${PLAYER_OF[labRule(lab)]}’s rule fails here.`}
          </p>
          <p>
            Correct first predictions: {evidence.predictedCorrectly} of {evidence.firstTries.length}. {assistance(evidence)}
          </p>
        </div>
        <NumberLine left={pair[0]} right={pair[1]} />
      </div>
      <TrialTable lab={lab} trials={evidence.trials} />
    </>
  )
}

function nextStep(report: ReportData): string {
  const { results } = report.transfer
  if (!results) return 'Finish the remaining steps so this card can show what you can do on fresh fractions.'
  if (results.justified === results.items.length) {
    return 'Explain one of these comparisons out loud to someone, without the list of reasons. Then try a new pair next week.'
  }
  if (results.correct > results.justified) {
    return 'Pick one comparison you got right and prove it, using one half as a marker or equal-sized pieces.'
  }
  return 'Draw two strips of the same length for one pair you missed. Mark one half on both, then compare.'
}

export function Report({ run, go }: ScreenProps) {
  const report = buildReport(run)
  if (report.status === 'empty') {
    return (
      <div className="screen screen-narrow">
        <h1 tabIndex={-1}>My evidence</h1>
        <p className="lead">Nothing is recorded yet. Your card fills in as you answer and test.</p>
        <CommitButton className="button button-main" onClick={() => go('demo')}>
          Start the puzzle
        </CommitButton>
      </div>
    )
  }

  const { entry, transfer } = report
  const first = labPair('A', 5)
  const complete = report.status === 'complete'
  return (
    <div className="screen report">
      <h1 tabIndex={-1}>My evidence</h1>
      {!complete && (
        <p className="notice">
          This card is partly filled in. <a href={`#${currentPhase(run)}`}>Continue my run</a>
        </p>
      )}

      <section aria-labelledby="fresh-title" className="report-section">
        <h2 id="fresh-title">On fresh fractions</h2>
        {transfer.results ? (
          <>
            <dl className="counts">
              <div>
                <dt>Correct comparisons</dt>
                <dd>
                  {transfer.results.correct} of {transfer.completed}
                </dd>
              </div>
              <div>
                <dt>Correct answer and valid reason selected</dt>
                <dd>
                  {transfer.results.justified} of {transfer.completed}
                </dd>
              </div>
            </dl>
            <p className="small">First attempts, with no hints. Later practice is not counted here.</p>
            <ul className="plain-list picked">
              {transfer.results.items.map((result) => {
                const item = TRANSFER_ITEMS.find(({ id }) => id === result.id)
                return (
                  item && (
                    <li key={result.id}>
                      <p>
                      <MathText>{`${item.pair[0].n}/${item.pair[0].d} and ${item.pair[1].n}/${item.pair[1].d}`}</MathText>: I chose{' '}
                      <MathText>{sideSymbol(result.pick, item.pair)}</MathText> (
                      {CONFIDENCE_LABELS[result.confidence].toLowerCase()}). {resultLine(item, result.pick, result.reason)}
                      </p>
                      <SelectedReason item={item} pick={result.pick} reason={result.reason} />
                      {item.id === WORDS_ITEM && <InMyWords words={report.words} />}
                    </li>
                  )
                )
              })}
            </ul>
            {report.practiceCount > 0 && <p>Practice tries afterwards: {report.practiceCount}</p>}
          </>
        ) : (
          <p>
            {transfer.completed} of {transfer.total} answers saved. Results appear after all three.
          </p>
        )}
      </section>

      <section aria-labelledby="experiment-title" className="report-section">
        <h2 id="experiment-title">My experiment</h2>
        {report.labs.A.highlight ? <Experiment lab="A" evidence={report.labs.A} /> : <p>No tests yet.</p>}
      </section>

      <section aria-labelledby="reason-title" className="report-section">
        <h2 id="reason-title">First answer and explanation</h2>
        {entry && (
          <p>
            <MathText>For 3/5 and 2/4</MathText>, I first chose <MathText>{sideSymbol(entry.pick, first)}</MathText> (
            {CONFIDENCE_LABELS[entry.confidence].toLowerCase()}), which was{' '}
            {entry.pick === compare(...first) ? 'correct' : 'not correct'}.
          </p>
        )}
        {report.explanations.length === 0 ? (
          <p>No explanation chosen yet.</p>
        ) : (
          <ol className="attempts">
            {report.explanations.map((id, index) => (
              <li key={index}>
                <strong>{index === 0 ? 'First choice' : `Retry ${index}`}</strong> (
                {isExplanationValid(id) ? 'holds up' : 'has a gap'}): <MathText>{explanation(id)?.text ?? ''}</MathText>
              </li>
            ))}
          </ol>
        )}
      </section>

      {report.labs.B.highlight && (
        <section aria-labelledby="mirror-title" className="report-section">
          <h2 id="mirror-title">Mirror practice</h2>
          <Experiment lab="B" evidence={report.labs.B} />
        </section>
      )}

      {(['C', 'D'] as const).map(
        (lab) =>
          report.labs[lab].highlight && (
            <section key={lab} aria-labelledby={`more-${lab}`} className="report-section">
              <h2 id={`more-${lab}`}>Testing {PLAYER_OF[labRule(lab)]}’s rule</h2>
              <Experiment lab={lab} evidence={report.labs[lab]} />
            </section>
          ),
      )}

      <section aria-labelledby="next-title" className="report-section">
        <h2 id="next-title">A good next step</h2>
        <p>{nextStep(report)}</p>
        <p className="small">This card records what happened in one short session. It is not a grade.</p>
      </section>

      <div className="actions no-print">
        {complete && (
          <CommitButton className="button button-main" onClick={() => go('remix')}>
            Try the mirror challenge
          </CommitButton>
        )}
        {complete && <CommitButton onClick={() => go('practice')}>Practice fresh pairs</CommitButton>}
        {complete && <CommitButton onClick={() => go('rules')}>Break another rule</CommitButton>}
        {complete && <CommitButton onClick={() => go('mystery')}>Meet the Mystery Player</CommitButton>}
        <CommitButton onClick={() => window.print()}>Print my evidence</CommitButton>
      </div>
    </div>
  )
}
