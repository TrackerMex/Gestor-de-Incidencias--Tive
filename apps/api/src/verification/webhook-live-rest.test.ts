import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { HttpTiveApiClient } from '@/tive-api/infrastructure/http-tive-api-client.ts';
import { test } from 'node:test';
import { discoverTestAccount, makeReadOnlyTransport } from './webhook-live-rest.ts';
import { createAnonymizer } from './webhook-live-evidence.ts';

test('R3: descubre Test por OAuth y GET sin cabecera de cuenta', async () => {
  const config = {
    baseUrl: 'https://api.tive.com/public/v3',
    clientId: 'fake-id',
    clientSecret: 'fake-secret',
    accountId: 1,
    timeoutMs: 500,
    tokenRefreshMarginS: 60,
  };
  const id = await discoverTestAccount(config, async (url, options) => {
    if (url.endsWith('/authenticate')) {
      assert.equal(options.method, 'POST');
      assert.ok(options.body instanceof FormData);
      assert.equal(options.body.get('grant_type'), 'client_credentials');
      return Response.json({ access_token: 'fake-token', expires_in: 3600 });
    }
    assert.equal(new URL(url).pathname, '/public/v3/Accounts');
    assert.equal(options.method, 'GET');
    assert.equal(new Headers(options.headers).has('x-tive-account-id'), false);
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer fake-token');
    return Response.json({
      data: [
        { accountId: 3, name: 'Otra' },
        { accountId: 8, accountName: 'Test' },
      ],
    });
  });
  assert.equal(id, 8);
});

test('R3: una cuenta Test ambigua se rechaza', async () => {
  const config = {
    baseUrl: 'https://api.tive.com/public/v3',
    clientId: 'fake-id',
    clientSecret: 'fake-secret',
    accountId: 1,
    timeoutMs: 500,
    tokenRefreshMarginS: 60,
  };
  await assert.rejects(
    discoverTestAccount(config, async (url) =>
      url.endsWith('/authenticate')
        ? Response.json({ access_token: 'fake-token', expires_in: 3600 })
        : Response.json({
            data: [
              { accountId: 8, name: 'Test' },
              { accountId: 9, name: 'Test' },
            ],
          }),
    ),
  );
});

test('R4: transporte rechaza escrituras y destinos ajenos antes de salir', async () => {
  let calls = 0;
  const fetchFn = makeReadOnlyTransport(() => {
    calls++;
    return Promise.resolve(Response.json({}));
  }).fetchFn;
  await assert.rejects(
    fetchFn('https://api.tive.com/public/v3/Shipments/test/alerts/test/status', { method: 'PUT', headers: {} }),
  );
  await assert.rejects(fetchFn('https://invalid.example/public/v3/Devices', { method: 'GET', headers: {} }));
  assert.equal(calls, 0);
});

test('R5: conserva la página original para la muestra y acota la lectura del cliente', async () => {
  const body = { data: [{ deviceId: 'private' }], next: 'https://api.tive.com/continuation' };
  const run = makeReadOnlyTransport((url) => {
    assert.equal(new URL(url).searchParams.get('PageSize'), '5');
    return Promise.resolve(Response.json(body));
  });
  const response = await run.fetchFn('https://api.tive.com/public/v3/Devices?PageSize=50', {
    method: 'GET',
    headers: {},
  });
  assert.deepEqual(await response.json(), { ...body, next: null });
  assert.deepEqual(run.reads[0], { route: '/Devices', status: 200, body });
});

test('R6: elimina campos de autenticación y cambia todos los datos privados sin perder estructura', () => {
  const source = {
    deviceId: 'private-device',
    accountId: 123456,
    dateTime: '2026-12-07T00:01:04.123456-06:00',
    readings: [
      { deviceId: 'private-device', location: { latitude: -80.125, address: 'private address' }, notes: null },
    ],
    'x-tive-signature': 'private-signature',
    headers: { Authorization: 'secret' },
    url: 'https://private.company/path',
    expires_in: null,
    enabled: true,
    empty: [],
  };
  const sample = createAnonymizer()(source) as typeof source;
  assert.notEqual(sample.deviceId, source.deviceId);
  assert.equal(sample.deviceId, sample.readings[0]?.deviceId);
  assert.notEqual(sample.accountId, source.accountId);
  assert.match(sample.dateTime, /^\d{4}-\d{2}-\d{2}T00:01:04\.123456-06:00$/);
  assert.notEqual(sample.dateTime, source.dateTime);
  assert.equal(sample.readings[0]?.notes, null);
  assert.equal(sample.enabled, true);
  assert.deepEqual(sample.empty, []);
  assert.doesNotMatch(JSON.stringify(sample), /private|authorization|signature|secret/i);
});

test('R4: las lecturas de dispositivos llevan la cuenta, el token y un rango acotado', async () => {
  const config = {
    baseUrl: 'https://api.tive.com/public/v3',
    clientId: 'fake-id',
    clientSecret: 'fake-secret',
    accountId: 8,
    timeoutMs: 500,
    tokenRefreshMarginS: 60,
  };
  const transport = makeReadOnlyTransport((url, options) => {
    const target = new URL(url);
    if (target.pathname.endsWith('/authenticate'))
      return Promise.resolve(Response.json({ access_token: 'fake-token', expires_in: 3600 }));
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    const headers = new Headers(options.headers);
    assert.equal(headers.get('x-tive-account-id'), '8');
    assert.equal(headers.get('authorization'), 'Bearer fake-token');
    assert.equal(target.pathname, '/public/v3/Devices/device%20test/alerts');
    assert.ok(target.searchParams.has('Start'));
    assert.ok(target.searchParams.has('End'));
    return Promise.resolve(Response.json({ data: [] }));
  }, 0);
  const client = new HttpTiveApiClient({ config, fetchFn: transport.fetchFn });
  await client.getDeviceAlerts('device test', {
    start: new Date('2026-01-01T00:00:00Z'),
    end: new Date('2026-01-02T00:00:00Z'),
  });
  assert.deepEqual(
    transport.reads.map(({ route, status }) => [route, status]),
    [
      ['/authenticate', 200],
      ['/Devices/{deviceId}/alerts', 200],
    ],
  );
});

test('R5: el índice separa ejemplos locales de respuestas REST y declara la fase diferida', async () => {
  const root = new URL('../../../../docs/payloads/', import.meta.url);
  const index = await readFile(new URL('README.md', root), 'utf8');
  assert.match(index, /## Origen local/);
  assert.match(index, /## Respuestas REST reales/);
  assert.match(index, /## Evidencias diferidas/);
  for (const [group, names] of [
    ['local', ['tracker', 'shipment', 'alert']],
    ['rest', ['devices', 'device', 'shipments', 'device-alerts']],
  ] as const) {
    for (const name of names) {
      const path = `${group}/${name}.json`;
      assert.ok(index.includes(path));
      const body = await readFile(new URL(path, root), 'utf8');
      assert.doesNotThrow(() => JSON.parse(body));
    }
  }
});
