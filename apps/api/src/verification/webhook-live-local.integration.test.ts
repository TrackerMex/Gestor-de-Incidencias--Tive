import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exerciseLocalWebhook } from './webhook-live-local.ts';

test('R1/R2: HTTP local y Postgres con los tres ejemplos firmados y dos controles 401', async () => {
  const result = await exerciseLocalWebhook(process.env.TIVE_WEBHOOK_SECRET || 'local-fallback-only-for-ci');
  assert.deepEqual(result, { accepted: [200, 200, 200], rejected: [401, 401] });
});
