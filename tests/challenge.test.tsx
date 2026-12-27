import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { parseRoute } from '../src/App'
import { breaksRule, challengeHash, parseChallenge } from '../src/domain/challenge'
import type { FaultyRule } from '../src/domain/fractions'
import { MathText } from '../src/ui/Fraction'
import { spokenText } from '../src/ui/ReadAloud'

describe('challenge links', () => {
  it('reads the documented link', () => {
    expect(parseChallenge('#challenge=gap.1-2.5-8')).toEqual({ rule: 'gap', pair: [{ n: 1, d: 2 }, { n: 5, d: 8 }] })
    expect(parseRoute('#challenge=gap.1-2.5-8')).toBe('challenge')
    expect(parseRoute('#challenge')).toBe('challenge')
  })
  it.each([
    'size.1-2.5-8', 'toString.1-2.5-8', 'gap.0-2.5-8', 'gap.2-2.5-8', 'gap.1-2.5-13', 'gap.01-2.5-8', 'gap.1.5-2.5-8', 'gap.-1-2.5-8', 'gap.1-2', 'gap.1-2.5-8.3-4',
    'gap.1-2.5-8&text=hi', 'gap.1-2.5-8 ', 'gap.1-2.5-8\n', 'GAP.1-2.5-8', 'gap.1/2.5/8', '%67ap.1-2.5-8', 'gap.１-2.5-8', 'gap.1-2.3-8', 'larger.1-2.1-3', '',
  ])('sends %j to the recovery screen', (tail) => {
    expect(parseChallenge(`#challenge=${tail}`)).toBeNull()
    expect(parseRoute(`#challenge=${tail}`)).toBe('unknown')
  })
  it('round-trips every pair that breaks a rule, and refuses the rest', () => {
    let kept = 0
    for (const rule of ['larger', 'gap', 'bottom'] as FaultyRule[])
      for (let b = 2; b <= 12; b++) for (let a = 1; a < b; a++) for (let d = 2; d <= 12; d++) for (let c = 1; c < d; c++) {
        const challenge = { rule, pair: [{ n: a, d: b }, { n: c, d }] as const }
        const works = breaksRule(rule, challenge.pair)
        const read = parseChallenge(challengeHash(challenge))
        if (works ? JSON.stringify(read) !== JSON.stringify(challenge) : read !== null) throw new Error(challengeHash(challenge))
        kept += Number(works)
      }
    expect(kept).toBeGreaterThan(500)
  })
})

describe('read aloud', () => {
  it('speaks fractions by name and skips controls and hidden parts', () => {
    const { container } = render(
      <div>
        <h1>Which is greater?</h1>
        <p><MathText>3/5 is more than 2/4.</MathText></p>
        <button>Lock in</button><svg><text>9/9</text></svg><textarea defaultValue="private words" />
        <details><summary>More</summary><p>closed</p></details>
      </div>,
    )
    expect(spokenText(container)).toEqual(['Which is greater?', 'three fifths is more than two fourths.', 'More'])
  })
})
