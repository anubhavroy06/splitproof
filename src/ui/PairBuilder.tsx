import type { Fraction, Side } from '../domain/fractions'

export const MAX_BOTTOM = 12
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

function FractionPicker(props: { side: Side; value: Fraction; onChange: (value: Fraction) => void }) {
  const { side, value, onChange } = props
  const name = side === 'left' ? 'Left' : 'Right'
  return (
    <div className={`picker picker-${side}`} role="group" aria-label={`${name} fraction`}>
      <select
        aria-label={`${name} top number`}
        value={value.n}
        onChange={(event) => onChange({ ...value, n: Number(event.target.value) })}
      >
        {range(1, value.d - 1).map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      <span className="picker-bar" aria-hidden="true" />
      <select
        aria-label={`${name} bottom number`}
        value={value.d}
        onChange={(event) => {
          const d = Number(event.target.value)
          onChange({ n: Math.min(value.n, d - 1), d })
        }}
      >
        {range(2, MAX_BOTTOM).map((d) => (
          <option key={d}>{d}</option>
        ))}
      </select>
    </div>
  )
}

/** Builds any pair the exact arithmetic accepts. The top number always stays below the bottom number. */
export function PairBuilder(props: {
  pair: readonly [Fraction, Fraction]
  onChange: (pair: readonly [Fraction, Fraction]) => void
}) {
  const [left, right] = props.pair
  return (
    <div className="pair-builder">
      <FractionPicker side="left" value={left} onChange={(value) => props.onChange([value, right])} />
      <span className="bench-versus">and</span>
      <FractionPicker side="right" value={right} onChange={(value) => props.onChange([left, value])} />
    </div>
  )
}
