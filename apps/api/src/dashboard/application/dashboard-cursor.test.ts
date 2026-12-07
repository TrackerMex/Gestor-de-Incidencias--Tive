import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeCursor, encodeCursor } from './dashboard-cursor.ts';

describe('R3: cursor opaco sobre (opened_at DESC, id DESC) con filtro efectivo', () => {
  test('codifica y decodifica el par de orden con el filtro', () => {
    const cursor = encodeCursor({
      openedAt: '2026-12-01T12:00:00.000Z',
      id: '11111111-1111-4111-8111-111111111111',
      status: 'open',
    });
    assert.deepEqual(decodeCursor(cursor, 'open'), {
      openedAt: '2026-12-01T12:00:00.000Z',
      id: '11111111-1111-4111-8111-111111111111',
      status: 'open',
    });
  });

  test('cursor de otro filtro se considera inválido', () => {
    const cursor = encodeCursor({
      openedAt: '2026-12-01T12:00:00.000Z',
      id: '11111111-1111-4111-8111-111111111111',
      status: 'open',
    });
    assert.equal(decodeCursor(cursor, 'resolved'), null);
    assert.equal(decodeCursor(cursor, 'all'), null);
  });

  test('texto corrupto, JSON roto o formas inválidas dan null', () => {
    assert.equal(decodeCursor('no-es-base64!!!', 'open'), null);
    assert.equal(decodeCursor(Buffer.from('[]', 'utf8').toString('base64url'), 'open'), null);
    assert.equal(
      decodeCursor(
        Buffer.from(JSON.stringify({ openedAt: 'ayer', id: 'x', status: 'open' }), 'utf8').toString('base64url'),
        'open',
      ),
      null,
    );
  });

  test('sin filtro el cursor usa el filtro efectivo all', () => {
    const cursor = encodeCursor({
      openedAt: '2026-12-01T12:00:00.000Z',
      id: '11111111-1111-4111-8111-111111111111',
      status: 'all',
    });
    assert.notEqual(decodeCursor(cursor, 'all'), null);
    assert.equal(decodeCursor(cursor, 'open'), null);
  });
});
