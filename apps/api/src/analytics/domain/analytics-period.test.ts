import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAnalyticsRange } from './analytics-period.ts';
import { InvalidAnalyticsInputError } from './analytics-errors.ts';

/** R1: periodos fijos y rango libre con límites en `America/Mexico_City`. */
describe('R1: los límites de periodo se calculan en hora de México', () => {
  test('today cubre el día civil MX aunque sea otro día en UTC', () => {
    // 2026-12-01 05:30 UTC = 2026-11-30 23:30 MX: el "hoy" MX es el 30.
    const range = resolveAnalyticsRange({ now: new Date('2026-12-01T05:30:00.000Z') });
    assert.equal(range.period, '7d');
    assert.equal(range.from.toISOString(), '2026-11-24T06:00:00.000Z');
    assert.equal(range.to.toISOString(), '2026-12-01T06:00:00.000Z');
  });

  test('period explícito today/7d/30d y defecto 7d', () => {
    const now = new Date('2026-12-08T12:00:00.000Z');
    assert.deepEqual(
      [
        resolveAnalyticsRange({ period: 'today', now }).from.toISOString(),
        resolveAnalyticsRange({ period: 'today', now }).to.toISOString(),
      ],
      ['2026-12-08T06:00:00.000Z', '2026-12-09T06:00:00.000Z'],
    );
    assert.equal(resolveAnalyticsRange({ period: '30d', now }).from.toISOString(), '2026-11-09T06:00:00.000Z');
    assert.equal(resolveAnalyticsRange({ now }).period, '7d');
  });

  test('días de 23 h y 25 h en transiciones de horario', () => {
    // Primavera 2021 (CDMX adelantó): el 4 de abril duró 23 h.
    const spring = resolveAnalyticsRange({ period: 'today', now: new Date('2021-04-04T12:00:00.000Z') });
    assert.equal(spring.from.toISOString(), '2021-04-04T06:00:00.000Z');
    assert.equal(spring.to.toISOString(), '2021-04-05T05:00:00.000Z');
    assert.equal(spring.to.getTime() - spring.from.getTime(), 23 * 3600_000);
    // Otoño 2021 (CDMX atrasó): el 31 de octubre duró 25 h.
    const fall = resolveAnalyticsRange({ period: 'today', now: new Date('2021-10-31T12:00:00.000Z') });
    assert.equal(fall.from.toISOString(), '2021-10-31T05:00:00.000Z');
    assert.equal(fall.to.toISOString(), '2021-11-01T06:00:00.000Z');
    assert.equal(fall.to.getTime() - fall.from.getTime(), 25 * 3600_000);
  });

  test('rango libre válido y límites de 90 días', () => {
    const range = resolveAnalyticsRange({ from: '2026-01-01T00:00:00.000Z', to: '2026-01-10T00:00:00.000Z' });
    assert.equal(range.period, 'custom');
    assert.equal(range.from.toISOString(), '2026-01-01T00:00:00.000Z');
    assert.throws(
      () => resolveAnalyticsRange({ period: 'semana' }),
      (error: unknown) => error instanceof InvalidAnalyticsInputError,
    );
    assert.throws(
      () => resolveAnalyticsRange({ from: '2026-01-01T00:00:00.000Z' }),
      (error: unknown) => error instanceof InvalidAnalyticsInputError,
    );
    assert.throws(
      () => resolveAnalyticsRange({ from: '2026-01-02T00:00:00.000Z', to: '2026-01-01T00:00:00.000Z' }),
      (error: unknown) => error instanceof InvalidAnalyticsInputError,
    );
    assert.throws(
      () => resolveAnalyticsRange({ from: '2026-01-01T00:00:00.000Z', to: '2026-04-02T00:00:01.000Z' }),
      (error: unknown) => error instanceof InvalidAnalyticsInputError,
    );
    assert.throws(
      () => resolveAnalyticsRange({ from: 'no-fecha', to: '2026-01-01T00:00:00.000Z' }),
      (error: unknown) => error instanceof InvalidAnalyticsInputError,
    );
  });
});
