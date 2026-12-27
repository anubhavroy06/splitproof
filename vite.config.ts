import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { computeBuildId } from './scripts/build-id.mjs'

const buildId = computeBuildId()

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'version-file',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: `${JSON.stringify({ project: 'splitproof', buildId })}\n` })
      },
    },
  ],
  define: { __BUILD_ID__: JSON.stringify(buildId) },
  build: { sourcemap: false, assetsInlineLimit: 0 },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
  },
})
