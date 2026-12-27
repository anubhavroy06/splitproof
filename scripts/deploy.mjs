import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { computeBuildId, root } from './build-id.mjs'

const run = (command, args) => execFileSync(command, args, { cwd: root, stdio: 'inherit' })
const read = (command, args) => execFileSync(command, args, { cwd: root, encoding: 'utf8' }).trim()

if (!process.env.CLOUDFLARE_ACCOUNT_ID) throw new Error('Set CLOUDFLARE_ACCOUNT_ID so the target account is explicit')
if (read('git', ['status', '--porcelain'])) throw new Error('Commit or stash changes before releasing')

const { project } = JSON.parse(readFileSync(join(root, 'deployment.json'), 'utf8'))
run('npm', ['run', 'verify'])
run('npm', ['run', 'test:e2e'])

const { buildId } = JSON.parse(readFileSync(join(root, 'dist/version.json'), 'utf8'))
if (buildId !== computeBuildId()) throw new Error('dist does not match this source')

const commit = read('git', ['rev-parse', 'HEAD'])
run('npx', ['wrangler', 'pages', 'deploy', 'dist', '--project-name', project, '--branch', 'main', '--commit-hash', commit])
console.log('Published. Run npm run test:live next.')
