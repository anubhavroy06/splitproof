import { Fragment } from 'react'
import type { Fraction as FractionValue } from '../domain/fractions'
import { fractionName } from '../content/words'

export function Fraction({ value, size = 'inline' }: { value: FractionValue; size?: 'inline' | 'medium' | 'large' }) {
  return (
    <span className={`fraction fraction-${size}`}>
      <span className="sr-only">{fractionName(value)}</span>
      <span className="fraction-stack" aria-hidden="true">
        <span>{value.n}</span>
        <span className="fraction-bar" />
        <span>{value.d}</span>
      </span>
    </span>
  )
}

/** Renders a/b inside plain copy as a stacked fraction with a spoken name. */
export function MathText({ children }: { children: string }) {
  return children.split(/(\d+\/\d+)/).map((part, index) => {
    const match = /^(\d+)\/(\d+)$/.exec(part)
    if (!match) return <Fragment key={index}>{part}</Fragment>
    return <Fraction key={index} value={{ n: Number(match[1]), d: Number(match[2]) }} />
  })
}
