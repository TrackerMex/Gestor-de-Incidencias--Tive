import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeCursor, encodeCursor, filterFingerprint } from '@/dashboard/domain/dashboard-cursor.ts';
import type { IncidentFilters } from '@/dashboard/domain/dashboard-types.ts';

const filters = (overrides: Partial<IncidentFilters> = {}): IncidentFilters => ({
  status: 'all',
  alertType: null,
  severity: null,
  deviceId: null,
  shipmentId: null,
  from: null,
  to: null,
  q: null,
  view: 'all',
  actorUserId: null,
  ...overrides,
});

describe('R1: cursor opaco ligado al conjunto de filtros', () => {
  test('codifica y decodifica con la huella del filtro vigente', () => {
    const fh = filterFingerprint(filters());
    const cursor = encodeCursor({
      openedAt: '2026-12-01T12:00:00.000Z',
      id: '11111111-1111-4111-8111-111111111111',
      status: 'all',
      fh,
    });
    assert.deepEqual(decodeCursor(cursor, 'all', fh), {
      openedAt: '2026-12-01T12:00:00.000Z',
      id: '11111111-1111-4111-8111-111111111111',
      status: 'all',
      fh,
    });
  });

  test('cursor de otro filtro o conjunto se considera inválido', () => {
    const fh = filterFingerprint(filters());
    const other = filterFingerprint(filters({ status: 'open' }));
    assert.notEqual(fh, other);
    const cursor = encodeCursor({
      openedAt: '2026-12-01T12:00:00.000Z',
      id: '11111111-1111-4111-8111-111111111111',
      status: 'all',
      fh,
    });
    assert.equal(decodeCursor(cursor, 'open', fh), null);
    assert.equal(decodeCursor(cursor, 'all', other), null);
    assert.equal(decodeCursor(cursor, 'all', 'zzzzzzzz'), null);
  });

  test('texto corrupto, JSON roto o formas inválidas dan null', () => {
    const fh = filterFingerprint(filters());
    assert.equal(decodeCursor('no-es-base64!!!', 'all', fh), null);
    assert.equal(decodeCursor(Buffer.from('[]', 'utf8').toString('base64url'), 'all', fh), null);
    assert.equal(
      decodeCursor(
        Buffer.from(JSON.stringify({ openedAt: 'ayer', id: 'x', status: 'all', fh }), 'utf8').toString('base64url'),
        'all',
        fh,
      ),
      null,
    );
    assert.equal(
      decodeCursor(
        Buffer.from(
          JSON.stringify({
            openedAt: '2026-12-01T12:00:00.000Z',
            id: '11111111-1111-4111-8111-111111111111',
            status: 'all',
          }),
          'utf8',
        ).toString('base64url'),
        'all',
        fh,
      ),
      null,
    );
  });

  test('la huella es estable y sensible a cada campo', () => {
    const base = filterFingerprint(filters());
    assert.equal(filterFingerprint(filters()), base);
    assert.notEqual(filterFingerprint(filters({ q: 'dev-1' })), base);
    assert.notEqual(filterFingerprint(filters({ actorUserId: 'u-1' })), base);
    assert.match(base, /^[0-9a-f]{8}$/);
  });
});
