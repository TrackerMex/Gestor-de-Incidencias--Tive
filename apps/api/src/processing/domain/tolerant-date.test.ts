import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTolerantDate } from './tolerant-date.ts';

describe('R5: el parser acepta epoch, ISO con o sin zona y fechas extremas', () => {
  test('enteros de 13 dígitos son ms y de 10 dígitos son segundos', () => {
    assert.equal(parseTolerantDate(1700000000000)?.toISOString(), '2023-11-14T22:13:20.000Z');
    assert.equal(parseTolerantDate(1700000000)?.toISOString(), '2023-11-14T22:13:20.000Z');
    assert.equal(parseTolerantDate('1700000000000')?.toISOString(), '2023-11-14T22:13:20.000Z');
  });

  test('ISO con Z, con +00:00 y sin zona (asume UTC)', () => {
    assert.equal(parseTolerantDate('2026-12-01T10:00:00Z')?.toISOString(), '2026-12-01T10:00:00.000Z');
    assert.equal(parseTolerantDate('2026-12-01T10:00:00+00:00')?.toISOString(), '2026-12-01T10:00:00.000Z');
    assert.equal(parseTolerantDate('2026-12-01T10:00:00')?.toISOString(), '2026-12-01T10:00:00.000Z');
    assert.equal(parseTolerantDate('2026-12-01 10:00:00')?.toISOString(), '2026-12-01T10:00:00.000Z');
  });

  test('fracciones largas y fechas extremas no rompen', () => {
    assert.equal(parseTolerantDate('2026-12-01T10:00:00.1234567Z')?.toISOString(), '2026-12-01T10:00:00.123Z');
    assert.equal(parseTolerantDate('0001-01-01T00:00:00')?.getUTCFullYear(), 1);
    assert.equal(parseTolerantDate('1970-01-01T00:00:00Z')?.toISOString(), '1970-01-01T00:00:00.000Z');
    assert.equal(parseTolerantDate('1970-01-01T00:00:00+00:00')?.toISOString(), '1970-01-01T00:00:00.000Z');
  });

  test('lo no parseable es null y nunca lanza', () => {
    for (const bad of ['', '   ', 'ayer', '2026-13-40', NaN, Infinity, 12, '12', null, undefined, {}, []]) {
      assert.equal(parseTolerantDate(bad), null, `debió ser null: ${JSON.stringify(bad)}`);
    }
  });
});
