import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url))

const FILES = [
  '.node-version', '.npmrc', 'index.html', 'package.json', 'package-lock.json',
  'tsconfig.json', 'vite.config.ts', 'wrangler.jsonc', 'scripts/build-id.mjs',
]

export function listFiles(directory, base = directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? listFiles(path, base) : [relative(base, path).split(sep).join('/')]
  })
}

const git = (...args) => {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return null
  }
}
const constant = (path, pattern) => {
  const found = pattern.exec(readFileSync(join(root, path), 'utf8'))?.[1]
  if (!found) throw new Error(`Cannot find ${pattern} in ${path}`)
  return found
}

/** What this release is made of, in one public file. It holds no secret and no account detail. */
export function releaseManifest() {
  const source = createHash('sha256')
  for (const name of ['eval/reasons.jsonl', 'eval/results.json', 'eval/holdout-v3.tsv', 'eval/holdout-v3.json', 'eval/holdout-v4.tsv', 'eval/holdout-v4.json', 'eval/holdout-v5.tsv', 'eval/holdout-v5.json', ...['a', 'b', 'c', 'd'].map((who) => `eval/review-v5-${who}.csv`)]) source.update(readFileSync(join(root, name)))
  return {
    project: 'splitproof',
    buildId: computeBuildId(),
    commit: git('rev-parse', 'HEAD'),
    clean: git('status', '--porcelain') === '',
    schema: listFiles(join(root, 'migrations')).sort().at(-1),
    judgePolicy: Number(constant('server/judge.ts', /POLICY_VERSION = (\d+)/)),
    factsVersion: Number(constant('src/domain/facts.ts', /FACTS_VERSION = (\d+)/)),
    evaluation: source.digest('hex').slice(0, 16),
    modelFeedbackApproved: constant('src/shared/release.ts', /MODEL_FEEDBACK_APPROVED: boolean = (true|false)/) === 'true',
  }
}

/** Fingerprint of everything that can change the published bytes. Documentation is excluded. */
export function computeBuildId() {
  const inputs = [...FILES, ...['src', 'public', 'server', 'functions'].flatMap((dir) => listFiles(join(root, dir)).map((file) => `${dir}/${file}`))]
  const hash = createHash('sha256')
  for (const path of inputs.sort()) {
    const bytes = readFileSync(join(root, path))
    hash.update(`${path}\0${bytes.length}\0`).update(bytes)
  }
  return hash.digest('hex').slice(0, 16)
}
