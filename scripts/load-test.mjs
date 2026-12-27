// One invented class of 30 that joins and votes twice, then is deleted.
// Usage: node scripts/load-test.mjs https://<preview>.splitproof.pages.dev
const origin = new URL(process.argv[2] ?? '').origin
const SIZE = 30
const times = { join: [], state: [], response: [], teacher: [] }
let errors = 0

async function call(kind, method, path, key, body) {
  const started = performance.now()
  const response = await fetch(`${origin}/api/${path}`, {
    method,
    headers: {
      Origin: origin,
      ...(key ? { 'X-Class-Key': key } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  times[kind].push(performance.now() - started)
  if (!response.ok) {
    errors++
    console.error(kind, response.status, JSON.stringify(data))
  }
  return data
}

const pair = [{ n: 5, d: 8 }, { n: 4, d: 7 }]
const { code, key } = await call('teacher', 'POST', 'class', undefined, { pair })
try {
  const learners = await Promise.all(Array.from({ length: SIZE }, () => call('join', 'POST', `class/${code}/join`, undefined, {})))
  const counts = []
  for (const round of [1, 2]) {
    await Promise.all(learners.map(async (learner, i) => {
      await call('state', 'GET', `class/${code}/state`, learner.key)
      await call('response', 'POST', `class/${code}/response`, learner.key, {
        round, pick: i % 6 === 0 ? 'equal' : 'left', confidence: i % 2 ? 'sure' : 'unsure', reason: i % 3 ? 'units' : 'digits',
      })
    }))
    const shown = await call('teacher', 'POST', `class/${code}/round`, key, { action: 'show', round })
    counts.push(shown.results.at(-1).tallies.reduce((sum, { count }) => sum + count, 0))
    if (round === 1) await call('teacher', 'POST', `class/${code}/round`, key, { action: 'again', round })
  }
  if (counts.some((count) => count !== SIZE)) errors++
  console.log('Votes counted in each round:', counts.join(', '))
} finally {
  await call('teacher', 'DELETE', `class/${code}`, key)
}
for (const [kind, values] of Object.entries(times)) {
  const sorted = values.sort((a, b) => a - b)
  const at = (share) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))])
  console.log(`${kind}: ${sorted.length} requests, median ${at(0.5)} ms, 95th percentile ${at(0.95)} ms, slowest ${at(1)} ms`)
}
console.log(`Errors: ${errors}`)
process.exit(errors ? 1 : 0)
