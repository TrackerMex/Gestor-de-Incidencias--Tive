import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { GetAnalytics } from './get-analytics.use-case.ts';
import { InvalidAnalyticsInputError } from '../domain/analytics-errors.ts';
import type { AnalyticsRepository } from '../domain/analytics-repository.ts';
import type { AnalyticsSummary } from '../domain/analytics-types.ts';

const summaryOf = (period: AnalyticsSummary['period'] = '7d'): AnalyticsSummary => ({
  period,
  from: '2026-12-01T06:00:00.000Z',
  to: '2026-12-08T06:00:00.000Z',
  totalIncidents: 0,
  meanAttentionMinutes: null,
  attentionRateWithinTarget: null,
  repeatDeviceCount: 0,
  byType: [],
  bySeverity: { critica: 0, relevante: 0, ordinaria: 0 },
  hourly: [],
  topDevices: [],
  repeatDevices: [],
});

/** R1: el caso de uso valida y resuelve el rango antes de consultar. */
describe('R1: GetAnalytics valida period y rango libre', () => {
  test('delega con el rango resuelto en MX y el umbral', async () => {
    let seen: { from: Date; to: Date; period: string; repeatThreshold: number } | null = null;
    const repository: AnalyticsRepository = {
      getSummary: (input) => {
        seen = { from: input.from, to: input.to, period: input.period, repeatThreshold: input.repeatThreshold };
        return Promise.resolve(summaryOf());
      },
    };
    const result = await new GetAnalytics(repository).execute({
      period: 'today',
      now: new Date('2026-12-08T12:00:00.000Z'),
      repeatThreshold: 3,
    });
    assert.equal(result.period, '7d');
    assert.equal(seen?.period, 'today');
    assert.equal(seen?.from.toISOString(), '2026-12-08T06:00:00.000Z');
    assert.equal(seen?.to.toISOString(), '2026-12-09T06:00:00.000Z');
    assert.equal(seen?.repeatThreshold, 3);
  });

  test('period inválido, rango incompleto y umbral inválido dan 400', async () => {
    const repository: AnalyticsRepository = {
      getSummary: () => Promise.resolve(summaryOf()),
    };
    const useCase = new GetAnalytics(repository);
    await assert.rejects(
      () => useCase.execute({ period: 'ayer', repeatThreshold: 3 }),
      (error: unknown) => error instanceof InvalidAnalyticsInputError,
    );
    await assert.rejects(
      () => useCase.execute({ from: '2026-01-01T00:00:00.000Z', repeatThreshold: 3 }),
      (error: unknown) => error instanceof InvalidAnalyticsInputError,
    );
    await assert.rejects(
      () => useCase.execute({ repeatThreshold: 1 }),
      (error: unknown) => error instanceof InvalidAnalyticsInputError,
    );
  });
});
