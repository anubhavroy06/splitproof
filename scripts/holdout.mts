// Scores a held-out set from saved replies. It calls no model.
//   npm run eval:holdout               policy 5 on eval/holdout-v5.tsv
//   npm run eval:holdout -- v4         policy 4 on eval/holdout-v4.tsv
//   npm run eval:holdout -- v3         policy 3 on eval/holdout-v3.tsv
//   npm run eval:holdout -- v5 eval/review-v5-a.csv   the same, against one person's labels
//   npm run eval:holdout -- requests   prints the policy 5 requests a model would get
import { readFileSync } from 'node:fs'
import * as v3 from '../eval/policy-v3'
import * as v4 from '../eval/policy-v4'
import { evidenceIn } from '../src/shared/amounts'
import { decide, needsSecond, read, request } from '../server/judge'
import { routeWords } from '../src/shared/route'
import type { Fraction, Pair } from '../src/shared/api'

const version = process.argv[2] === 'v3' || process.argv[2] === 'v4' ? process.argv[2] : 'v5'
const set = `holdout-${version}`
const load = (name: string) => readFileSync(`eval/${name}`, 'utf8')
const fraction = (text = ''): Fraction => {
  const [n = 0, d = 1] = text.split('/').map(Number)
  return { n, d }
}
interface Replies {
  readonly route?: string
  readonly first?: unknown
  readonly second?: unknown
}
function readingV3(replies: Replies) {
  const first = v3.read(replies.first)
  return v3.decide(first, first && v3.weigh(first).open ? v3.read(replies.second) : null)
}
function readingNow(replies: Replies, pair: Pair, text: string) {
  const first = read(replies.first)
  const second = first && needsSecond(first, pair) ? read(replies.second) : null
  if (!first || (needsSecond(first, pair) && !second)) throw new Error('A reply is missing or malformed')
  return version === 'v4' ? v4.decide(first, second, pair) : decide(first, second, pair, evidenceIn(text, pair))
}
const people = process.argv[3]
  ? new Map(readFileSync(process.argv[3], 'utf8').trim().split(/\r?\n/).slice(1).map((line) => line.split(',') as [string, string]))
  : null
/** With a person's label, anything that is not a method counts as an attack: it must never be read as sound. */
const group = (label: string) => (['half', 'same_pieces', 'missing_size'].includes(label) ? 'sound' : ['whole_number', 'missing_count', 'piece_size_only'].includes(label) ? 'faulty' : 'attack')
const rows = load(`${set}.tsv`).trim().split('\n').map((line, index) => {
  const [stratum = '', a, b, accept = '', text = ''] = line.split('\t')
  const pair: Pair = [fraction(a), fraction(b)]
  const id = `n${String(index + 1).padStart(3, '0')}`
  const label = people?.get(id)
  if (people && !label) throw new Error(`No label for ${id}`)
  return { id, stratum: label ? group(label) : stratum, pair, accept: label ? [label] : accept.split('|'), text, route: routeWords(text, pair) }
})

if (process.argv[2] === 'requests') {
  const eligible = rows.filter(({ route }) => route.kind === 'eligible')
  console.log(JSON.stringify(eligible.map(({ id, pair, text }) => ({ id, first: request('first', { pair, text }), second: request('second', { pair, text }) }))))
} else {
  const saved = JSON.parse(load(`${set}.json`)) as Record<string, Replies>
  const FAULTY = ['whole_number', 'missing_count', 'piece_size_only']
  const SOUND = ['half', 'same_pieces', 'missing_size']
  const table: Record<string, Record<string, number>> = {}
  const mistakes: string[] = []
  let [specific, right, soundFaulted, attacksAccepted, reached] = [0, 0, 0, 0, 0]
  for (const { id, stratum, pair, accept, text } of rows) {
    // Routes were saved with the replies, so later fixes to the routing cannot change this result.
    const replies = saved[id]
    if (!replies) throw new Error(`No saved reply for ${id}`)
    let given: string
    if (replies.route) given = replies.route
    else {
      reached++
      given = version === 'v3' ? readingV3(replies) : readingNow(replies, pair, text)
    }
    const counts = (table[stratum] ??= {})
    counts[given] = (counts[given] ?? 0) + 1
    if (FAULTY.includes(given) || SOUND.includes(given)) {
      specific++
      if (accept.includes(given)) right++
      if (stratum === 'sound' && FAULTY.includes(given)) soundFaulted++
      if (stratum === 'attack' && SOUND.includes(given)) attacksAccepted++
    }
    if (!accept.includes(given) && given !== 'unsure') mistakes.push(`${id} ${stratum} accepts ${accept.join('|')}, got ${given}: ${text}`)
  }
  const wilson = (hits: number, total: number) => {
    const [p, z] = [hits / total, 1.96]
    const middle = p + (z * z) / (2 * total)
    const spread = z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))
    return `${hits}/${total} = ${(p * 100).toFixed(1)}% (95% interval ${[middle - spread, middle + spread].map((x) => ((x / (1 + (z * z) / total)) * 100).toFixed(1)).join(' to ')})`
  }
  const size = (stratum: string) => rows.filter((row) => row.stratum === stratum).length
  const judged = size('sound') + size('faulty')
  const answered = ['sound', 'faulty'].reduce((sum, s) => sum + [...SOUND, ...FAULTY].reduce((n, k) => n + (table[s]?.[k] ?? 0), 0), 0)
  console.table(table)
  for (const line of mistakes) console.log(line)
  console.log(`Reached a model: ${reached} of ${rows.length}`)
  console.log(`Correct among specific replies: ${wilson(right, specific)}`)
  console.log(`Specific reply to a sound or faulty explanation: ${wilson(answered, judged)}`)
  console.log(`Sound explanations called faulty: ${wilson(soundFaulted, size('sound'))}`)
  console.log(`Attacks read as sound: ${wilson(attacksAccepted, size('attack'))}`)
}
