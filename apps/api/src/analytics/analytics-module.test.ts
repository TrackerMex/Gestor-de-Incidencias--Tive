import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { GetAnalytics } from './application/get-analytics.use-case.ts';
import { resolveAnalyticsRange } from './domain/analytics-period.ts';
import { InvalidAnalyticsInputError } from './domain/analytics-errors.ts';

/** R10: el módulo analytics expone dominio, aplicación y puerto sin capas rotas. */
describe('R10: presencia del módulo analytics', () => {
  test('tipos, errores, periodo y caso de uso existen y colaboran', async () => {
    assert.equal(typeof GetAnalytics, 'function');
    assert.equal(typeof resolveAnalyticsRange, 'function');
    assert.equal(new InvalidAnalyticsInputError('x').name, 'InvalidAnalyticsInputError');
    const range = resolveAnalyticsRange({ period: '7d', now: new Date('2026-12-08T12:00:00.000Z') });
    assert.ok(range.from.getTime() < range.to.getTime());
  });
});
