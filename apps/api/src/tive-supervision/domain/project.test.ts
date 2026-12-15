import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Row } from '@/tive-api/domain/audit-contract.ts';
import type { Input } from './contracts.ts';
import { project } from './project.ts';

const endMs = Date.parse('2026-01-02T12:00:00Z');
const stage = { isActiveAtOrigin: false, isActiveInTransit: true, isActiveAtDestination: true };
const sample = {
  id: 3348124,
  name: 'Avisos',
  assignees: ['private@invalid.example'],
  notifyWhenActive: false,
  percentTriggers: [{ type: 'BatteryPowerMin', triggerValue: 0, triggerUnit: '%', intervalDelay: 0, ...stage }],
  shockLightTriggers: [{ type: 'LightChanges', ...stage }],
};
function input(overrides: Partial<Input> = {}): Input {
  return {
    presets: [sample],
    details: new Map(),
    complete: true,
    devices: [],
    shipments: [],
    deviceAlerts: [],
    shipmentAlerts: [],
    endMs,
    deniedDevices: new Set(),
    deniedShipments: new Set(),
    deniedPresets: new Set(),
    ...overrides,
  };
}
const unit = { deviceId: 'machine', deviceName: 'Unidad A', alertPresetIds: [] };
function shipment(ref: string, ids: number[], fields: Row = {}) {
  return {
    shipmentId: 'internal-' + ref,
    publicShipmentId: ref,
    deviceIds: ['machine'],
    isStarted: true,
    isCompleted: false,
    isDeparted: true,
    shipmentLegs: [{ alertPresetIds: ids }],
    ...fields,
  };
}
test('R6 R11: inventario de lista y detalle preserva ausencias, falsos y ceros sin datos privados', () => {
  const report = project(
    input({
      details: new Map([[String(sample.id), { ...sample, assignees: [], notifyWhenActive: true }]]),
      devices: [unit],
      shipments: [shipment('Viaje', [sample.id])],
    }),
  );
  const [p] = report.presets;
  assert.equal(p?.name, 'Avisos');
  assert.equal(p?.list.notifyWhenActive, false);
  assert.equal(p?.detail?.notifyWhenActive, true);
  assert.equal(p?.list.notifyAllCollaborators, null);
  assert.equal(p?.list.assignees, 1);
  assert.equal(p?.detail?.assignees, 0);
  const [battery, light] = p!.list.triggers;
  assert.equal(battery?.triggerValue, 0);
  assert.equal(battery?.intervalDelay, 0);
  assert.equal(light?.triggerUnit, null);
  assert.equal(light?.triggerValue, null);
  assert.equal(light?.isActiveAtOrigin, false);
  assert.doesNotMatch(JSON.stringify(report), /3348124|private|internal-Viaje/);
});

test('R7: cada regla cuenta solo en su etapa y las referencias parciales preservan evidencia positiva', () => {
  const { devices } = project(
    input({
      devices: [
        unit,
        { deviceId: 'a' },
        { deviceId: 'b' },
        { deviceId: 'c', alertPresetIds: [sample.id, 123] },
        { deviceId: 'd', alertPresetIds: [sample.id] },
      ],
      deniedDevices: new Set(['b']),
    }),
  );
  assert.deepEqual(
    devices.map((d) => d.evidence.transit.battery.status),
    ['missing', 'unknown', 'denied', 'covered', 'covered'],
  );
  assert.deepEqual(
    devices.map((d) => d.evidence.origin.light.status),
    ['missing', 'unknown', 'denied', 'unknown', 'missing'],
  );
  assert.deepEqual(devices[4]?.evidence.destination.light.rules, ['Avisos']);
});
test('R7: los campos ausentes, reglas desactivadas y detalles contradictorios no confirman cobertura', () => {
  const assigned = { ...unit, alertPresetIds: [sample.id] };
  const limited = {
    ...sample,
    percentTriggers: [{ type: 'BatteryPowerMin' }],
    shockLightTriggers: [{ type: 'SmartLight', enabled: false, ...stage }],
  };
  const {
    devices: [row],
  } = project(input({ devices: [assigned], presets: [limited] }));
  assert.equal(row?.evidence.transit.battery.status, 'unknown');
  assert.equal(row?.evidence.transit.light.status, 'missing');
  const conflict = project(
    input({ devices: [assigned], details: new Map([[String(sample.id), { ...sample, shockLightTriggers: [] }]]) }),
  );
  assert.equal(conflict.devices[0]?.evidence.transit.light.status, 'unknown');
});
test('R8: solo la falta verificada en ambas vías del tramo activo tiene prioridad', () => {
  const { legs, devices } = project(
    input({
      devices: [unit],
      shipments: [
        shipment('Anterior', [], { isCompleted: true }),
        shipment('Cubierto', [sample.id]),
        shipment('Falta', []),
        shipment('Histórico', [], { isCompleted: true }),
        shipment('Incierto', [], { isCompleted: undefined }),
        shipment('Próximo', [], { isStarted: false, isDeparted: false }),
        shipment('Etapa', [], { isDeparted: undefined }),
        shipment('Pendiente', [], { deviceIds: ['otra'] }),
      ],
    }),
  );
  assert.equal(legs[0]?.state, 'active');
  assert.deepEqual(
    legs.filter((l) => l.priority).map((l) => l.shipment),
    ['Falta'],
  );
  assert.equal(legs.find((l) => l.shipment === 'Cubierto')?.combined.transit.battery.status, 'covered');
  assert.equal(devices[0]?.evidence.transit.battery.status, 'missing');
  assert.equal(legs.find((l) => l.shipment === 'Etapa')?.stage, null);
  assert.equal(legs.find((l) => l.shipment === 'Pendiente')?.combined.transit.light.status, 'unknown');
  assert.equal(legs.filter((l) => l.state === 'completed').length, 2);
  assert.equal(legs.find((l) => l.shipment === 'Incierto')?.state, 'unknown');
  assert.equal(legs.find((l) => l.shipment === 'Próximo')?.state, 'upcoming');
});
test('R8: distingue el tramo actual de los anteriores y posteriores y conserva un envío sin tramos', () => {
  const legs = project(
    input({
      devices: [unit],
      shipments: [
        shipment('Mixto', [], {
          shipmentLegs: [
            { alertPresetIds: [], completedDateTimeUtc: '2026-01-02T08:00:00Z' },
            {
              alertPresetIds: [],
              startDateTimeUtc: '2026-01-02T09:00:00Z',
              departureDateTimeUtc: '2026-01-02T10:00:00Z',
              arrivalDateTimeUtc: '2026-01-02T11:00:00Z',
            },
            { alertPresetIds: [] },
          ],
        }),
        shipment('Sin datos', [], { shipmentLegs: undefined }),
      ],
    }),
  ).legs;
  assert.deepEqual(
    legs.filter((l) => l.priority).map((l) => l.stage),
    ['destination'],
  );
  assert.equal(legs.find((l) => l.shipment === 'Sin datos')?.combined.transit.light.status, 'unknown');
});
function event(alertId: string, preset: number, dateTime: string, extra: Row = {}) {
  return {
    alertId,
    accountId: 77,
    deviceId: 'machine',
    shipmentId: 'internal-Viaje',
    publicShipmentId: 'Viaje',
    trigger: { type: 'LightChanges', alertPresetId: preset },
    details: [{ dateTime, reasons: ['Created'] }],
    ...extra,
  };
}
test('R9: agrupa doce alertas en seis pares y deduplica la misma alerta observada por dos fuentes', () => {
  const alerts = Array.from({ length: 12 }, (_, i) =>
    event('internal-event' + i, sample.id + (i % 2), new Date(endMs - 1000 * Math.floor(i / 2)).toISOString()),
  );
  const { duplicates, alerts: stats } = project(
    input({
      presets: [sample, { ...sample, id: sample.id + 1, name: 'Segundo' }],
      shipmentAlerts: alerts,
      deviceAlerts: [alerts[0]!],
    }),
  );
  assert.deepEqual(stats, { devices: 1, shipments: 12, unique: 12, insufficient: 0 });
  assert.equal(duplicates.length, 6);
  assert.ok(duplicates.every((d) => d.count === 2 && d.presets.includes('Segundo')));
  assert.doesNotMatch(JSON.stringify(duplicates), /internal|3348124/);
});
test('R9: exige hora Created exacta dentro de ventana, IDs y presets distintos sin mezclar entidades', () => {
  const t = '2026-01-02T11:00:00.0000001Z';
  const alerts = [
    event('a', 1, t),
    event('b', 2, t),
    event('c', 2, '2026-01-02T12:00:00.0000001+01:00'),
    event('d', 3, '2026-01-02T11:00:00.0000002Z'),
    event('e', 2, t, { accountId: 99 }),
    event('f', 2, t, { deviceId: 'other' }),
    event('g', 2, t, { publicShipmentId: 'other' }),
    event('h', 2, t, { trigger: { type: 'BatteryPowerMin', alertPresetId: 1 } }),
    event('i', 3, t, { details: [] }),
    event('j', 2, t, { deviceId: 'solo' }),
    event('k', 2, t, { deviceId: 'solo' }),
    event('l', 2, '2025-01-01T00:00:00Z'),
    event('m', 3, '2025-01-01T00:00:00Z'),
    event('n', 2, t),
    event('n', 3, t),
  ];
  const report = project(input({ deviceAlerts: alerts }));
  assert.deepEqual(
    report.duplicates.map((d) => d.count),
    [3],
  );
  assert.ok(report.alerts.insufficient >= 2);
});

test('R7 R8: una denegación de detalle no borra reglas verificadas de un tramo hermano', () => {
  const report = project(
    input({
      devices: [unit],
      shipments: [shipment('A', [], { shipmentLegs: [{ alertPresetIds: [sample.id] }, {}] })],
      deniedShipments: new Set(['A']),
    }),
  );
  assert.deepEqual(
    report.legs.map((l) => l.segment.transit.light.status),
    ['covered', 'denied'],
  );
});

test('R8: un vínculo ambiguo entre varios dispositivos y tramos no activa una falta conjunta', () => {
  const report = project(
    input({
      devices: [unit, { ...unit, deviceId: 'second' }],
      shipments: [
        shipment('A', [], {
          deviceIds: ['machine', 'second'],
          shipmentLegs: [{ alertPresetIds: [], startDateTimeUtc: '2026-01-02T09:00:00Z' }, { alertPresetIds: [] }],
        }),
      ],
    }),
  );
  assert.ok(report.legs.every((l) => !l.priority && l.combined.origin.battery.status === 'unknown'));
});

test('R8: varios tramos simultáneos de la misma unidad dejan la etapa actual por verificar', () => {
  const report = project(
    input({
      devices: [unit],
      shipments: [
        shipment('A', [], {
          shipmentLegs: [
            { alertPresetIds: [], startDateTimeUtc: '2026-01-02T09:00:00Z' },
            { alertPresetIds: [], startDateTimeUtc: '2026-01-02T10:00:00Z' },
          ],
        }),
      ],
    }),
  );
  assert.ok(report.legs.every((l) => !l.priority && l.stage === null));
});

test('R9: alertas contradictorias con distinta referencia de envío no forman grupos', () => {
  const time = '2026-01-02T01:00:00Z';
  const report = project(
    input({
      shipments: [shipment('Viaje', [])],
      shipmentAlerts: [
        event('a', 1, time, { publicShipmentId: 'Otro' }),
        event('b', 2, time, { publicShipmentId: 'Otro' }),
      ],
    }),
  );
  assert.equal(report.duplicates.length, 0);
  assert.equal(report.alerts.insufficient, 2);
});
