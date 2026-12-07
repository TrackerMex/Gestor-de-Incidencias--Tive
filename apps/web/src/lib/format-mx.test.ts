import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { MX_LABEL, MX_ZONE, formatMxDate, formatMxDateTime } from './format-mx.ts';

/** R7/R8: la presentación usa America/Mexico_City con el formato pactado. */
describe('R7/R8: fechas visibles en America/Mexico_City', () => {
  test('la zona es America/Mexico_City con indicación visible', () => {
    assert.equal(MX_ZONE, 'America/Mexico_City');
    assert.equal(MX_LABEL, 'Hora de México');
  });

  test('un instante UTC cuya fecha local es el día anterior', () => {
    assert.equal(formatMxDate('2026-12-01T05:30:00.000Z'), '2026-11-30');
    assert.equal(formatMxDateTime('2026-12-01T05:30:00.000Z'), '2026-11-30 23:30:00');
  });

  test('tooltip y resumen con YYYY-MM-DD HH:mm:ss en México', () => {
    assert.equal(formatMxDateTime('2026-12-01T12:00:00.000Z'), '2026-12-01 06:00:00');
    assert.match(formatMxDateTime('2026-12-02T06:00:00.000Z'), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });
});
