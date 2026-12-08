import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TiveApiError } from '../domain/tive-errors.ts';
import type { TiveClientConfig } from '../../config/config.ts';
import type { FetchFn, TiveClock } from './tive-transport.ts';
import { HttpTiveApiClient, formatTiveDate } from './http-tive-api-client.ts';

const CONFIG: TiveClientConfig = {
  clientId: 'cid',
  clientSecret: 'test-secret',
  accountId: 123,
  baseUrl: 'https://api.tive.com/public/v3',
  timeoutMs: 10_000,
  tokenRefreshMarginS: 60,
};

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: unknown;
}

const jsonRes = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const makeApi = (onRequest: (url: string, init: { method: string; headers: Record<string, string>; body: unknown }) => Response): {
  fetchFn: FetchFn;
  calls: RecordedCall[];
  clock: TiveClock & { sleeps: number[] };
} => {
  const calls: RecordedCall[] = [];
  const sleeps: number[] = [];
  const authBody = { access_token: 'tok-1', token_type: 'Bearer', expires_in: '3600' };
  const fetchFn: FetchFn = (url, init) => {
    calls.push({ url, method: init.method, headers: { ...init.headers }, body: init.body });
    if (url.endsWith('/authenticate')) return Promise.resolve(jsonRes(200, authBody));
    return Promise.resolve(onRequest(url, { method: init.method, headers: init.headers, body: init.body }));
  };
  return {
    fetchFn,
    calls,
    clock: { now: () => 1_000_000, sleep: (ms: number) => { sleeps.push(ms); return Promise.resolve(); }, sleeps },
  };
};

const apiCalls = (calls: RecordedCall[]): RecordedCall[] => calls.filter((c) => !c.url.endsWith('/authenticate'));

describe('R5: cabeceras y rutas por operación', () => {
  test('envíos/dispositivos/alertas llevan Bearer y cuenta; Accounts solo Bearer', async () => {
    const api = makeApi(() => jsonRes(200, { data: [] }));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    await client.listShipments();
    await client.getDevice('D1');
    await client.listAccounts();
    const ops = apiCalls(api.calls);
    assert.equal(ops.length, 3);
    for (const call of ops.slice(0, 2)) {
      assert.equal(call.headers['authorization'], 'Bearer tok-1');
      assert.equal(call.headers['x-tive-account-id'], '123');
    }
    assert.equal(ops[2]?.headers['authorization'], 'Bearer tok-1');
    assert.equal('x-tive-account-id' in (ops[2]?.headers ?? {}), false);
  });

  test('los ids de ruta se codifican como opacos', async () => {
    const api = makeApi(() => jsonRes(200, {}));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    await client.getShipment('a/b c');
    await client.getDeviceAlerts('d/x', { start: new Date('2026-01-01T00:00:00Z') });
    const ops = apiCalls(api.calls);
    assert.match(ops[0]?.url ?? '', /\/Shipments\/a%2Fb%20c$/);
    assert.match(ops[1]?.url ?? '', /\/Devices\/d%2Fx\/alerts\?/);
  });
});

describe('R6: paginación siguiendo next con tope y reescritura de origen', () => {
  test('concatena 3 páginas y reescribe http:// a https:// del baseUrl', async () => {
    const api = makeApi((url) => {
      if (url.includes('page=2')) return jsonRes(200, { data: [{ deviceId: 'B' }], next: 'http://api.tive.com/public/v3/Devices?page=3' });
      if (url.includes('page=3')) return jsonRes(200, { data: [{ deviceId: 'C' }] });
      return jsonRes(200, { data: [{ deviceId: 'A' }], next: 'http://api.tive.com/public/v3/Devices?page=2' });
    });
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const devices = await client.listDevices();
    assert.deepEqual(devices.map((d) => d.deviceId), ['A', 'B', 'C']);
    const ops = apiCalls(api.calls);
    assert.equal(ops.length, 3);
    for (const call of ops) {
      assert.match(call.url, /^https:\/\/api\.tive\.com\//);
    }
  });

  test('PageSize se acota a 50 aunque se pida más', async () => {
    const api = makeApi(() => jsonRes(200, { data: [] }));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    await client.listShipments({ shipmentIds: ['S1'] });
    const first = apiCalls(api.calls)[0];
    assert.match(first?.url ?? '', /PageSize=50/);
    assert.ok(!(first?.url ?? '').includes('PageSize=100'));
  });

  test('next repetido aborta con error sin bucle infinito', async () => {
    const api = makeApi(() => jsonRes(200, { data: [{ deviceId: 'A' }], next: 'https://api.tive.com/public/v3/Devices?page=2' }));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    await assert.rejects(client.listDevices(), TiveApiError);
    assert.ok(apiCalls(api.calls).length <= 4);
  });
});

describe('R9: serialización de filtros, fechas y tolerancia de esquema', () => {
  test('ShipmentIds con comas, States repetidos y fechas ISO sin milisegundos', async () => {
    const api = makeApi(() => jsonRes(200, { data: [] }));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    await client.listShipments({
      states: ['Active', 'Upcoming'],
      shipmentIds: ['S1', 'S2'],
      start: new Date('2026-01-02T03:04:05.123Z'),
      end: new Date('2026-02-03T04:05:06Z'),
    });
    const first = apiCalls(api.calls)[0]?.url ?? '';
    assert.match(first, /States=Active&States=Upcoming/);
    assert.match(first, /ShipmentIds=S1%2CS2|ShipmentIds=S1,S2/);
    assert.match(first, /Start=2026-01-02T03%3A04%3A05Z/);
    assert.match(first, /End=2026-02-03T04%3A05%3A06Z/);
  });

  test('trackerData serializa rango y FilterByProcessingTime', async () => {
    const api = makeApi(() => jsonRes(200, { data: [] }));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    await client.getShipmentTrackerData('S1', {
      start: new Date('2026-01-01T00:00:00Z'),
      filterByProcessingTime: true,
    });
    const first = apiCalls(api.calls)[0]?.url ?? '';
    assert.match(first, /\/Shipments\/S1\/trackerData\?/);
    assert.match(first, /FilterByProcessingTime=true/);
    assert.match(first, /Start=2026-01-01T00%3A00%3A00Z/);
  });

  test('formatTiveDate no emite milisegundos', () => {
    assert.equal(formatTiveDate(new Date('2026-01-02T03:04:05.123Z')), '2026-01-02T03:04:05Z');
  });

  test('campos extra se ignoran; null y ausentes son undefined sin lanzar', async () => {
    const api = makeApi((url) => {
      if (url.includes('/Shipments/S9') && !url.includes('/alerts') && !url.includes('/trackerData') && !url.includes('/status')) {
        return jsonRes(200, { shipmentId: 'S9', description: null, unknownFuture: [1], deviceIds: ['D1', 42] });
      }
      if (url.includes('/Devices/D9/status')) {
        return jsonRes(200, { deviceId: 'D9', isAttachedToShipment: null, batteryPercent: '87', brandNew: true });
      }
      return jsonRes(200, { data: [{ alertId: 'A1', type: null, extra: {} }] });
    });
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const shipment = await client.getShipment('S9');
    assert.equal(shipment.shipmentId, 'S9');
    assert.equal(shipment.description, undefined);
    assert.deepEqual(shipment.deviceIds, ['D1']);
    assert.equal((shipment as Record<string, unknown>)['unknownFuture'], undefined);
    const status = await client.getDeviceStatus('D9');
    assert.equal(status.deviceId, 'D9');
    assert.equal(status.isAttachedToShipment, undefined);
    assert.equal(status.batteryPercent, 87);
    const alerts = await client.getShipmentAlerts('S9');
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0]?.alertId, 'A1');
    assert.equal(alerts[0]?.type, undefined);
  });
});

describe('R10: actualización del estado de resolución (PUT …/alerts/{id}/status)', () => {
  test('0/1/2 envían PUT con JSON y aceptan 200 vacío', async () => {
    for (const status of [0, 1, 2] as const) {
      const api = makeApi(() => jsonRes(200, {}));
      const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
      await client.updateAlertStatus('S/1', 'a b', status);
      const puts = apiCalls(api.calls).filter((c) => c.method === 'PUT');
      assert.equal(puts.length, 1);
      assert.match(puts[0]?.url ?? '', /\/Shipments\/S%2F1\/alerts\/a%20b\/status$/);
      assert.equal(puts[0]?.headers['content-type'], 'application/json');
      assert.equal(puts[0]?.headers['x-tive-account-id'], '123');
      assert.deepEqual(JSON.parse(String(puts[0]?.body)), { status });
    }
  });

  test('3 u otros valores se rechazan en local sin petición HTTP', async () => {
    const api = makeApi(() => jsonRes(200, {}));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    for (const status of [3, -1, 1.5, 99]) {
      await assert.rejects(
        client.updateAlertStatus('S1', 'A1', status as 0 | 1 | 2),
        TiveApiError,
      );
    }
    assert.equal(apiCalls(api.calls).length, 0);
  });

  test('R10: getDevice expone transmissionInterval en minutos u omite si ausente', async () => {
    const api = makeApi(() => jsonRes(200, { deviceId: 'D1', transmissionInterval: 15 }));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    assert.equal((await client.getDevice('D1')).transmissionIntervalMinutes, 15);
    const bare = makeApi(() => jsonRes(200, { deviceId: 'D2' }));
    const bareClient = new HttpTiveApiClient({ config: CONFIG, fetchFn: bare.fetchFn, clock: bare.clock });
    assert.equal((await bareClient.getDevice('D2')).transmissionIntervalMinutes, undefined);
  });
});
