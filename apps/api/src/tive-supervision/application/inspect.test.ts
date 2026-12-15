import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AuditReader, ReadResult, Row } from '@/tive-api/domain/audit-contract.ts';
import type { Progress } from '@/tive-supervision/domain/contracts.ts';
import { inspect } from './inspect.ts';

const end = Date.UTC(2026, 10, 1);
const valid = async () => true;
const noop = () => {};
function ok(...rows: Row[]): ReadResult {
  return { rows, requests: 1, errors: [] };
}
function failed(code: string): ReadResult {
  return { rows: [], requests: 1, errors: [code] };
}
function setup(routes: Record<string, ReadResult>) {
  const calls: string[] = [];
  const reader: AuditReader = {
    async read(path, account, until) {
      calls.push([account, path, until].join(' '));
      return routes[path] ?? ok();
    },
  };
  return { reader, calls };
}

test('R3 (#29): rechaza recursos de otra cuenta y aísla IDs y referencias', async () => {
  const reader: AuditReader = {
    async read(path, account) {
      if (path === '/AlertPresets') return ok({ id: 2 });
      if (path === '/AlertPresets/2') return ok({ id: 2, name: account });
      if (path === '/Devices') return ok({ deviceId: 'dev', alertPresetIds: [2] });
      if (path === '/Devices/dev/alerts') return ok({ accountId: 1, alertId: 'single' });
      return ok();
    },
  };
  const [a, b] = await Promise.all(['1', '2'].map((id) => inspect(reader, id, end, noop, valid)));
  assert.equal(a?.input.details.get('2')?.name, '1');
  assert.equal(b?.input.details.get('2')?.name, '2');
  assert.equal(a?.input.deviceAlerts.length, 1);
  assert.equal(b?.input.deviceAlerts.length, 0);
  assert.ok(b?.errors.length);
});
test('R4 R5 (#29): prioridad activa y continuación sin repetir recursos ni adelantar el intervalo', async () => {
  const devices = Array.from({ length: 101 }, (_, i) => ({ deviceId: 'd' + i }));
  const shipments = Array.from({ length: 101 }, (_, i) => ({
    publicShipmentId: 's' + i,
    isCompleted: i !== 100,
    isStarted: true,
    deviceIds: ['d' + i],
    shipmentLegs: [{ alertPresetIds: [] }],
  }));
  const { reader, calls } = setup({
    '/Devices': ok(...devices),
    '/Shipments': ok(...shipments),
    '/Devices/d100': ok({ alertPresetIds: [2] }),
    '/Devices/d100/alerts': ok({ alertId: 'd' }),
    '/Shipments/s100/alerts': ok({ alertId: 's' }),
  });
  const events: Progress[] = [];
  const first = await inspect(reader, '1', end, (p) => events.push(p), valid);
  assert.ok(first.next);
  assert.ok(first.errors.length);
  for (const phase of ['inventory', 'coverage', 'alerts']) assert.ok(events.some((p) => p.phase === phase));
  for (const prefix of ['/Devices/d', '/Shipments/s']) {
    const visits = calls.filter((c) => c.includes(prefix) && c.includes('/alerts'));
    assert.equal(visits.length, 100);
    assert.ok(visits[0]?.includes('100/alerts'));
  }
  assert.equal(calls.filter((c) => c.includes('/Devices/d') && !c.includes('alerts')).length, 100);
  const second = await inspect(reader, '1', end, noop, valid, first.next);
  assert.equal(second.next, undefined);
  assert.equal(second.input.deviceAlerts.length, 1);
  assert.equal(second.input.shipmentAlerts.length, 1);
  assert.equal(calls.length, 306);
  assert.equal(new Set(calls).size, calls.length);
  assert.ok(calls.every((c) => c.endsWith(' ' + end)));
  await assert.rejects(inspect(reader, '2', end, noop, valid, first.next));
});
test('R5 (#29): distinción de acceso denegado, error, vacío y parcial con espera', async () => {
  for (const code of ['http_403', 'read_failed']) {
    const result = await inspect({ read: async () => failed(code) }, '1', end, noop, valid);
    assert.equal(result.useful, false);
    assert.equal(result.denied, code === 'http_403');
  }
  const empty = await inspect(setup({}).reader, '1', end, noop, valid);
  assert.equal(empty.useful, true);
  assert.deepEqual(empty.errors, []);
  const partial = await inspect(
    setup({ '/Devices': failed('http_403'), '/Shipments': { ...failed('http_429'), retryAt: end + 30000 } }).reader,
    '1',
    end,
    noop,
    valid,
  );
  assert.equal(partial.denied, false);
  assert.equal(partial.useful, true);
  assert.equal(partial.retryAt, end + 30000);
  assert.equal(partial.errors.length, 2);
});
test('R5 R7 (#29): resuelve omisiones desde el detalle sin borrar asignaciones verificadas', async () => {
  const { reader, calls } = setup({
    '/AlertPresets': ok({ id: 2 }),
    '/AlertPresets/2': failed('http_403'),
    '/Devices': ok({ deviceId: 'd1' }, { deviceId: 'd2' }, { deviceId: 'd3', alertPresetIds: [] }),
    '/Devices/d1': ok({ deviceId: 'd1', alertPresetIds: [] }),
    '/Devices/d2': failed('http_403'),
    '/Shipments': ok({ publicShipmentId: 's1', legs: [{ alertPresetIds: [2] }, {}] }, { publicShipmentId: 's2' }),
    '/Shipments/s1': ok({ shipmentLegs: [{}, { alertPresetIds: [] }] }),
    '/Shipments/s2': failed('http_403'),
  });
  const { input } = await inspect(reader, '1', end, noop, valid);
  assert.deepEqual(input.devices[0]?.alertPresetIds, []);
  assert.equal(input.devices[1]?.alertPresetIds, undefined);
  assert.ok(!calls.includes('1 /Devices/d3 ' + end));
  assert.deepEqual(input.shipments[0]?.shipmentLegs, [{ alertPresetIds: [2] }, { alertPresetIds: [] }]);
  assert.ok(input.deniedDevices.has('d2'));
  assert.ok(input.deniedPresets.has('2'));
  assert.ok(input.deniedShipments.has('s2'));
});
test('R11 (#29): acceso perdido cancela lecturas pendientes y los errores no filtran identificadores', async () => {
  const reader: AuditReader = {
    async read() {
      throw Error('secret@example.test');
    },
  };
  assert.doesNotMatch(JSON.stringify((await inspect(reader, '1', end, noop, valid)).errors), /secret/);
  const fixture = setup({});
  await assert.rejects(inspect(fixture.reader, '1', end, noop, async () => !fixture.calls.length));
  assert.equal(fixture.calls.length, 1);
});

test('R5 (#29): una denegación en otra página o tramo conserva las asignaciones verificadas', async () => {
  const { reader } = setup({
    '/AlertPresets': { ...ok({ id: 1 }), errors: ['http_403'] },
    '/AlertPresets/1': ok({ id: 1 }),
    '/Devices': { ...ok({ deviceId: 'known', alertPresetIds: [1, 2] }), errors: ['http_403'] },
    '/Shipments': ok({
      publicShipmentId: 's',
      deviceIds: ['known', 'missing'],
      shipmentLegs: [{ alertPresetIds: [1] }, {}],
    }),
    '/Shipments/s': failed('http_403'),
  });
  const { input, denied, useful } = await inspect(reader, '1', end, noop, valid);
  assert.equal(denied, false);
  assert.equal(useful, true);
  assert.deepEqual([...input.deniedDevices], ['missing']);
  assert.deepEqual([...input.deniedPresets], ['2']);
  assert.deepEqual((input.shipments[0]?.shipmentLegs as Row[])[0]?.alertPresetIds, [1]);
});
