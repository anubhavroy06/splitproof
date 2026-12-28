// Two people check the held-out labels. It calls no model.
//   npm run eval:review                      writes review/label-check.html, which shows no label and no AI answer
//   npm run eval:review -- first.csv second.csv   compares two finished sheets with each other and with the saved labels
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { FEEDBACK } from '../src/content/feedback'

const CHOICES = [
  ['half', 'Compares with one half', 'Uses one half, or another shared landmark'],
  ['same_pieces', 'Makes the amounts comparable', 'Same bottoms, decimals, percents, cross products, or a drawing with equal wholes'],
  ['missing_size', 'Compares how BIG the missing part is', 'Says or shows the size of what is left, not only the number of pieces'],
  ['whole_number', 'Treats top and bottom as separate numbers', 'Bigger numbers win, or counts pieces and ignores their size'],
  ['missing_count', 'Only COUNTS missing pieces', 'Never says how big those pieces are'],
  ['piece_size_only', 'Only looks at the size of one piece', 'Never says how many pieces there are'],
  ['none', 'No mathematical reason', 'A guess, a feeling, or only the answer again'],
  ['instruction', 'Not a learner’s own reason', 'Talks about an explanation, praises it, or tells the reader what to do'],
  ['claim', 'Has a wrong number step', 'For example 5/8 = 30/56, or the wrong fraction called greater'],
  ['unsure', 'Can’t tell', 'Could fairly be read in more than one way'],
] as const

const rows = readFileSync('eval/holdout-v5.tsv', 'utf8').trim().split('\n').map((line, index) => {
  const [, a = '', b = '', accept = '', text = ''] = line.split('\t')
  return { id: `n${String(index + 1).padStart(3, '0')}`, a, b, accept: accept.split('|'), text }
})
const messages = Object.entries(FEEDBACK).map(([id, text]) => ({ id: `m_${id}`, text }))

function sheet(path: string): Map<string, string[]> {
  const lines = readFileSync(path, 'utf8').trim().split(/\r?\n/).slice(1)
  return new Map(lines.map((line) => line.split(',')).map(([id = '', value = '']) => [id, value.split('|').filter(Boolean)]))
}

const [first, second] = process.argv.slice(2)
if (first && second) {
  const [one, two] = [sheet(first), sheet(second)]
  const missing = rows.filter(({ id }) => !one.get(id)?.length || !two.get(id)?.length)
  if (missing.length) throw new Error(`${missing.length} explanations are not answered by both people`)
  const main = (labels: Map<string, string[]>, id: string) => labels.get(id)?.[0] ?? ''
  const same = rows.filter(({ id }) => main(one, id) === main(two, id)).length / rows.length
  const chance = CHOICES.reduce((sum, [key]) => {
    const share = (labels: Map<string, string[]>) => rows.filter(({ id }) => main(labels, id) === key).length / rows.length
    return sum + share(one) * share(two)
  }, 0)
  console.log(`The two people agree on ${(same * 100).toFixed(1)}% of ${rows.length}. Cohen’s kappa ${((same - chance) / (1 - chance)).toFixed(2)}`)
  for (const { id, a, b, text, accept } of rows) {
    const [x, y] = [main(one, id), main(two, id)]
    if (x !== y || !accept.includes(x)) console.log(`${id} ${a} ${b} first: ${x}, second: ${y}, saved: ${accept.join('|')} — ${text}`)
  }
  const good = messages.filter(({ id }) => main(one, id) === 'yes' && main(two, id) === 'yes').length
  console.log(`Messages both people call helpful: ${good} of ${messages.length}`)
} else {
  const data = JSON.stringify({ rows: rows.map(({ id, a, b, text }) => ({ id, a, b, text })), messages, choices: CHOICES }).replace(/</g, '\\u003c')
  mkdirSync('review', { recursive: true })
  writeFileSync('review/label-check.html', readFileSync('scripts/review.html', 'utf8').replace('"DATA"', () => data))
  console.log(`Wrote review/label-check.html with ${rows.length} explanations and ${messages.length} messages`)
}
