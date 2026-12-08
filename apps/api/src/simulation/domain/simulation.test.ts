import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { classifySimulation, isSimulatedRaw, simulationSqlPredicate } from './simulation.ts';

/** R13: la regla única vive en un solo módulo (booleano estricto sobre `raw.IsSimulation`). */
describe('R13: classifySimulation distingue confirmada, real e indeterminada', () => {
  test('solo `IsSimulation === true` es simulación confirmada', () => {
    assert.equal(classifySimulation({ IsSimulation: true }), 'simulation');
    assert.equal(classifySimulation({ IsSimulation: false }), 'real');
    assert.equal(classifySimulation({}), 'undetermined');
    assert.equal(classifySimulation({ IsSimulation: null }), 'undetermined');
    assert.equal(classifySimulation({ IsSimulation: 'true' }), 'undetermined');
    assert.equal(classifySimulation({ IsSimulation: 1 }), 'undetermined');
    assert.equal(classifySimulation({ IsSimulation: 0 }), 'undetermined');
    assert.equal(classifySimulation(null), 'undetermined');
    assert.equal(classifySimulation('true'), 'undetermined');
    assert.equal(classifySimulation([{ IsSimulation: true }]), 'undetermined');
  });

  test('la puerta trata como real todo lo no confirmado (falso, ausente o indeterminado)', () => {
    assert.equal(isSimulatedRaw({ IsSimulation: true }), true);
    for (const raw of [{ IsSimulation: false }, {}, { IsSimulation: 'true' }, null, 0, 'x']) {
      assert.equal(isSimulatedRaw(raw), false);
    }
  });

  test('el predicado SQL nombra la columna y compara jsonb exacto con true', () => {
    assert.equal(
      simulationSqlPredicate('alerts.raw'),
      `(COALESCE(alerts.raw -> 'IsSimulation', 'false'::jsonb) = 'true'::jsonb)`,
    );
  });
});
