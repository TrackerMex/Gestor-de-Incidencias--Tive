import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { createWebhookStatusRoutes } from './webhook-status.routes.ts';

const view = {
  status: 'silent' as const,
  lastWebhookAt: '2026-12-08T00:00:00.000Z',
  ageSeconds: 1200,
  evaluatedAt: '2026-12-08T00:20:00.000Z',
  silenceThresholdSeconds: 900,
};

/** R9: `GET /api/dashboard/webhook-status` público, sin Tive ni rondas. */
describe('R9: el estado público responde sin sesión', () => {
  test('200 con el contrato exacto y sin cabeceras de caché privada', async () => {
    const app = new Hono().route(
      '/api/dashboard/webhook-status',
      createWebhookStatusRoutes({
        status: () => Promise.resolve(view),
        now: () => new Date('2026-12-08T00:20:00.000Z'),
        silenceThresholdSeconds: 900,
      }),
    );
    const res = await app.request('/api/dashboard/webhook-status');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), view);
  });

  test('sin evaluación o con fallo de lectura responde 503 unknown con nulos', async () => {
    for (const status of [() => Promise.resolve(null), () => Promise.reject(new Error('base caída'))]) {
      const app = new Hono().route(
        '/api/dashboard/webhook-status',
        createWebhookStatusRoutes({
          status,
          now: () => new Date('2026-12-08T00:20:00.000Z'),
          silenceThresholdSeconds: 900,
        }),
      );
      const res = await app.request('/api/dashboard/webhook-status');
      assert.equal(res.status, 503);
      assert.deepEqual(await res.json(), {
        status: 'unknown',
        lastWebhookAt: null,
        ageSeconds: null,
        evaluatedAt: '2026-12-08T00:20:00.000Z',
        silenceThresholdSeconds: 900,
      });
    }
  });
});
