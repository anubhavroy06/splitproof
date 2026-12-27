import { TRANSFER_ITEMS } from '../content/lesson'
import { presetFor } from '../content/class'
import { symbol } from '../content/words'
import type { Pair } from '../shared/api'
import { RadioSet } from '../ui/controls'
import { MathText } from '../ui/Fraction'
import { PairBuilder } from '../ui/PairBuilder'

const OTHER = 'other'
export const FIRST_PAIR: Pair = (TRANSFER_ITEMS[1] as (typeof TRANSFER_ITEMS)[number]).pair

export function PairChoice({ pair, onChange }: { pair: Pair; onChange: (pair: Pair) => void }) {
  const chosen = presetFor(pair)?.id ?? OTHER
  return (
    <>
      <RadioSet<string>
        legend="Which pair will the class compare?"
        variant="pills"
        value={chosen}
        onChange={(id) => onChange(TRANSFER_ITEMS.find((item) => item.id === id)?.pair ?? [{ n: 2, d: 3 }, { n: 3, d: 4 }])}
        options={[
          ...TRANSFER_ITEMS.map((item) => ({
            value: item.id as string,
            label: (
              <span>
                <MathText>{`${symbol(item.pair[0])} and ${symbol(item.pair[1])}`}</MathText>
              </span>
            ),
          })),
          { value: OTHER, label: 'My own pair' },
        ]}
      />
      {chosen === OTHER && (
        <>
          <PairBuilder pair={pair} onChange={onChange} />
          <p className="small">
            For your own pair, learners choose from general methods. A method can work here and still need care, so ask how it was used.
          </p>
        </>
      )}
    </>
  )
}
