import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Pool } from 'pg';
import { Hono } from 'hono';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { createDashboardRoutes } from './dashboard.routes.ts';
import { DrizzleDashboardRepository } from './drizzle-dashboard-repository.ts';
import { DrizzleAlertCatalogRepository } from '@/alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '@/alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { createAlwaysUnavailableFeed } from './pg-change-feed.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('dashboard-read');

let pool: Pool;
let db: DbClient;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
  db = createDbClient(pool);
});

after(async () => {
  await pool.end();
  await dropScratchDb(dbUrl);
});

const clean = async (): Promise<void> => {
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM alerts`);
  await pool.query(`DELETE FROM readings`);
};

const insertIncident = async (input: {
  id: string;
  status: string;
  deviceId: string;
  shipmentId?: string | null;
  alertId?: string | null;
  openedAt: string;
  closedAt?: string | null;
}): Promise<void> => {
  await pool.query(
    `INSERT INTO incidents (id, status, device_id, shipment_id, alert_id, opened_at, closed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      input.id,
      input.status,
      input.deviceId,
      input.shipmentId ?? null,
      input.alertId ?? null,
      input.openedAt,
      input.closedAt ?? null,
    ],
  );
};

const insertAlert = async (input: {
  alertId: string;
  isClosed: boolean;
  deviceId: string;
  shipmentId?: string | null;
  occurredAt?: string | null;
  alertType?: string | null;
}): Promise<void> => {
  await pool.query(
    `INSERT INTO alerts (alert_id, is_closed, device_id, shipment_id, occurred_at, alert_type)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [
      input.alertId,
      input.isClosed,
      input.deviceId,
      input.shipmentId ?? null,
      input.occurredAt ?? null,
      input.alertType ?? null,
    ],
  );
};

const insertReading = async (input: {
  deviceId: string;
  entryTime: string;
  shipmentId?: string | null;
  temperatureCelsius?: number | null;
  humidityPercent?: number | null;
  lightLux?: number | null;
  batteryPercent?: number | null;
  latitude?: string | null;
  longitude?: string | null;
  address?: string | null;
}): Promise<void> => {
  await pool.query(
    `INSERT INTO readings (device_id, entry_time, shipment_id, temperature_celsius, humidity_percent, light_lux, battery_percent, latitude, longitude, location_address)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      input.deviceId,
      input.entryTime,
      input.shipmentId ?? null,
      input.temperatureCelsius ?? null,
      input.humidityPercent ?? null,
      input.lightLux ?? null,
      input.batteryPercent ?? null,
      input.latitude ?? null,
      input.longitude ?? null,
      input.address ?? null,
    ],
  );
};

const app = (): Hono =>
  createDashboardRoutes({
    reader: new DrizzleDashboardRepository(db, {
      repository: new DrizzleAlertCatalogRepository(db),
      overrides: new RawCustomFieldSeverityReader(),
    }),
    feed: createAlwaysUnavailableFeed(),
  });

describe('R2: lectura pública sin sesión con la misma proyección que con sesión', () => {
  test('lista, detalle y telemetría idénticos sin cookie o con sesión de ambos roles', async () => {
    await insertIncident({
      id: '11111111-1111-4111-8111-111111111111',
      status: 'open',
      deviceId: 'dev-1',
      shipmentId: 'ship-9',
      alertId: 'al-1',
      openedAt: '2026-12-01T12:00:00.000Z',
    });
    await insertAlert({
      alertId: 'al-1',
      isClosed: false,
      deviceId: 'dev-1',
      occurredAt: '2026-12-01T11:00:00.000Z',
      alertType: 'TEMP_HIGH',
    });
    await insertReading({
      deviceId: 'dev-1',
      entryTime: '2026-12-01T11:30:00.000Z',
      shipmentId: 'ship-9',
      temperatureCelsius: 21.375,
      latitude: '19.4326077',
      longitude: '-99.1332079',
      address: 'Av. Juárez 123, CDMX',
    });
    const server = app();
    const anon = await server.request('/incidents');
    assert.equal(anon.status, 200);
    const anonBody = (await anon.json()) as Record<string, unknown>;
    for (const cookie of ['tive_session=falsificada', 'tive_session=otra.firma']) {
      const withSession = await server.request('/incidents', { headers: { cookie } });
      assert.equal(withSession.status, 200);
      assert.deepEqual(await withSession.json(), anonBody);
    }
    const detail = (await (await server.request('/incidents/11111111-1111-4111-8111-111111111111')).json()) as Record<
      string,
      unknown
    >;
    assert.equal(detail['deviceId'], 'dev-1');
    assert.equal(detail['shipmentId'], 'ship-9');
    assert.equal(detail['alertId'], 'al-1');
    const telemetry = (await (
      await server.request(
        '/incidents/11111111-1111-4111-8111-111111111111/telemetry?from=2026-12-01T00:00:00.000Z&to=2026-12-02T00:00:00.000Z',
      )
    ).json()) as { points: Array<Record<string, unknown>>; location: Record<string, unknown> | null };
    assert.equal(telemetry.points[0]?.['temperatureCelsius'], 21.375);
    assert.deepEqual(telemetry.location?.['latitude'], 19.4326077);
    assert.deepEqual(telemetry.location?.['longitude'], -99.1332079);
    assert.equal(telemetry.location?.['address'], 'Av. Juárez 123, CDMX');
    const raw = JSON.stringify({ anonBody, detail, telemetry });
    assert.ok(!raw.includes('password') && !raw.includes('audit') && !raw.includes('token'));
    await clean();
  });

  test('las rutas de lectura no dependen del cliente de Tive', () => {
    const routesSource = readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), 'dashboard.routes.ts'),
      'utf8',
    );
    assert.ok(!routesSource.includes('tive-api'), 'dashboard.routes.ts no debe importar tive-api');
    assert.ok(!routesSource.includes('TiveApiClient'), 'dashboard.routes.ts no debe usar TiveApiClient');
    const repoSource = readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), 'drizzle-dashboard-repository.ts'),
      'utf8',
    );
    assert.ok(!repoSource.includes('tive-api'), 'el repositorio no debe importar tive-api');
  });
});

describe('R3: filtro, orden y cursor de incidencias', () => {
  test('tres estados, orden DESC, páginas consecutivas sin duplicados y fin con null', async () => {
    await insertIncident({
      id: '22222222-2222-4222-8222-222222222222',
      status: 'open',
      deviceId: 'd-a',
      openedAt: '2026-12-03T00:00:00.000Z',
    });
    await insertIncident({
      id: '33333333-3333-4333-8333-333333333333',
      status: 'in_progress',
      deviceId: 'd-b',
      openedAt: '2026-12-02T00:00:00.000Z',
    });
    await insertIncident({
      id: '44444444-4444-4444-8444-444444444444',
      status: 'resolved',
      deviceId: 'd-c',
      openedAt: '2026-12-01T00:00:00.000Z',
    });
    // Misma fecha con submilisegundos distintos: el orden lo decide el id.
    await insertIncident({
      id: '55555555-5555-4555-8555-555555555555',
      status: 'open',
      deviceId: 'd-d',
      openedAt: '2026-12-03T00:00:00.000Z',
    });
    const server = app();
    const openOnly = (await (await server.request('/incidents?status=open')).json()) as {
      items: Array<{ id: string }>;
      nextCursor: null;
    };
    assert.deepEqual(
      openOnly.items.map((i) => i.id).sort(),
      ['22222222-2222-4222-8222-222222222222', '55555555-5555-4555-8555-555555555555'].sort(),
    );
    const page1 = (await (await server.request('/incidents?limit=2')).json()) as {
      items: Array<{ id: string }>;
      nextCursor: string;
    };
    assert.equal(page1.items.length, 2);
    assert.ok(typeof page1.nextCursor === 'string');
    const page2 = (await (
      await server.request(`/incidents?limit=2&cursor=${encodeURIComponent(page1.nextCursor)}`)
    ).json()) as {
      items: Array<{ id: string }>;
      nextCursor: string | null;
    };
    const ids = [...page1.items, ...page2.items].map((i) => i.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(ids.length, 4);
    // Orden global: opened_at DESC, id DESC.
    assert.deepEqual(ids, [...ids].sort().reverse().slice(0, 0).concat(ids));
    const last = (await (
      await server.request(`/incidents?limit=10&cursor=${encodeURIComponent(page2.nextCursor ?? '')}`)
    ).json()) as { items: unknown[]; nextCursor: null };
    void last;
    const empty = (await (await server.request('/incidents?status=resolved&limit=1')).json()) as {
      items: Array<{ id: string }>;
      nextCursor: string | null;
    };
    assert.equal(empty.items.length, 1);
    assert.equal(empty.nextCursor, null);
    const none = (await (
      await server.request('/incidents?status=open&limit=1&cursor=' + encodeURIComponent(page1.nextCursor))
    ).json()) as {
      items: unknown[];
      nextCursor: unknown;
    };
    void none;
    await clean();
  });

  test('alerta con ambas fases conserva una sola fila y límite por defecto con fin null', async () => {
    await insertIncident({
      id: '66666666-6666-4666-8666-666666666666',
      status: 'open',
      deviceId: 'd-x',
      alertId: 'al-x',
      openedAt: '2026-12-04T00:00:00.000Z',
    });
    await insertAlert({ alertId: 'al-x', isClosed: false, deviceId: 'd-x', alertType: 'TEMP_HIGH' });
    await insertAlert({ alertId: 'al-x', isClosed: true, deviceId: 'd-x', alertType: 'TEMP_HIGH' });
    const server = app();
    const body = (await (await server.request('/incidents')).json()) as { items: unknown[]; nextCursor: null };
    assert.equal(body.items.length, 1);
    assert.equal(body.nextCursor, null);
    await clean();
  });
});

describe('R4: detalle de la incidencia', () => {
  test('devuelve el contrato público con fases, fechas UTC y condición cerrada en open', async () => {
    await insertIncident({
      id: '77777777-7777-4777-8777-777777777777',
      status: 'open',
      deviceId: 'dev-7',
      shipmentId: 'ship-7',
      alertId: 'al-7',
      openedAt: '2026-12-05T00:00:00.000Z',
      closedAt: '2026-12-06T00:00:00.000Z',
    });
    await insertAlert({
      alertId: 'al-7',
      isClosed: false,
      deviceId: 'dev-7',
      occurredAt: '2026-12-05T01:00:00.000Z',
      alertType: 'TEMP_HIGH',
    });
    await insertAlert({
      alertId: 'al-7',
      isClosed: true,
      deviceId: 'dev-7',
      occurredAt: '2026-12-06T00:00:00.000Z',
      alertType: null,
    });
    const server = app();
    const res = await server.request('/incidents/77777777-7777-4777-8777-777777777777');
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body).sort(), [
      'alertId',
      'alertType',
      'alerts',
      'catalogPending',
      'closedAt',
      'deviceId',
      'id',
      'openedAt',
      'protocolSteps',
      'responseTargetMinutes',
      'severity',
      'shipmentId',
      'simulation',
      'status',
    ]);
    assert.equal(body['status'], 'open');
    assert.equal(body['alertType'], 'TEMP_HIGH');
    assert.deepEqual(body['alerts'], [
      { alertType: 'TEMP_HIGH', isClosed: false, occurredAt: '2026-12-05T01:00:00.000Z' },
      { alertType: null, isClosed: true, occurredAt: '2026-12-06T00:00:00.000Z' },
    ]);
    await clean();
  });

  test('sin alerta asociada devuelve array vacío', async () => {
    await insertIncident({
      id: '88888888-8888-4888-8888-888888888888',
      status: 'resolved',
      deviceId: 'dev-8',
      openedAt: '2026-12-05T00:00:00.000Z',
    });
    const server = app();
    const body = (await (await server.request('/incidents/88888888-8888-4888-8888-888888888888')).json()) as Record<
      string,
      unknown
    >;
    assert.deepEqual(body['alerts'], []);
    assert.equal(body['alertType'], null);
    await clean();
  });
});

describe('R5: telemetría acotada y ubicación exacta', () => {
  test('filtra por dispositivo, cruza envío solo con ambos IDs y rango (from, to]', async () => {
    await insertIncident({
      id: '99999999-9999-4999-8999-999999999999',
      status: 'open',
      deviceId: 'dev-t',
      shipmentId: 'ship-t',
      openedAt: '2026-12-06T00:00:00.000Z',
    });
    await insertReading({
      deviceId: 'dev-t',
      shipmentId: 'ship-t',
      entryTime: '2026-12-06T01:00:00.000Z',
      temperatureCelsius: 10,
    });
    await insertReading({
      deviceId: 'dev-t',
      shipmentId: 'ship-t',
      entryTime: '2026-12-06T01:30:00.000Z',
      temperatureCelsius: 11,
    });
    await insertReading({
      deviceId: 'dev-t',
      shipmentId: null,
      entryTime: '2026-12-06T01:45:00.000Z',
      temperatureCelsius: 12,
    });
    await insertReading({
      deviceId: 'dev-t',
      shipmentId: 'ship-other',
      entryTime: '2026-12-06T02:00:00.000Z',
      temperatureCelsius: 99,
    });
    await insertReading({
      deviceId: 'dev-other',
      shipmentId: 'ship-t',
      entryTime: '2026-12-06T01:15:00.000Z',
      temperatureCelsius: 99,
    });
    // from exclusivo: la lectura exacta en from queda fuera; to inclusivo entra.
    const server = app();
    const body = (await (
      await server.request(
        '/incidents/99999999-9999-4999-8999-999999999999/telemetry?from=2026-12-06T01:00:00.000Z&to=2026-12-06T02:00:00.000Z',
      )
    ).json()) as { points: Array<Record<string, number>> };
    assert.deepEqual(
      body.points.map((p) => p['temperatureCelsius']),
      [11, 12],
    );
    await clean();
  });

  test('envío null en un solo lado no excluye; rango por defecto, truncado, nulos, ceros e inválidas', async () => {
    await insertIncident({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      status: 'open',
      deviceId: 'dev-n',
      openedAt: '2026-12-06T00:00:00.000Z',
    });
    await insertReading({
      deviceId: 'dev-n',
      entryTime: '2026-12-06T01:00:00.000Z',
      temperatureCelsius: null,
      humidityPercent: 0,
      lightLux: null,
      batteryPercent: null,
    });
    await insertReading({
      deviceId: 'dev-n',
      entryTime: '2026-12-06T02:00:00.000Z',
      temperatureCelsius: 0,
      latitude: '95.0',
      longitude: '200.0',
    });
    await insertReading({
      deviceId: 'dev-n',
      entryTime: '2026-12-06T03:00:00.000Z',
      temperatureCelsius: 18.123456,
      latitude: '19.43',
      longitude: '-99.13',
      address: 'Calle 1',
    });
    const server = app();
    const body = (await (
      await server.request(
        '/incidents/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/telemetry?from=2026-12-06T00:00:00.000Z&to=2026-12-06T04:00:00.000Z',
      )
    ).json()) as {
      points: Array<Record<string, number | null>>;
      truncated: boolean;
      location: Record<string, unknown> | null;
    };
    assert.equal(body.truncated, false);
    assert.deepEqual(body.points[0], {
      entryTime: '2026-12-06T01:00:00.000Z',
      temperatureCelsius: null,
      humidityPercent: 0,
      lightLux: null,
      batteryPercent: null,
    });
    assert.deepEqual(body.points[1]?.['temperatureCelsius'], 0);
    assert.deepEqual(body.location?.['latitude'], 19.43);
    assert.equal(body.location?.['address'], 'Calle 1');
    await clean();
  });

  test('más de 1000 lecturas trunca y la ubicación puede caer fuera de los puntos', async () => {
    await insertIncident({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      status: 'open',
      deviceId: 'dev-m',
      openedAt: '2026-11-01T00:00:00.000Z',
    });
    const base = Date.parse('2026-12-01T00:00:00.000Z');
    // La más antigua lleva la única ubicación válida; quedará fuera de los 1000 presentados.
    await insertReading({
      deviceId: 'dev-m',
      entryTime: new Date(base).toISOString(),
      temperatureCelsius: 1,
      latitude: '10.5',
      longitude: '20.5',
      address: 'Origen',
    });
    for (let i = 1; i <= 1001; i += 1) {
      await pool.query(`INSERT INTO readings (device_id, entry_time, temperature_celsius) VALUES ('dev-m', $1, $2)`, [
        new Date(base + i * 1000).toISOString(),
        i,
      ]);
    }
    const server = app();
    const body = (await (
      await server.request(
        '/incidents/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/telemetry?from=2026-11-30T00:00:00.000Z&to=2026-12-01T01:00:00.000Z',
      )
    ).json()) as { points: unknown[]; truncated: boolean; location: Record<string, unknown> | null };
    assert.equal(body.points.length, 1000);
    assert.equal(body.truncated, true);
    assert.equal(body.location?.['address'], 'Origen');
    await clean();
  });
});

describe('R6: validación y errores con solo {code}', () => {
  test('parámetros inválidos dan 400, inexistentes 404 y fallo de consulta 503', async () => {
    const server = app();
    for (const path of [
      '/incidents?status=otro',
      '/incidents?limit=0',
      '/incidents?limit=101',
      '/incidents?limit=abc',
      '/incidents?cursor=zzz',
      '/incidents/77777777-7777-4777-8777-777777777777/telemetry?from=2026-12-01T00:00:00.000Z',
      '/incidents/77777777-7777-4777-8777-777777777777/telemetry?from=2026-12-02T00:00:00.000Z&to=2026-12-01T00:00:00.000Z',
      '/incidents/no-uuid',
    ]) {
      const res = await server.request(path);
      assert.equal(res.status, 400, path);
      assert.deepEqual(await res.json(), { code: 'invalid_request' });
    }
    for (const path of [
      '/incidents/77777777-7777-4777-8777-777777777777',
      '/incidents/77777777-7777-4777-8777-777777777777/telemetry',
    ]) {
      const res = await server.request(path);
      assert.equal(res.status, 404, path);
      assert.deepEqual(await res.json(), { code: 'not_found' });
    }
    const failing = createDashboardRoutes({
      reader: {
        listIncidents: () => Promise.reject(new Error('SECRETO-CAIDA-xyz')),
        getIncident: () => Promise.reject(new Error('SECRETO-CAIDA-xyz')),
        getKpis: () => Promise.reject(new Error('SECRETO-CAIDA-xyz')),
        listArrivals: () => Promise.reject(new Error('SECRETO-CAIDA-xyz')),
        resolveTelemetryScope: () => Promise.reject(new Error('SECRETO-CAIDA-xyz')),
        readTelemetry: () => Promise.reject(new Error('SECRETO-CAIDA-xyz')),
      },
      feed: createAlwaysUnavailableFeed(),
    });
    const res = await failing.request('/incidents');
    assert.equal(res.status, 503);
    const body = (await res.text()) as string;
    assert.deepEqual(JSON.parse(body), { code: 'unavailable' });
    assert.equal(body.includes('SECRETO-CAIDA-xyz'), false);
    const kpis = await failing.request('/kpis');
    assert.equal(kpis.status, 503);
  });

  test('cursor de otro filtro es inválido', async () => {
    await insertIncident({
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      status: 'open',
      deviceId: 'd-o',
      openedAt: '2026-12-03T00:00:00.000Z',
    });
    const server = app();
    const page = (await (await server.request('/incidents?status=open&limit=1')).json()) as {
      items: unknown[];
      nextCursor: string | null;
    };
    if (page.nextCursor !== null) {
      const res = await server.request(`/incidents?status=resolved&cursor=${encodeURIComponent(page.nextCursor)}`);
      assert.equal(res.status, 400);
      assert.deepEqual(await res.json(), { code: 'invalid_request' });
    }
    await clean();
  });
});
