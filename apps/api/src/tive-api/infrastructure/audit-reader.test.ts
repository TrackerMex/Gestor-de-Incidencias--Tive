import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAuditReader } from './audit-reader.ts';
import type { FetchFn, TiveClock } from './tive-transport.ts';

function setup(...responses: Response[]) {
  const calls: Parameters<FetchFn>[] = [];
  const waits: number[] = [];
  let now = Date.UTC(2026, 0, 2);
  const clock: TiveClock = {
    now: () => now,
    async sleep(ms) {
      waits.push(ms);
      now += ms;
    },
  };
  const reader = createAuditReader({
    clientId: 'client',
    clientSecret: 'secret',
    clock,
    async fetchFn(url, init) {
      calls.push([url, init]);
      if (init.method === 'POST') return Response.json({ access_token: 'token', expires_in: '3600' });
      return responses.shift() ?? new Response(null, { status: 404 });
    },
  });
  return { reader, calls, waits };
}

test('R3: rechaza rutas ajenas y cuentas inválidas antes de autenticar', async () => {
  const { reader, calls } = setup();
  for (const path of [
    'https://other.test',
    '/Devices?any=1',
    '/authenticate',
    '/Devices/a/addAlertPresets',
    '/Devices/../Accounts',
    '/Devices/%2e%2e',
    '/Devices/%252f',
    '/Devices/%2f',
    '/Shipments/1\\a',
    '/Webhooks',
    '/AlertPresets/1/Alerts',
  ]) {
    assert.deepEqual((await reader.read(path, '24')).errors, ['invalid_route']);
  }
  for (const account of [undefined, '', '9999999999', '012', '1\n']) {
    assert.deepEqual((await reader.read('/Devices', account)).errors, ['invalid_route']);
  }
  assert.equal(calls.length, 0);
});

test('R3: origen fijo, OAuth y GET sin redirecciones ni cambios de entorno', async () => {
  const env = { ...process.env };
  const { reader, calls } = setup(
    Response.json({ data: [] }),
    Response.json({ id: 2 }),
    Response.redirect('https://other.test'),
  );
  assert.deepEqual((await reader.read('/Accounts')).errors, []);
  assert.deepEqual((await reader.read('/AlertPresets/2', '24')).rows, [{ id: 2 }]);
  assert.deepEqual((await reader.read('/Devices', '32')).errors, ['http_302']);
  assert.deepEqual(
    calls.map(([url, init]) => [
      new URL(url).origin,
      new URL(url).pathname,
      init.method,
      init.redirect,
      init.headers['x-tive-account-id'],
    ]),
    [
      ['https://api.tive.com', '/public/v3/authenticate', 'POST', 'error', undefined],
      ['https://api.tive.com', '/public/v3/Accounts', 'GET', 'error', undefined],
      ['https://api.tive.com', '/public/v3/AlertPresets/2', 'GET', 'error', '24'],
      ['https://api.tive.com', '/public/v3/Devices', 'GET', 'error', '32'],
    ],
  );
  assert.equal(calls[1]?.[1].headers['authorization'], 'Bearer token');
  assert.deepEqual({ ...process.env }, env);
});

test('R4: reconstruye páginas en el origen autorizado y conserva resultados parciales', async () => {
  const { reader, calls } = setup(
    Response.json({ data: [{ id: 1 }], pageNumber: 1, totalRecords: 3, next: 'https://other.test' }),
    Response.json({ data: [{ id: 2 }], pageNumber: 2, totalRecords: 3 }),
    new Response('private', { status: 403 }),
    Response.json({ data: [] }),
  );
  assert.deepEqual(await reader.read('/AlertPresets', '24'), {
    rows: [{ id: 1 }, { id: 2 }],
    requests: 3,
    errors: ['http_403'],
  });
  assert.deepEqual(
    calls.slice(1).map(([url]) => url),
    [1, 2, 3].map((page) => 'https://api.tive.com/public/v3/AlertPresets?PageNumber=' + page + '&PageSize=50'),
  );
  assert.deepEqual(await reader.read('/Devices', '25'), { rows: [], requests: 1, errors: [] });
});

test('R4: una página repetida, inválida o en exceso no se cuenta como completa', async () => {
  const first = { data: [{ id: 1 }], next: 'page2' };
  const { reader } = setup(
    Response.json(first),
    Response.json({ ...first, next: 'page3' }),
    Response.json({ data: [null] }),
    Response.json({}),
    Response.json({ data: [], totalRecords: 2 }),
  );
  assert.deepEqual(await reader.read('/Devices', '24'), { rows: [{ id: 1 }], errors: ['repeated_page'], requests: 2 });
  for (let i = 0; i < 3; i++) assert.deepEqual((await reader.read('/Devices', '24')).errors, ['invalid_page']);
  const many = setup(...Array.from({ length: 100 }, (_, id) => Response.json({ data: [{ id }], totalRecords: 101 })));
  const result = await many.reader.read('/Accounts');
  assert.deepEqual(result.errors, ['page_limit']);
  assert.equal(result.rows.length, 100);
});

test('R4: respeta Retry-After, acota reintentos y no reduce una espera excesiva', async () => {
  const limited = (seconds: string) => new Response(null, { status: 429, headers: { 'Retry-After': seconds } });
  const { reader, waits } = setup(
    limited('2'),
    Response.json({ data: [] }),
    limited('300'),
    ...Array.from({ length: 4 }, () => limited('1')),
  );
  assert.deepEqual(await reader.read('/Accounts'), { rows: [], requests: 2, errors: [] });
  assert.deepEqual(await reader.read('/Accounts'), { rows: [], requests: 1, errors: ['http_429'] });
  assert.deepEqual(await reader.read('/Accounts'), { rows: [], requests: 4, errors: ['http_429'] });
  assert.deepEqual(waits, [2000, 1000, 1000, 1000]);
});

test('R4: mantiene el intervalo UTC al paginar las alertas de dispositivo y envío', async () => {
  for (const path of ['/Devices/id%20one/Alerts', '/Shipments/ship/alerts']) {
    const { reader, calls } = setup(
      Response.json({ data: [{ id: 1 }], next: 'next' }),
      Response.json({ data: [{ id: 2 }] }),
    );
    assert.deepEqual((await reader.read(path, '24')).errors, []);
    assert.equal(calls.length, 3);
    for (const [url] of calls.slice(1)) {
      const page = new URL(url);
      assert.ok(page.pathname.endsWith('/alerts'));
      assert.equal(page.searchParams.get('Start'), '2026-01-01T00:00:00.000Z');
      assert.equal(page.searchParams.get('End'), '2026-01-02T00:00:00.000Z');
    }
  }
});

test('R4: el límite preventivo agrupa detalles por ruta y cuenta', async () => {
  const { reader, waits } = setup(...Array.from({ length: 102 }, (_, id) => Response.json({ id })));
  for (let i = 0; i < 100; i++) await reader.read('/Devices/' + i, '24');
  await reader.read('/Devices/100', '25');
  assert.deepEqual(waits, []);
  await reader.read('/Devices/101', '24');
  assert.deepEqual(waits, [60000]);
});

test('R4: conserva el total anunciado si falta en la página siguiente', async () => {
  const { reader } = setup(
    Response.json({ data: [{ id: 1 }], totalRecords: 3 }),
    Response.json({ data: [{ id: 2 }] }),
    Response.json({ data: [{ id: 3 }] }),
  );
  assert.deepEqual(await reader.read('/Devices', '24'), {
    rows: [{ id: 1 }, { id: 2 }, { id: 3 }],
    errors: [],
    requests: 3,
  });
});

test('R3 R5 (#29): fija la ventana de la ejecución y conserva Retry-After por cuenta y ruta', async () => {
  const { reader, calls } = setup(
    new Response(null, { status: 429, headers: { 'Retry-After': '300' } }),
    Response.json({ data: [] }),
    Response.json({ data: [] }),
  );
  const end = Date.UTC(2025, 11, 30);
  const result = await reader.read('/Devices/a/alerts', '24', end);
  assert.equal(result.retryAt, Date.UTC(2026, 0, 2, 0, 5));
  assert.deepEqual(await reader.read('/Devices/b/alerts', '24', end), { ...result, requests: 0 });
  assert.equal(calls.length, 2);
  assert.equal((await reader.read('/Devices/b/alerts', '25', end)).errors.length, 0);
  assert.equal((await reader.read('/Shipments/a/alerts', '24', end)).errors.length, 0);
  for (const [url] of calls.slice(1)) {
    const page = new URL(url);
    assert.equal(page.searchParams.get('Start'), '2025-12-29T00:00:00.000Z');
    assert.equal(page.searchParams.get('End'), '2025-12-30T00:00:00.000Z');
  }
});
test('R11 (#29): cancela páginas pendientes al revocar la sesión', async () => {
  const { reader, calls } = setup(
    Response.json({ data: [{ id: 1 }], next: 'page2' }),
    Response.json({ data: [{ id: 2 }] }),
  );
  const result = await reader.read('/Devices', '24', Date.now(), async () => calls.length < 2);
  assert.equal(calls.length, 2);
  assert.ok(result.errors.length);
});
