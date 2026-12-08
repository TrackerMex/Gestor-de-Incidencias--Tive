import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMxDateTime, mexicoMidnightUtc } from './mexico-time.ts';

/** R2/R4: medianoche e impresión en `America/Mexico_City`. */
describe('R2: la hora de México fija el turno y el formato', () => {
  test('medianoche MX como instante UTC en invierno y verano', () => {
    assert.deepEqual(mexicoMidnightUtc(new Date('2026-01-15T12:00:00.000Z')), new Date('2026-01-15T06:00:00.000Z'));
    assert.deepEqual(mexicoMidnightUtc(new Date('2026-07-15T12:00:00.000Z')), new Date('2026-07-15T06:00:00.000Z'));
    assert.deepEqual(mexicoMidnightUtc(new Date('2026-12-08T05:59:59.000Z')), new Date('2026-12-07T06:00:00.000Z'));
    assert.deepEqual(mexicoMidnightUtc(new Date('2026-12-08T06:00:00.000Z')), new Date('2026-12-08T06:00:00.000Z'));
  });

  test('formatea fechas en hora de México', () => {
    assert.equal(formatMxDateTime(new Date('2026-12-01T10:00:00.000Z')), '2026-12-01 04:00:00');
    assert.equal(formatMxDateTime('2026-12-08T00:00:00.000Z'), '2026-12-07 18:00:00');
  });
});
