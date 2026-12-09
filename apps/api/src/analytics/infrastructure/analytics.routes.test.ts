import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { createAnalyticsRoutes } from './analytics.routes.ts';
import type { AnalyticsRepository } from '@/analytics/domain/analytics-repository.ts';
import type { AnalyticsSummary } from '@/analytics/domain/analytics-types.ts';

const summaryOf = (): AnalyticsSummary => ({
  period: '7d',
  from: '2026-12-01T06:00:00.000Z',
  to: '2026-12-08T06:00:00.000Z',
  totalIncidents: 1,
  monitoredDeviceCount: 1,
  devicesWithIncidentsCount: 1,
  devicesWithoutIncidentsCount: 0,
  meanAttentionMinutes: 20,
  attentionRateWithinTarget: 100,
  repeatDeviceCount: 0,
  byType: [{ alertType: 'TEMP_HIGH', label: 'Temperatura alta', count: 1 }],
  bySeverity: { critica: 1, relevante: 0, ordinaria: 0 },
  hourly: [{ hour: '2026-12-01T00:00:00.000Z', label: '2026-11-30 18:00', count: 1 }],
  topDevices: [{ deviceId: 'dev-1', alertType: 'TEMP_HIGH', count: 1, lastOpenedAt: '2026-12-01T10:00:00.000Z' }],
  repeatDevices: [],
});

const appWith = (repository: AnalyticsRepository): Hono =>
  new Hono().route('/api/analytics', createAnalyticsRoutes({ repository, repeatThreshold: 3 }));

/** R1: `GET /api/analytics` público, valida y nunca expone datos privados. */
describe('R1: el endpoint valida period y rango sin sesión ni secretos', () => {
  test('200 con el resumen y sin observaciones, autores ni auditoría', async () => {
    const app = appWith({ getSummary: () => Promise.resolve(summaryOf()) });
    const res = await app.request('/api/analytics?period=7d');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control') ?? '', /no-store/);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body['totalIncidents'], 1);
    const text = JSON.stringify(body).toLowerCase();
    for (const secret of [
      'observation',
      'closingnotes',
      'nota',
      'actor',
      'email',
      'password',
      'audit_log',
      'auditlog',
    ]) {
      assert.ok(!text.includes(secret), `fuga: ${secret}`);
    }
  });

  test('400 ante period inválido, rango incompleto, invertido o mayor de 90 días', async () => {
    const app = appWith({ getSummary: () => Promise.resolve(summaryOf()) });
    for (const query of [
      'period=ayer',
      'from=2026-01-01T00:00:00.000Z',
      'to=2026-01-01T00:00:00.000Z',
      'from=2026-01-02T00:00:00.000Z&to=2026-01-01T00:00:00.000Z',
      'from=2026-01-01T00:00:00.000Z&to=2026-04-02T00:00:01.000Z',
      'from=no-fecha&to=2026-01-01T00:00:00.000Z',
    ]) {
      const res = await app.request(`/api/analytics?${query}`);
      assert.equal(res.status, 400, query);
      assert.deepEqual(await res.json(), { code: 'invalid_request' });
    }
  });

  test('el rango libre se acepta y el fallo interno es 503 sin detalles', async () => {
    const app = appWith({ getSummary: () => Promise.resolve(summaryOf()) });
    const ok = await app.request('/api/analytics?from=2026-01-01T00:00:00.000Z&to=2026-01-10T00:00:00.000Z');
    assert.equal(ok.status, 200);
    const failing = appWith({ getSummary: () => Promise.reject(new Error('SECRETO-CAIDA-xyz')) });
    const res = await failing.request('/api/analytics');
    assert.equal(res.status, 503);
    const body = (await res.text()) as string;
    assert.deepEqual(JSON.parse(body), { code: 'unavailable' });
    assert.equal(body.includes('SECRETO-CAIDA-xyz'), false);
  });
});
