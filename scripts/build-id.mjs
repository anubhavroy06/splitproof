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
