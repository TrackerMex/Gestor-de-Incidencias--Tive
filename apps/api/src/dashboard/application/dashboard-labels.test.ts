import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { statusLabel } from './dashboard-labels.ts';

describe('R7: etiqueta «Abierta · condición cerrada» sin salir del filtro de abiertas', () => {
  test('open con closedAt muestra condición cerrada', () => {
    assert.equal(statusLabel({ status: 'open', closedAt: '2026-12-01T00:00:00.000Z' }), 'Abierta · condición cerrada');
  });

  test('etiquetas base por estado', () => {
    assert.equal(statusLabel({ status: 'open', closedAt: null }), 'Abierta');
    assert.equal(statusLabel({ status: 'in_progress', closedAt: null }), 'En progreso');
    assert.equal(statusLabel({ status: 'in_progress', closedAt: '2026-12-01T00:00:00.000Z' }), 'En progreso');
    assert.equal(statusLabel({ status: 'resolved', closedAt: '2026-12-01T00:00:00.000Z' }), 'Resuelta');
  });
});
