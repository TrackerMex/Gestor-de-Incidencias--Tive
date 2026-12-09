import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { soundFamilyFor, soundPatternFor, DEFAULT_SOUND } from './sound-patterns.ts';

/** R8: un patrón por familia más uno por defecto, por tipo normalizado. */
describe('R8: soundFamilyFor resuelve por tipo normalizado y no por etiqueta', () => {
  test('las siete familias por su tipo de catálogo', () => {
    assert.equal(soundFamilyFor('light'), 'light');
    assert.equal(soundFamilyFor('temperature'), 'temperature');
    assert.equal(soundFamilyFor('shock'), 'shock');
    assert.equal(soundFamilyFor('humidity'), 'humidity');
    assert.equal(soundFamilyFor('stop'), 'shipment-stopped');
    assert.equal(soundFamilyFor('geofence'), 'shipment-arrive-depart');
    assert.equal(soundFamilyFor('battery'), 'battery');
  });

  test('mayúsculas y alias observados no cambian la familia', () => {
    assert.equal(soundFamilyFor('TEMP_HIGH'), 'temperature');
    assert.equal(soundFamilyFor(' Temperature '), 'temperature');
  });

  test('tipos sin patrón, nulo y vacío usan el defecto', () => {
    for (const unknown of [null, '', 'pressure', 'delay', 'connectivity', 'otro-tipo'] as const) {
      assert.equal(soundFamilyFor(unknown), 'default');
      assert.equal(soundPatternFor(unknown).name, DEFAULT_SOUND.name);
    }
  });

  test('cada patrón tiene pasos con frecuencia y duración, y el defecto difiere', () => {
    const byFamily = {
      light: 'light',
      temperature: 'temperature',
      shock: 'shock',
      humidity: 'humidity',
      'shipment-stopped': 'stop',
      'shipment-arrive-depart': 'geofence',
      battery: 'battery',
      default: 'desconocido-xyz',
    } as const;
    const seen = new Set<string>();
    for (const type of Object.values(byFamily)) {
      const pattern = soundPatternFor(type);
      assert.ok(pattern.steps.length > 0);
      for (const step of pattern.steps) {
        assert.ok(step.freq > 0 && step.ms > 0);
      }
      seen.add(pattern.steps.map((s) => `${s.freq}:${s.ms}`).join(','));
    }
    assert.equal(seen.size, 8);
  });
});
