import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { computeBuildId, root } from './build-id.mjs'

const { origin } = JSON.parse(readFileSync(join(root, 'deployment.json'), 'utf8'))
const url = new URL(origin)
if (url.protocol !== 'https:' || !/^splitproof[a-z0-9-]*\.pages\.dev$/.test(url.hostname) || url.origin !== origin) {
  throw new Error('deployment.json must hold the exact production origin')
}

const release = await fetch(`${origin}/version.json`, { redirect: 'error', cache: 'no-store' })
if (!release.ok) throw new Error(`version.json returned ${release.status}`)
const { buildId } = await release.json()
const expected = computeBuildId()
if (buildId !== expected) throw new Error(`Live build is ${buildId}, but this source is ${expected}`)

const { status } = spawnSync('npx', ['playwright', 'test', '--config', 'playwright.config.ts', ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, SPLITPROOF_LIVE: '1', BASE_URL: origin, EXPECTED_BUILD_ID: expected },
})
process.exit(status ?? 1)
