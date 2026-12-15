import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AuditData } from './audit-contract.ts';
import { coverage } from './audit-coverage.ts';

function sample(input: Partial<AuditData>): AuditData {
  return {
    presets: [{ id: 98012 }, { id: 98013 }],
    details: new Map(),
    complete: true,
    devices: [],
    shipments: [],
    deviceAlerts: [],
    shipmentAlerts: [],
    ...input,
  };
}

test('R7: distingue asignaciones parciales, vacías y desconocidas por dispositivo y tramo', () => {
  const result = coverage(
    sample({
      complete: false,
      devices: [
        { deviceId: 'privado', alertPresetIds: [98012, 98012, '98013'] },
        { alertPresetIds: [] },
        { alertPresetIds: [98012, 98014] },
        {},
        { alertPresetIds: null },
        { alertPresetIds: 'privado' },
        { alertPresetIds: [98013, {}] },
      ],
      shipments: [
        { shipmentId: 'privado', legs: [{ alertPresetIds: [98013] }, { alertPresetIds: [] }, null] },
        { legs: [] },
        {},
      ],
    }),
  );
  assert.equal(result.inventoryComplete, false);
  assert.deepEqual(
    result.devices.entities.map((e) => [e.alias, e.assignment, e.presets]),
    [
      ['D1', 'identificada', ['P1', 'P2']],
      ['D2', 'lista vacía', []],
      ['D3', 'sin resolver', ['P1']],
      ['D4', 'desconocida', []],
      ['D5', 'desconocida', []],
      ['D6', 'desconocida', []],
      ['D7', 'desconocida', ['P2']],
    ],
  );
  assert.deepEqual(
    result.legs.entities.map((e) => [e.alias, e.assignment, e.presets]),
    [
      ['S1.L1', 'identificada', ['P2']],
      ['S1.L2', 'lista vacía', []],
      ['S1.L3', 'desconocida', []],
    ],
  );
  assert.deepEqual(result.shipmentsWithoutLegData, ['S2', 'S3']);
  assert.doesNotMatch(JSON.stringify(result), /privado|9801/);
});

test('R9: separa origen REST por fuente sin deducir recepción por webhook', () => {
  const repeated = { alertId: 'privado', trigger: { alertPresetId: 98012 } };
  const result = coverage(
    sample({
      deviceAlerts: [repeated, { trigger: { alertPresetId: 98088 } }, { alertPresetId: 98012 }, { trigger: null }],
      shipmentAlerts: [repeated, { trigger: { alertPresetId: null } }],
    }),
  );
  assert.deepEqual(result.rest, {
    devices: { observations: 4, known: 1, unresolved: 1, withoutId: 2 },
    shipments: { observations: 2, known: 1, unresolved: 0, withoutId: 1 },
  });
  assert.equal(result.webhook, 'sin confirmar');
  assert.doesNotMatch(JSON.stringify(result), /privado|980/);
  const next = coverage(sample({ presets: [], deviceAlerts: [repeated] }));
  assert.equal(next.rest.devices.unresolved, 1);
});

test('R8: cuenta una vez por entidad y tipo, conserva evidencia parcial y explica ausencias', () => {
  const battery = { type: 'BatteryPowerMin', isActiveInTransit: true };
  const result = coverage(
    sample({
      presets: [
        { id: 98012, percentTriggers: [battery, battery] },
        { id: 98013 },
        { id: 98014, percentTriggers: [{ ...battery, isEnabled: false }], shockLightTriggers: [{ type: 'Unknown' }] },
      ],
      details: new Map([['98013', { shockLightTriggers: [{ type: 'LightChanges', isActiveAtOrigin: true }] }]]),
      devices: [{ alertPresetIds: [98012, 98012, 98019] }, { alertPresetIds: [98014] }, { alertPresetIds: [] }, {}],
      shipments: [{ deviceIds: ['privado'], legs: [{ alertPresetIds: [98013] }, { alertPresetIds: [98012, 98013] }] }],
    }),
  );
  assert.equal(result.devices.inspected, 4);
  assert.equal(result.devices.battery, 1);
  assert.equal(result.devices.light, 0);
  assert.equal(result.legs.inspected, 2);
  assert.equal(result.legs.battery, 1);
  assert.equal(result.legs.light, 2);
  assert.deepEqual(
    result.devices.entities.map((e) => [e.battery, e.light]),
    [
      ['evidencia', 'referencias sin resolver'],
      ['sin regla activa identificada', 'sin regla activa identificada'],
      ['sin asignación explícita', 'sin asignación explícita'],
      ['datos incompletos', 'datos incompletos'],
    ],
  );
  assert.equal(result.protection, 'sin confirmar');
});

test('R7: admite shipmentLegs y legs sin contar dos veces los tramos', () => {
  const legs = [{ alertPresetIds: [98012] }];
  const result = coverage(sample({ shipments: [{ shipmentLegs: legs }, { legs }, { legs, shipmentLegs: legs }] }));
  assert.deepEqual(
    result.legs.entities.map((e) => e.alias),
    ['S1.L1', 'S2.L1', 'S3.L1'],
  );
  assert.deepEqual(result.shipmentsWithoutLegData, []);
});
