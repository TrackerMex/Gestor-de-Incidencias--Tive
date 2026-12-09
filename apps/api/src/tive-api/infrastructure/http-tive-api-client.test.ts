import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TiveApiError } from '@/tive-api/domain/tive-errors.ts';
import type { TiveClientConfig } from '@/config/config.ts';
import type { FetchFn, TiveClock } from './tive-transport.ts';
import { HttpTiveApiClient, formatTiveDate, mapLocation } from './http-tive-api-client.ts';
import { restSample, restSampleText, type RestSampleName } from '@/test-support/rest-samples.ts';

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

const makeApi = (
  onRequest: (url: string, init: { method: string; headers: Record<string, string>; body: unknown }) => Response,
): {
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
    clock: {
      now: () => 1_000_000,
      sleep: (ms: number) => {
        sleeps.push(ms);
        return Promise.resolve();
      },
      sleeps,
    },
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
      if (url.includes('page=2'))
        return jsonRes(200, { data: [{ deviceId: 'B' }], next: 'http://api.tive.com/public/v3/Devices?page=3' });
      if (url.includes('page=3')) return jsonRes(200, { data: [{ deviceId: 'C' }] });
      return jsonRes(200, { data: [{ deviceId: 'A' }], next: 'http://api.tive.com/public/v3/Devices?page=2' });
    });
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const devices = await client.listDevices();
    assert.deepEqual(
      devices.map((d) => d.deviceId),
      ['A', 'B', 'C'],
    );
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
    const api = makeApi(() =>
      jsonRes(200, { data: [{ deviceId: 'A' }], next: 'https://api.tive.com/public/v3/Devices?page=2' }),
    );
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

  test('respaldo (forma supuesta del envío, del estado del dispositivo y de las alertas): campos extra se ignoran; null y ausentes son undefined sin lanzar', async () => {
    const api = makeApi((url) => {
      if (
        url.includes('/Shipments/S9') &&
        !url.includes('/alerts') &&
        !url.includes('/trackerData') &&
        !url.includes('/status')
      ) {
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
      await assert.rejects(client.updateAlertStatus('S1', 'A1', status as 0 | 1 | 2), TiveApiError);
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

test('A1: normaliza detalles REST reales anonimizados, fecha más reciente y fallback de trigger', async () => {
  const details = [
    { type: 'Temperature', details: { value: 18 }, dateTime: '2026-01-02T03:00:00-06:00', reasons: ['Latest'] },
    { type: 'Temperature', dateTime: '2026-01-02T08:00:00Z', reasons: ['Created'] },
    { dateTime: 'fecha-inválida' },
  ];
  const api = makeApi(() =>
    jsonRes(200, {
      data: [
        {
          alertId: 'alert-example',
          accountId: 123,
          deviceId: 'device-example',
          shipmentId: 'shipment-example',
          isClosed: false,
          details,
          trigger: { type: 'Fallback' },
          statusChanges: [],
          comments: [],
        },
        {
          alertId: 'trigger-example',
          isClosed: true,
          details: [{ dateTime: '2026-01-02T07:00:00Z' }],
          trigger: { type: 'Light' },
        },
        { alertId: 'legacy-example', type: 'Legacy', dateTime: '2026-01-01T12:00:00Z', details: [{ value: 3 }] },
      ],
    }),
  );
  const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
  const [actual, triggered, legacy] = await client.getShipmentAlerts('shipment-example');
  assert.equal(actual?.type, 'Temperature');
  assert.equal(actual.dateTime, '2026-01-02T03:00:00-06:00');
  assert.equal(actual.accountId, 123);
  assert.equal(actual.isClosed, false);
  assert.deepEqual(actual.details?.[0]?.value, { value: 18 });
  assert.equal(triggered?.type, 'Light');
  assert.equal(triggered.isClosed, true);
  assert.equal(legacy?.type, 'Legacy');
  assert.equal(legacy.dateTime, '2026-01-01T12:00:00Z');
  assert.equal(legacy.details?.[0]?.value, 3);
});

test('A2: normaliza accountName, measurementTime, battery e intervalo real sin perder campos previos (respaldo: forma supuesta de trackerData)', async () => {
  const api = makeApi((url) => {
    if (url.includes('/Accounts'))
      return jsonRes(200, {
        data: [
          { accountId: 123, accountName: 'Cuenta ficticia' },
          { id: 321, name: 'Anterior' },
        ],
      });
    if (url.includes('/trackerData'))
      return jsonRes(200, {
        data: [
          {
            deviceId: 'D1',
            measurementTime: '2026-01-02T03:00:00Z',
            processTime: '2026-01-02T03:05:00Z',
            temperature: 14,
            humidity: 32,
            light: 5,
            battery: 80,
          },
          { deviceId: 'D2', dateTime: '2026-01-01T03:00:00Z', batteryPercent: 34 },
        ],
      });
    if (url.includes('/Devices/'))
      return jsonRes(200, { deviceId: 'D1', accountId: 123, batteryPercent: '80', transmissionInterval: 25 });
    return jsonRes(200, {
      shipmentId: 'S1',
      publicShipmentId: 'P1',
      deviceIds: ['D1'],
      autoCompleteMinutesDelay: 90,
      shipmentLegs: [],
    });
  });
  const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
  assert.deepEqual(
    (await client.listAccounts()).map((a) => a.name),
    ['Cuenta ficticia', 'Anterior'],
  );
  const [point, previous] = await client.getShipmentTrackerData('P1');
  assert.equal(point?.entryTime, '2026-01-02T03:00:00Z');
  assert.equal(point.batteryPercent, 80);
  assert.equal(previous?.batteryPercent, 34);
  const shipment = await client.getShipment('P1');
  assert.equal(shipment.publicShipmentId, 'P1');
  assert.equal(shipment.autoCompleteHoursDelay, 1.5);
  const device = await client.getDevice('D1');
  assert.equal(device.batteryPercent, 80);
  assert.equal(device.transmissionIntervalMinutes, 25);
});

test('A3: solo lectura corta el PUT antes del transporte y conserva lecturas autenticadas', async () => {
  const api = makeApi(() => jsonRes(200, { data: [] }));
  const config = { ...CONFIG, readOnly: true };
  const client = new HttpTiveApiClient({ config, fetchFn: api.fetchFn, clock: api.clock });
  await assert.rejects(client.updateAlertStatus('S1', 'A1', 1), TiveApiError);
  assert.deepEqual(api.calls, []);
  await client.listShipments();
  assert.deepEqual(
    api.calls.map(({ method }) => method),
    ['POST', 'GET'],
  );
});

/** Respuesta 200 con el texto de una muestra real de `docs/payloads/rest/`, sin transformar. */
const sampleRes = (name: RestSampleName): Response =>
  new Response(restSampleText(name), { status: 200, headers: { 'content-type': 'application/json' } });

describe('R1 (#24): trackerData con la forma real (coordinates, location string, locationMethod)', () => {
  test('el segundo punto expone la ubicación y el primero, sin ubicación, conserva sus medidas', async () => {
    const api = makeApi(() => sampleRes('shipment-tracker-data.json'));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const [first, second] = await client.getShipmentTrackerData('muestra-200');
    assert.equal(second?.latitude, 10.002);
    assert.equal(second.longitude, -20.002);
    assert.equal(second.locationAddress, 'muestra-204');
    assert.equal(second.locationMethod, 'wifi');
    assert.equal(first?.entryTime, '2025-11-04T15:26:02Z');
    assert.equal(first.latitude, undefined);
    assert.equal(first.longitude, undefined);
    assert.equal(first.locationAddress, undefined);
    assert.equal(first.locationMethod, undefined);
    assert.equal(first.temperatureCelsius, 20002.5);
    assert.equal(first.batteryPercent, 20010);
  });
});

describe('R2 (#24): reglas tolerantes de la ubicación de un punto de trackerData', () => {
  const cases: ReadonlyArray<{
    readonly rule: string;
    readonly point: Record<string, unknown>;
    readonly expected: {
      latitude?: number;
      longitude?: number;
      locationAddress?: string;
      locationMethod?: string;
    };
  }> = [
    { rule: 'par incompleto', point: { coordinates: { latitude: 1 } }, expected: {} },
    { rule: 'par con un valor no numérico', point: { coordinates: { latitude: 'x', longitude: 2 } }, expected: {} },
    {
      rule: 'coordenadas como string numérico',
      point: { coordinates: { latitude: '10.5', longitude: '-20.5' } },
      expected: { latitude: 10.5, longitude: -20.5 },
    },
    {
      rule: 'respaldo: latitude y longitude en la raíz sin coordinates',
      point: { latitude: 3, longitude: 4 },
      expected: { latitude: 3, longitude: 4 },
    },
    {
      rule: 'location como objeto (E3)',
      point: {
        location: { coordinates: { latitude: 5, longitude: 6 }, formattedAddress: 'Calle 5', locationMethod: 'gps' },
      },
      expected: { latitude: 5, longitude: 6, locationAddress: 'Calle 5', locationMethod: 'gps' },
    },
    {
      rule: 'location objeto solo aporta lo que falta en la raíz',
      point: {
        coordinates: { latitude: 7, longitude: 8 },
        locationMethod: 'wifi',
        location: { coordinates: { latitude: 9, longitude: 10 }, formattedAddress: 'Calle 9', locationMethod: 'cel' },
      },
      expected: { latitude: 7, longitude: 8, locationAddress: 'Calle 9', locationMethod: 'wifi' },
    },
    { rule: 'textos vacíos o con solo espacios', point: { location: '   ', locationMethod: '' }, expected: {} },
    { rule: 'textos que no son string', point: { location: 42, locationMethod: true }, expected: {} },
    {
      rule: 'el cero es un dato (E6)',
      point: { coordinates: { latitude: 0, longitude: 0 } },
      expected: { latitude: 0, longitude: 0 },
    },
  ];

  for (const { rule, point, expected } of cases) {
    test(rule, async () => {
      const api = makeApi(() =>
        jsonRes(200, { data: [{ deviceId: 'D1', measurementTime: '2026-01-02T03:00:00Z', light: 5, ...point }] }),
      );
      const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
      const [mapped] = await client.getShipmentTrackerData('S1');
      assert.equal(mapped?.lightLux, 5);
      assert.deepEqual(
        {
          latitude: mapped.latitude,
          longitude: mapped.longitude,
          locationAddress: mapped.locationAddress,
          locationMethod: mapped.locationMethod,
        },
        {
          latitude: expected.latitude,
          longitude: expected.longitude,
          locationAddress: expected.locationAddress,
          locationMethod: expected.locationMethod,
        },
      );
    });
  }
});

describe('R3 (#24): objeto de ubicación compartido y dirección compuesta', () => {
  const field = (value: unknown, key: string): unknown => (value as Record<string, unknown>)[key];

  test('alertas: la primera fase de la primera alerta de shipment-alerts.json', async () => {
    const api = makeApi(() => sampleRes('shipment-alerts.json'));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const [alert] = await client.getShipmentAlerts('muestra-200');
    const location = alert?.details?.[0]?.location;
    assert.equal(location?.latitude, 10.016);
    assert.equal(location.longitude, -20.011);
    assert.equal(location.address, 'muestra-206');
    assert.equal(location.method, 'Unknown');
  });

  test('dispositivo: lastLocation de device-last-location.json compone la dirección objeto sin los vacíos', () => {
    const location = mapLocation(field(restSample('device-last-location.json'), 'lastLocation'));
    assert.equal(location?.latitude, 10.027);
    assert.equal(location.longitude, -20.019);
    assert.equal(location.address, 'muestra-210, muestra-211, muestra-212, muestra-213');
    assert.equal(location.method, 'gps');
  });

  test('estado del envío: currentLocation de shipment-status.json, sin método', () => {
    const location = mapLocation(field(restSample('shipment-status.json'), 'currentLocation'));
    assert.equal(location?.latitude, 10.027);
    assert.equal(location.longitude, -20.019);
    assert.equal(location.address, 'muestra-210, muestra-211, muestra-212, muestra-213');
    assert.equal(location.method, undefined);
  });

  test('direcciones objeto sintéticas: todos los campos en orden fijo, ninguno, y precedencia de claves', () => {
    const full = mapLocation({
      coordinates: { latitude: 1, longitude: 2 },
      address: {
        country: 'MX',
        postalCode: '01000',
        state: 'Estado',
        locality: ' Ciudad ',
        sublocality: 'Centro',
        street: 'Calle 1',
      },
    });
    assert.equal(full?.address, 'Calle 1, Centro, Ciudad, Estado, 01000, MX');
    assert.equal(mapLocation({ address: {} })?.address, undefined);
    assert.equal(mapLocation({ address: { street: '  ', country: '', state: 7 } })?.address, undefined);
    assert.equal(mapLocation({ formattedAddress: 'Formateada', address: 'Texto' })?.address, 'Formateada');
    assert.equal(mapLocation({ formattedAddress: ' ', address: 'Texto' })?.address, 'Texto');
    assert.equal(mapLocation({ address: '', formattedAddress: '' })?.address, undefined);
    assert.equal(mapLocation({ locationMethod: 'gps', method: 'wifi' })?.method, 'gps');
    assert.equal(mapLocation({ method: 'wifi' })?.method, 'wifi');
    assert.equal(mapLocation({ locationMethod: '' })?.method, undefined);
    assert.equal(mapLocation({ latitude: 3, longitude: 4 })?.latitude, 3);
    assert.equal(mapLocation('no es objeto'), undefined);
  });
});

describe('R4 (#24): lastLocation del dispositivo y estado del dispositivo con la forma real', () => {
  test('getDevice con device-last-location.json expone lastLocation sin cambiar el resto', async () => {
    const api = makeApi(() => sampleRes('device-last-location.json'));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const device = await client.getDevice('muestra-201');
    assert.equal(device.deviceId, 'muestra-201');
    assert.equal(device.transmissionIntervalMinutes, 20107);
    assert.equal(device.lastLocation?.latitude, 10.027);
    assert.equal(device.lastLocation.longitude, -20.019);
    assert.equal(device.lastLocation.address, 'muestra-210, muestra-211, muestra-212, muestra-213');
    assert.equal(device.lastLocation.method, 'gps');
  });

  test('listDevices con devices.json: sin lastLocation es undefined y el cero es un dato', async () => {
    const api = makeApi(() => sampleRes('devices.json'));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const [bare, , located] = await client.listDevices();
    assert.equal(bare?.deviceId, 'muestra-4');
    assert.equal(bare.lastLocation, undefined);
    assert.equal(bare.transmissionIntervalMinutes, 10009);
    assert.equal(located?.lastLocation?.latitude, 0);
    assert.equal(located.lastLocation.longitude, 0);
    assert.equal(
      located.lastLocation.address,
      'muestra-21, muestra-22, muestra-23, muestra-24, muestra-26, muestra-25',
    );
  });

  test('getDeviceStatus con la forma descrita en la exploración (sintética, no versionada)', async () => {
    const api = makeApi(() =>
      jsonRes(200, {
        currentLocation: {
          coordinates: { latitude: 10.5, longitude: -20.5 },
          address: { street: 'Calle 1', sublocality: '', locality: 'Ciudad', state: 'Estado', country: 'MX' },
          locationMethod: 'gps',
        },
        isAttachedToShipment: true,
        shipmentId: 'S1',
        lastUpdatedAt: '2026-01-02T03:04:05',
        temperature: 5.5,
        humidity: 40,
        light: 2,
        motion: 0,
        acceleration: 1,
        batteryPowerPercent: 77,
        estimatedBatteryLifeMinutes: 100,
      }),
    );
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const status = await client.getDeviceStatus('D1');
    assert.equal(status.deviceId, undefined);
    assert.equal(status.batteryPercent, 77);
    assert.equal(status.shipmentId, 'S1');
    assert.equal(status.temperatureCelsius, 5.5);
    assert.equal(status.currentLocation?.latitude, 10.5);
    assert.equal(status.currentLocation.longitude, -20.5);
    assert.equal(status.currentLocation.address, 'Calle 1, Ciudad, Estado, MX');
    assert.equal(status.currentLocation.method, 'gps');
  });
});

describe('R5 (#24): estado del envío con la forma real', () => {
  test('shipment-status.json da medidas current*, lastUpdatedAt y currentLocation', async () => {
    const api = makeApi(() => sampleRes('shipment-status.json'));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const status = await client.getShipmentStatus('muestra-200');
    assert.equal(status.temperatureCelsius, 20109.5);
    assert.equal(status.humidityPercent, 20110);
    assert.equal(status.lightLux, 20111.5);
    assert.equal(status.pressurePsi, undefined);
    assert.equal(status.lastUpdatedAt, '2025-11-04T19:19:38Z');
    assert.equal(status.currentLocation?.latitude, 10.027);
    assert.equal(status.currentLocation.longitude, -20.019);
    assert.equal(status.currentLocation.address, 'muestra-210, muestra-211, muestra-212, muestra-213');
    assert.equal(status.currentLocation.method, undefined);
  });

  test('respaldo: las claves que ya se leían tienen prioridad sobre current*', async () => {
    const api = makeApi(() => jsonRes(200, { temperatureCelsius: 4, currentTemperature: 99, humidity: 30 }));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const status = await client.getShipmentStatus('S1');
    assert.equal(status.temperatureCelsius, 4);
    assert.equal(status.humidityPercent, 30);
    assert.equal(status.currentLocation, undefined);
  });
});

describe('R6 (#24): publicShipmentId en las alertas REST', () => {
  test('shipment-alerts.json: shipmentId es otro identificador y publicShipmentId el de la ruta', async () => {
    const api = makeApi(() => sampleRes('shipment-alerts.json'));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const [first, second] = await client.getShipmentAlerts('muestra-200');
    assert.equal(first?.alertId, 'muestra-215');
    assert.equal(first.shipmentId, 'muestra-216');
    assert.equal(first.publicShipmentId, 'muestra-200');
    assert.equal(first.deviceId, 'muestra-201');
    assert.equal(first.details?.[1]?.location?.latitude, 10.021);
    assert.equal(first.details[1].location.longitude, -20.016);
    assert.equal(first.details[1].location.address, 'muestra-206');
    assert.equal(second?.publicShipmentId, 'muestra-200');
    assert.equal(second.details?.[0]?.location?.latitude, 10.018);
    assert.equal(second.details[0].location.method, 'Unknown');
  });

  test('getDeviceAlerts también expone publicShipmentId', async () => {
    const api = makeApi(() => sampleRes('shipment-alerts.json'));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const [first] = await client.getDeviceAlerts('muestra-201', { start: new Date('2025-11-04T00:00:00Z') });
    assert.equal(first?.shipmentId, 'muestra-216');
    assert.equal(first.publicShipmentId, 'muestra-200');
  });
});

describe('R21 (#24): el resto de muestras REST reales se mapean sin inventar ubicación', () => {
  test('device.json: sin lastLocation es undefined y la batería no numérica no se inventa', async () => {
    const api = makeApi(() => sampleRes('device.json'));
    const client = new HttpTiveApiClient({ config: CONFIG, fetchFn: api.fetchFn, clock: api.clock });
    const device = await client.getDevice('muestra-4');
    assert.equal(device.deviceId, 'muestra-4');
    assert.equal(device.lastLocation, undefined);
    assert.equal(device.batteryPercent, undefined);
  });

  test('shipments.json y device-alerts.json: páginas vacías dan listas vacías', async () => {
    const shipments = makeApi(() => sampleRes('shipments.json'));
    const shipmentClient = new HttpTiveApiClient({
      config: CONFIG,
      fetchFn: shipments.fetchFn,
      clock: shipments.clock,
    });
    assert.deepEqual(await shipmentClient.listShipments({ states: ['Active'] }), []);
    const alerts = makeApi(() => sampleRes('device-alerts.json'));
    const alertClient = new HttpTiveApiClient({ config: CONFIG, fetchFn: alerts.fetchFn, clock: alerts.clock });
    assert.deepEqual(await alertClient.getDeviceAlerts('muestra-4', { start: new Date('2025-11-04T00:00:00Z') }), []);
  });
});
