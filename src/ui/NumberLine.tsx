import type { Fraction } from '../domain/fractions'
import { compare } from '../domain/fractions'
import { symbol } from '../content/words'

const X0 = 10
const SPAN = 320
const LEFT_Y = 24
const RIGHT_Y = 82
const STRIP = 30
const LINE_Y = 158

export const positionOf = ({ n, d }: Fraction): number => X0 + (SPAN * n) / d

function Strip({ value, y, side }: { value: Fraction; y: number; side: 'left' | 'right' }) {
  const width = SPAN / value.d
  return (
    <g data-strip={side}>
      <text x={X0} y={y - 7} className="strip-label">
        {symbol(value)}
      </text>
      {Array.from({ length: value.d }, (_, i) => (
        <rect
          key={i}
          x={X0 + i * width}
          y={y}
          width={width}
          height={STRIP}
          className={i < value.n ? `part part-${side}` : 'part'}
        />
      ))}
    </g>
  )
}

/** Two unit strips and one 0 to 1 line on a shared scale. Callers supply the text equivalent. */
export function NumberLine({ left, right }: { left: Fraction; right: Fraction }) {
  const equal = compare(left, right) === 'equal'
  const xLeft = positionOf(left)
  const xRight = positionOf(right)
  const half = X0 + SPAN / 2
  return (
    <svg viewBox="0 0 340 196" className="number-line" aria-hidden="true" focusable="false">
      <text x={half} y={13} textAnchor="middle" className="tick-label">
        1/2
      </text>
      <Strip value={left} y={LEFT_Y} side="left" />
      <Strip value={right} y={RIGHT_Y} side="right" />
      <line x1={half} x2={half} y1={18} y2={RIGHT_Y + STRIP + 5} className="half-guide" />
      <line x1={X0} x2={X0 + SPAN} y1={LINE_Y} y2={LINE_Y} className="axis" />
      {[X0, half, X0 + SPAN].map((x) => (
        <line key={x} x1={x} x2={x} y1={LINE_Y - 7} y2={LINE_Y + 7} className="axis" />
      ))}
      <text x={X0} y={LINE_Y + 25} textAnchor="middle" className="tick-label">
        0
      </text>
      <text x={X0 + SPAN} y={LINE_Y + 25} textAnchor="middle" className="tick-label">
        1
      </text>
      {equal ? (
        <g data-marker="joint">
          <circle cx={xLeft} cy={LINE_Y} r={8} className="marker-joint" />
          <text x={xLeft} y={LINE_Y - 15} textAnchor="middle" className="marker-label">
            {symbol(left)} = {symbol(right)}
          </text>
        </g>
      ) : (
        <>
          <g data-marker="left">
            <path d={`M${xLeft} ${LINE_Y - 1}l-7 -11h14z`} className="marker-left" />
            <text x={xLeft} y={LINE_Y - 17} textAnchor="middle" className="marker-label">
              {symbol(left)}
            </text>
          </g>
          <g data-marker="right">
            <path d={`M${xRight} ${LINE_Y + 1}l-7 11h14z`} className="marker-right" />
            <text x={xRight} y={LINE_Y + 29} textAnchor="middle" className="marker-label">
              {symbol(right)}
            </text>
          </g>
        </>
      )}
    </svg>
  )
}
