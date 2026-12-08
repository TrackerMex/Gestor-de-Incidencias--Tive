import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { decideArrival } from './audio-policy.ts';
import type { IncidentArrival } from './types.ts';

const arrival = (overrides: Partial<IncidentArrival> = {}): IncidentArrival => ({
  seq: '7',
  incidentId: 'i-1',
  deviceId: 'dev-1',
  alertType: 'TEMP_HIGH',
  alertTypeLabel: 'Temperatura alta',
  severity: 'critica',
  simulation: false,
  origin: 'webhook',
  ...overrides,
});

/** R13/R14: simuladas fuera, recuperadas y huecos a bitácora sin audio. */
describe('R13/R14: la política aparta simuladas y recupera sin audio', () => {
  test('simulación confirmada se descarta sin audio ni bitácora', () => {
    assert.deepEqual(decideArrival(arrival({ simulation: true }), 'all', false), { kind: 'drop' });
    assert.deepEqual(decideArrival(arrival({ simulation: true, origin: 'api' }), 'all', true), { kind: 'drop' });
  });

  test('origen api va a bitácora informativa sin audio aunque llegue en vivo', () => {
    assert.deepEqual(decideArrival(arrival({ origin: 'api' }), 'all', false), {
      kind: 'silent-info',
      note: 'recovered',
    });
  });

  test('hueco de desconexión va a bitácora informativa sin audio', () => {
    assert.deepEqual(decideArrival(arrival(), 'all', true), { kind: 'silent-info', note: 'gap' });
  });

  test('modo y severidad filtran en silencio; sin severidad pide reintento', () => {
    assert.deepEqual(decideArrival(arrival({ severity: 'ordinaria' }), 'critical', false), { kind: 'drop' });
    assert.deepEqual(decideArrival(arrival(), 'muted', false), { kind: 'drop' });
    assert.deepEqual(decideArrival(arrival({ severity: null }), 'all', false), { kind: 'retry' });
  });

  test('alta normal elegible compone el anuncio', () => {
    const decision = decideArrival(arrival(), 'all', false);
    assert.equal(decision.kind, 'announce');
    if (decision.kind === 'announce') {
      assert.equal(decision.announcement.text, 'Nueva incidencia Crítica. Temperatura alta. Dispositivo dev-1.');
    }
  });
});
