// Counts the state reads of a simulated class. It makes no request.
// Usage: node scripts/poll-model.mjs
const LEARNERS = 30
const MINUTES = 20
let seed = 1
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647

/** Two votes: eight minutes open, two minutes of results, eight open, two of results. */
const status = (second) => (second % 600 < 480 ? 'open' : 'shown')

function reads(delay, answering) {
  let count = 0
  for (let at = 0; at < MINUTES * 60; at += delay(status(at)) * (1 + random() / 4)) if (!answering(at)) count++
  return count
}
const never = () => false
const learners = (answering) => Array.from({ length: LEARNERS }, () => reads(() => 12, answering)).reduce((sum, n) => sum + n, 0)
const teacher = reads((now) => (now === 'open' ? 5 : 20), never)
const before = (LEARNERS + 1) * ((MINUTES * 60) / 5)
const report = (name, after) => console.log(`${name}: ${after} reads, ${Math.round((1 - after / before) * 100)}% fewer than ${before}`)
report('Every learner waiting the whole time', teacher + learners(never))
report('Learners answering for the first two minutes of each vote', teacher + learners((at) => at % 600 < 120))
