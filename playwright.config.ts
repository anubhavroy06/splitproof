import { defineConfig, devices } from '@playwright/test'

const live = process.env.SPLITPROOF_LIVE === '1'
const baseURL = live ? process.env.BASE_URL : 'http://127.0.0.1:4173'
if (!baseURL) throw new Error('Live mode needs BASE_URL. Run npm run test:live.')

const desktop = { viewport: { width: 1440, height: 900 } }

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  forbidOnly: true,
  retries: 0,
  timeout: 60_000,
  workers: live ? 2 : undefined,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { baseURL, actionTimeout: 5_000, trace: 'off', serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...desktop } },
    { name: 'firefox', grep: /@essential/, use: { ...devices['Desktop Firefox'], ...desktop } },
    { name: 'webkit', grep: /@essential/, use: { ...devices['Desktop Safari'], ...desktop } },
    {
      name: 'phone',
      grep: /@essential|@layout/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
  ],
  webServer: live
    ? undefined
    : { command: 'npm run preview', url: 'http://127.0.0.1:4173', reuseExistingServer: false, timeout: 60_000 },
})
