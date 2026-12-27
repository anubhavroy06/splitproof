import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode, type RefObject } from 'react'
import type { Comparison, Fraction as FractionValue } from '../domain/fractions'
import type { Confidence } from '../domain/lesson'
import { CONFIDENCE_LABELS } from '../content/lesson'
import { Fraction } from './Fraction'

/** Ignores the second click of a double-click, which could land on a newly shown button. */
export function CommitButton({ onClick, className = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className={className}
      onClick={(event) => {
        if (event.detail > 1) {
          event.preventDefault()
          return
        }
        onClick?.(event)
      }}
    />
  )
}

interface Option<T extends string> {
  readonly value: T
  readonly label: ReactNode
}

export function RadioSet<T extends string>(props: {
  legend: ReactNode
  options: readonly Option<T>[]
  value: T | null
  onChange: (value: T) => void
  variant: 'cards' | 'pills' | 'list'
  error?: string | null
}) {
  const name = useId()
  const errorId = `${name}-error`
  return (
    <fieldset
      className={`radio-set radio-${props.variant}`}
      aria-describedby={props.error ? errorId : undefined}
      aria-invalid={props.error ? true : undefined}
      role="radiogroup"
    >
      <legend>{props.legend}</legend>
      <div className="radio-options">
        {props.options.map((option) => (
          <label key={option.value} className="radio-option">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={props.value === option.value}
              onChange={() => props.onChange(option.value)}
            />
            <span className="radio-face">{option.label}</span>
          </label>
        ))}
      </div>
      {props.error && (
        <p id={errorId} className="error" role="alert">
          {props.error}
        </p>
      )}
    </fieldset>
  )
}

export function ComparisonChoice(props: {
  legend: ReactNode
  pair: readonly [FractionValue, FractionValue]
  value: Comparison | null
  onChange: (value: Comparison) => void
  error?: string | null
}) {
  return (
    <RadioSet<Comparison>
      {...props}
      variant="cards"
      options={[
        { value: 'left', label: <Fraction value={props.pair[0]} size="large" /> },
        { value: 'equal', label: <span className="equal-label">Equal</span> },
        { value: 'right', label: <Fraction value={props.pair[1]} size="large" /> },
      ]}
    />
  )
}

export function ConfidenceChoice(props: {
  value: Confidence | null
  onChange: (value: Confidence) => void
  error?: string | null
}) {
  return (
    <RadioSet<Confidence>
      {...props}
      legend="How sure are you?"
      variant="pills"
      options={(['guessing', 'unsure', 'sure'] as const).map((value) => ({ value, label: CONFIDENCE_LABELS[value] }))}
    />
  )
}

/** Moves focus to the target whenever the key changes, but not on first render. */
export function useFocusOnChange(target: RefObject<HTMLElement | null>, key: unknown): void {
  const previous = useRef(key)
  useEffect(() => {
    if (Object.is(previous.current, key)) return
    previous.current = key
    const element = target.current
    if (!element) return
    element.focus({ preventScroll: true })
    const { top } = element.getBoundingClientRect()
    if (top < 0 || top > window.innerHeight * 0.4) element.scrollIntoView?.({ block: 'start' })
  }, [key, target])
}
