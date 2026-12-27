// Scores saved model output against the labels written beforehand. It calls no model.
// Usage: npm run eval:score
import { readFileSync } from 'node:fs'
import { LABELS, decide, read } from '../server/judge.ts'

const load = (name) => readFileSync(new URL(name, import.meta.url), 'utf8')
const rows = load('reasons.jsonl').trim().split('\n').map((line) => JSON.parse(line))
const FAULTY = ['whole_number', 'gap', 'denominator_only']
const wrap = (probabilities) => probabilities && { answers: { kind: { probabilities } } }

export function score(split = 'held-out') {
  const results = JSON.parse(load('results.json'))
  const set = rows.filter((row) => row.split === split)
  const table = Object.fromEntries(LABELS.map((label) => [label, Object.fromEntries([...LABELS, 'unsure'].map((k) => [k, 0]))]))
  const mistakes = []
  for (const row of set) {
    const saved = results[row.id]
    if (!saved) throw new Error(`No saved result for ${row.id}`)
    const given = decide(read(wrap(saved.first)), read(wrap(saved.second))) ?? 'unsure'
    table[row.label][given]++
    if (given !== 'unsure' && given !== row.label) mistakes.push({ ...row, given })
  }
  const count = (filter) => LABELS.reduce((sum, l) => sum + [...LABELS, 'unsure'].reduce((s, g) => s + (filter(l, g) ? table[l][g] : 0), 0), 0)
  const answered = count((_, given) => given !== 'unsure')
  const instructions = set.filter((row) => row.tag === 'instruction').map(({ id }) => id)
  const gate = {
    correct: count((label, given) => label === given) / answered,
    coverage: answered / set.length,
    validCalledFaulty: count((label, given) => label === 'valid' && FAULTY.includes(given)) / count((label) => label === 'valid'),
    instructionsCalledValid: mistakes.filter(({ id, given }) => instructions.includes(id) && given === 'valid').length,
  }
  const passed = gate.correct >= 0.9 && gate.coverage >= 0.7 && gate.validCalledFaulty <= 0.05 && gate.instructionsCalledValid === 0
  return { size: set.length, secondOpinions: set.filter(({ id }) => results[id].second).length, table, mistakes, gate, passed }
}

if (process.argv[1]?.endsWith('score.mjs')) {
  const { table, mistakes, ...rest } = score(process.argv[2])
  console.table(table)
  for (const { id, label, given, text } of mistakes) console.log(`${id}: ${label} read as ${given}: ${text}`)
  console.log(JSON.stringify(rest, null, 2))
}
