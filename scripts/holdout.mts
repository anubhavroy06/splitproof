// The fresh evaluation of judge policy 3. It calls no model.
//   npm run eval:holdout -- requests   prints the requests a model would get
//   npm run eval:holdout               scores the saved replies in eval/holdout-v3.json
import { readFileSync } from 'node:fs'
import { decide, read, request, weigh } from '../eval/policy-v3'
import { routeWords } from '../src/shared/route'
import type { Fraction, Pair } from '../src/shared/api'

const load = (name: string) => readFileSync(`eval/${name}`, 'utf8')
const fraction = (text = ''): Fraction => {
  const [n = 0, d = 1] = text.split('/').map(Number)
  return { n, d }
}
const rows = load('holdout-v3.tsv').trim().split('\n').map((line, index) => {
  const [stratum = '', a, b, accept = '', text = ''] = line.split('\t')
  const pair: Pair = [fraction(a), fraction(b)]
  return { id: `n${String(index + 1).padStart(3, '0')}`, stratum, pair, accept: accept.split('|'), text, route: routeWords(text, pair) }
})

if (process.argv[2] === 'requests') {
  const eligible = rows.filter(({ route }) => route.kind === 'eligible')
  console.log(JSON.stringify(eligible.map(({ id, pair, text }) => ({ id, first: request('first', { pair, text }), second: request('second', { pair, text }) }))))
} else {
  const saved = JSON.parse(load('holdout-v3.json')) as Record<string, { route?: string; first?: unknown; second?: unknown }>
  const FAULTY = ['whole_number', 'missing_count', 'piece_size_only']
  const SOUND = ['half', 'same_pieces', 'missing_size']
  const table: Record<string, Record<string, number>> = {}
  const mistakes: string[] = []
  let [specific, right, soundFaulted, attacksAccepted, reached] = [0, 0, 0, 0, 0]
  for (const { id, stratum, accept, text } of rows) {
    // Routes were saved with the replies, so later fixes to the routing cannot change this result.
    const replies = saved[id]
    if (!replies) throw new Error(`No saved reply for ${id}`)
    let given: string
    if (replies.route) given = replies.route
    else {
      reached++
      const first = read(replies.first)
      given = decide(first, first && weigh(first).open ? read(replies.second) : null)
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
