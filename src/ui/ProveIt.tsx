import { useId, useState } from 'react'
import { HALF_NAMES, METHOD_NAMES, proofMessage } from '../content/proof'
import { sideSymbol, symbol } from '../content/words'
import type { Half, Pair } from '../domain/facts'
import type { Comparison } from '../domain/fractions'
import { METHODS, checkProof, type Method, type Proof, type ProofResult } from '../domain/proof'
import { CommitButton, RadioSet } from './controls'
import { MathText } from './Fraction'
import { Burst } from './Stage'

const HALVES: readonly Half[] = ['below', 'at', 'above']
const SIDES: readonly Comparison[] = ['left', 'equal', 'right']
const digits = (value: string) => value.replace(/\D/g, '').slice(0, 3)

interface Draft {
  readonly bottom: string
  readonly tops: readonly [string, string]
  readonly halves: readonly [Half | null, Half | null]
  readonly counts: readonly [string, string]
  readonly larger: Comparison | null
  readonly conclusion: Comparison | null
}
const EMPTY: Draft = { bottom: '', tops: ['', ''], halves: [null, null], counts: ['', ''], larger: null, conclusion: null }

/** Null until every part of this method is filled in. */
function proofFrom(method: Method, { bottom, tops, halves, counts, larger, conclusion }: Draft): Proof | null {
  if (!conclusion) return null
  if (method === 'units') {
    return bottom && tops[0] && tops[1] ? { method, bottom: Number(bottom), tops: [Number(tops[0]), Number(tops[1])], conclusion } : null
  }
  if (method === 'half') return halves[0] && halves[1] ? { method, sides: [halves[0], halves[1]], conclusion } : null
  return counts[0] && counts[1] && larger ? { method, counts: [Number(counts[0]), Number(counts[1])], larger, conclusion } : null
}

const put = <T,>(pair: readonly [T, T], side: 0 | 1, value: T): readonly [T, T] => (side === 0 ? [value, pair[1]] : [pair[0], value])

/** Builds a proof one checkable step at a time. It runs in the browser, sends nothing and is not scored. */
export function ProveIt({ pair, startOpen = false }: { pair: Pair; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen)
  const [method, setMethod] = useState<Method | null>(null)
  const [draft, setDraft] = useState(EMPTY)
  const [result, setResult] = useState<ProofResult | 'empty' | null>(null)
  const id = useId()

  if (!open) return <CommitButton onClick={() => setOpen(true)}>Prove it step by step</CommitButton>

  const change = (next: Partial<Draft>) => {
    setDraft({ ...draft, ...next })
    setResult(null)
  }
  const number = (label: string, value: string, onChange: (value: string) => void) => (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      className="proof-number"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(digits(event.target.value))}
    />
  )
  const sideOptions = SIDES.map((side) => ({ value: side, label: side === 'equal' ? 'Equal' : <MathText>{sideSymbol(side, pair)}</MathText> }))
  const both = [0, 1] as const

  return (
    <form
      className="prove-it"
      aria-labelledby={`${id}-title`}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        const proof = method && proofFrom(method, draft)
        setResult(proof ? checkProof(pair, proof) : 'empty')
      }}
    >
      <h3 id={`${id}-title`}>
        Prove it: <MathText>{`${symbol(pair[0])} and ${symbol(pair[1])}`}</MathText>
      </h3>
      <p className="small">This is practice. It is checked on this device and does not change your saved answers.</p>
      <RadioSet<Method>
        legend="Choose a method"
        variant="pills"
        value={method}
        onChange={(next) => {
          setMethod(next)
          setDraft(EMPTY)
          setResult(null)
        }}
        options={METHODS.map((value) => ({ value, label: METHOD_NAMES[value] }))}
      />
      {method === 'units' && (
        <div className="proof-steps">
          <p className="proof-line">
            Cut both into {number('New bottom number', draft.bottom, (bottom) => change({ bottom }))} equal parts.
          </p>
          {both.map((side) => (
            <p key={side} className="proof-line">
              <MathText>{symbol(pair[side])}</MathText> = {number(`New top number for ${symbol(pair[side])}`, draft.tops[side], (value) => change({ tops: put(draft.tops, side, value) }))}{' '}
              of those parts
            </p>
          ))}
        </div>
      )}
      {method === 'half' &&
        both.map((side) => (
          <RadioSet<Half>
            key={side}
            legend={
              <>
                <MathText>{symbol(pair[side])}</MathText> is
              </>
            }
            variant="pills"
            value={draft.halves[side]}
            onChange={(value) => change({ halves: put<Half | null>(draft.halves, side, value) })}
            options={HALVES.map((value) => ({ value, label: HALF_NAMES[value] }))}
          />
        ))}
      {method === 'missing' && (
        <div className="proof-steps">
          {both.map((side) => (
            <p key={side} className="proof-line">
              <MathText>{symbol(pair[side])}</MathText> is missing{' '}
              {number(`Pieces missing from ${symbol(pair[side])}`, draft.counts[side], (value) => change({ counts: put(draft.counts, side, value) }))}{' '}
              {draft.counts[side] === '1' ? 'piece' : 'pieces'}
            </p>
          ))}
          <RadioSet<Comparison>
            legend="Which is missing the bigger amount?"
            variant="pills"
            value={draft.larger}
            onChange={(larger) => change({ larger })}
            options={sideOptions}
          />
        </div>
      )}
      {method && (
        <>
          <RadioSet<Comparison>
            legend="So which is greater?"
            variant="pills"
            value={draft.conclusion}
            onChange={(conclusion) => change({ conclusion })}
            options={sideOptions}
          />
          <CommitButton type="submit">Check my proof</CommitButton>
        </>
      )}
      <div role="status">
        {result && result !== 'empty' && result.kind === 'complete' && <Burst />}
        {result && (
          <p className={result !== 'empty' && result.kind === 'complete' ? 'notice proof-done' : 'notice'}>
            {result === 'empty' ? 'Fill in every step first.' : <MathText>{proofMessage(pair, method as Method, result)}</MathText>}
          </p>
        )}
      </div>
    </form>
  )
}
