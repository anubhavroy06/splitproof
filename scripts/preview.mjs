import { execFileSync, spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { root } from './build-id.mjs'

// Every preview starts with an empty local database, so limits from an earlier run never carry over.
const state = join(root, '.wrangler/preview')
rmSync(state, { recursive: true, force: true })
const options = { cwd: root, stdio: 'inherit' }
execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'splitproof', '--local', '--persist-to', state], options)
const server = spawn('npx', [
  'wrangler', 'pages', 'dev', '--port', '4173', '--ip', '127.0.0.1', '--persist-to', state,
  '--binding', 'HASH_SECRET=for-local-tests-only',
], options)
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
