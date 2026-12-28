// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { computeBuildId, releaseManifest } from '../scripts/build-id.mjs'
import { FACTS_VERSION } from '../src/domain/facts'
import { MODEL_FEEDBACK_APPROVED } from '../src/shared/release'
import { POLICY_VERSION } from '../server/judge'

test('the release file describes the code it ships with', () => {
  expect(releaseManifest()).toMatchObject({
    project: 'splitproof', buildId: computeBuildId(), schema: '0001_class_board.sql', judgePolicy: POLICY_VERSION,
    factsVersion: FACTS_VERSION, modelFeedbackApproved: MODEL_FEEDBACK_APPROVED,
  })
})

test('only the live site has model feedback, and a preview has no database or classes either', () => {
  const text = readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')
  const { env } = JSON.parse(text) as { env: { preview: unknown; production: { vars: { AI_ENABLED: string } } } }
  expect(env.production.vars.AI_ENABLED).toBe('true')
  expect(env.preview).toEqual({ d1_databases: [], vars: { CLASS_ENABLED: 'false', AI_ENABLED: 'false' } })
})
