import assert from 'node:assert/strict'

// Separate arithmetic: exact shares of 27,720 and string outcomes, with no imports from the app.
const forms = []
for (let d = 2; d <= 12; d++) for (let n = 1; n < d; n++) forms.push({ n, d, size: (n * 27720) / d })

const pick = (left, right, tie) => (left === right ? tie : left > right ? 'left' : 'right')
export const RULES = {
  size: (a, b) => pick(a.size, b.size, 'equal'),
  larger: (a, b) => (a.n > b.n && a.d > b.d ? 'left' : b.n > a.n && b.d > a.d ? 'right' : 'undecided'),
  gap: (a, b) => pick(a.n - a.d, b.n - b.d, 'equal'),
  bottom: (a, b) => pick(1 / a.d, 1 / b.d, 'undecided'),
}

/** Checks all four rules on every ordered pair and returns how each faulty rule fails. */
export function verifyRules(applyRule) {
  const failures = {}
  let pairs = 0
  for (const a of forms) {
    for (const b of forms) {
      pairs++
      const truth = RULES.size(a, b)
      for (const [id, rule] of Object.entries(RULES)) {
        const says = rule(a, b)
        assert.equal(applyRule(id, { n: a.n, d: a.d }, { n: b.n, d: b.d }), says, `${id} ${a.n}/${a.d} ${b.n}/${b.d}`)
        const count = (failures[id] ??= { opposite: 0, missedTies: 0 })
        if (says !== 'left' && says !== 'right') continue
        if (truth === 'equal') count.missedTies++
        else if (says !== truth) count.opposite++
      }
    }
  }
  assert.equal(pairs, 4356)
  return failures
}

/** Replays each lab from its published table and returns the outcome at every setting. */
export function labOutcomes() {
  const labs = {
    A: { rule: 'larger', steps: [5, 6, 7, 8, 9], pair: (k) => [[3, k], [2, 4]] },
    B: { rule: 'larger', steps: [8, 7, 6, 5, 4], pair: (k) => [[3, 5], [k, 10]] },
    C: { rule: 'gap', steps: [3, 4, 5, 6], pair: (k) => [[1, 2], [k, 8]] },
    D: { rule: 'bottom', steps: [1, 2, 3, 4, 5, 6], pair: (k) => [[1, 3], [k, 9]] },
  }
  const find = ([n, d]) => forms.find((form) => form.n === n && form.d === d)
  return Object.entries(labs).map(([id, { rule, steps, pair }]) => {
    let split = false
    return [
      id,
      steps.map((k) => {
        const [a, b] = pair(k).map(find)
        const truth = RULES.size(a, b)
        if (truth === 'equal') return [k, 'tie']
        const says = RULES[rule](a, b)
        if (says === truth || !['left', 'right'].includes(says)) return [k, 'agree']
        const outcome = split ? 'other' : 'minimal'
        split = true
        return [k, outcome]
      }),
    ]
  })
}

/** True when no single pair gives four different answers. */
export function noPairSeparatesAll() {
  return forms.every((a) => forms.every((b) => new Set(Object.values(RULES).map((rule) => rule(a, b))).size < 4))
}
