import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import type { NormalizedAlert, NormalizedReading } from '@/processing/domain/normalize.ts';
import { DrizzleReadingStore } from '@/processing/infrastructure/drizzle-reading-store.ts';
import { DrizzleAlertStore } from '@/processing/infrastructure/drizzle-alert-store.ts';
import { DrizzleIncidentRecords } from '@/incidents/infrastructure/drizzle-incident-records.ts';
import { createIncidentLifecycle } from '@/incidents/application/manage-incident.use-case.ts';
import { RunReconciliationRound } from '@/reconciliation/application/run-reconciliation-round.use-case.ts';
import { DrizzleCheckpointStore } from './drizzle-checkpoint-store.ts';
import { HttpTiveApiClient } from '@/tive-api/infrastructure/http-tive-api-client.ts';
import type { FetchFn } from '@/tive-api/infrastructure/tive-transport.ts';
import { DrizzleDashboardRepository } from '@/dashboard/infrastructure/drizzle-dashboard-repository.ts';
import { GetIncidentTelemetry } from '@/dashboard/application/get-incident-telemetry.use-case.ts';
import { DrizzleAlertCatalogRepository } from '@/alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '@/alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { restSampleText } from '@/test-support/rest-samples.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('reconciliation-round');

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

const T1 = new Date('2026-12-07T20:00:00.000Z');
const T2 = new Date('2026-12-07T23:00:00.000Z');

const webhookReading = (entryTime: Date): NormalizedReading => ({
  deviceId: 'D1',
  entryTime,
  shipmentId: 'S1',
  source: 'webhook',
  temperatureCelsius: 21,
  temperatureFahrenheit: 69.8,
  humidityPercent: 55,
  pressurePsi: null,
  lightLux: null,
  batteryPercent: 80,
  isCharging: false,
  latitude: 19.4,
  longitude: -99.1,
  locationAddress: 'CDMX',
  locationMethod: 'gps',
  raw: { DeviceId: 'D1' },
});

const webhookAlert = (alertId: string, isClosed: boolean): NormalizedAlert => ({
  alertId,
  isClosed,
  deviceId: 'D1',
  shipmentId: 'S1',
  occurredAt: T1,
  alertType: 'TEMP_HIGH',
  source: 'webhook',
  raw: { Alert: { AlertId: alertId } },
});

/** Transporte falso de #5: repite lo del webhook y añade datos más nuevos. */
const fakeTive = (): TiveApiClient => {
  const boom = (): Promise<never> => Promise.reject(new Error('no usado'));
  return {
    listAccounts: () => boom(),
    listShipments: (params) => {
      const states = params?.states ?? [];
      if (states.includes('Completed')) return Promise.resolve([]);
      return Promise.resolve([{ shipmentId: 'S1', deviceIds: ['D1'] }]);
    },
    getShipment: () => boom(),
    getShipmentStatus: () => boom(),
    // Ubicación con los nombres del dominio (#24, R21): no pisa la fila del webhook (R9).
    getShipmentTrackerData: () =>
      Promise.resolve([
        {
          deviceId: 'D1',
          entryTime: '2026-12-07T20:00:00Z',
          temperatureCelsius: 21,
          latitude: 20.5,
          longitude: -100.5,
          locationAddress: 'Dirección api',
          locationMethod: 'wifi',
        },
        {
          deviceId: 'D1',
          entryTime: '2026-12-07T23:00:00Z',
          temperatureCelsius: 24,
          latitude: 20.6,
          longitude: -100.6,
          locationAddress: 'Dirección api 2',
          locationMethod: 'gps',
        },
      ]),
    getShipmentAlerts: () =>
      Promise.resolve([
        {
          alertId: 'A1',
          deviceId: 'D1',
          shipmentId: 'S1',
          type: 'TEMP_HIGH',
          dateTime: '2026-12-07T20:00:00Z',
          details: [{ reasons: ['Latest'] }],
        },
        {
          alertId: 'A2',
          deviceId: 'D1',
          shipmentId: 'S1',
          type: 'TEMP_HIGH',
          dateTime: '2026-12-07T22:00:00Z',
          details: [{ reasons: ['Closed'] }],
        },
        {
          alertId: 'A3',
          deviceId: 'D1',
          shipmentId: 'S1',
          type: 'TEMP_HIGH',
          dateTime: '2026-12-07T23:00:00Z',
          details: [{ reasons: ['Created'] }],
        },
        { deviceId: 'D1', dateTime: '2026-12-07T23:00:00Z', details: [{ reasons: ['Created'] }] },
      ]),
    listDevices: () => boom(),
    getDevice: (id) => Promise.resolve({ deviceId: id, transmissionIntervalMinutes: 15 }),
    getDeviceStatus: () => boom(),
    getDeviceAlerts: () => boom(),
    updateAlertStatus: () => boom(),
  };
};

/** R4: lo ya entregado por webhook no se duplica; lo nuevo se guarda con `source = 'api'`. */
describe('R4: la reconciliación no duplica lo del webhook y cierra sin tocar status', () => {
  test('mismos eventos por ambas vías: una sola fila, origen webhook intacto', async () => {
    const readings = new DrizzleReadingStore(db);
    const alerts = new DrizzleAlertStore(db);
    const lifecycle = createIncidentLifecycle(new DrizzleIncidentRecords(db));
    const checkpoints = new DrizzleCheckpointStore(db);

    // Siembra por webhook (#3 + #6): lectura T1 y alertas abiertas A1/A2.
    assert.equal(await readings.upsert(webhookReading(T1)), 'inserted');
    assert.equal(await alerts.upsert(webhookAlert('A1', false)), 'inserted');
    assert.equal(await alerts.upsert(webhookAlert('A2', false)), 'inserted');
    await lifecycle.openFromAlert({
      alertId: 'A1',
      deviceId: 'D1',
      shipmentId: 'S1',
      occurredAt: T1,
      source: 'webhook',
    });
    await lifecycle.openFromAlert({
      alertId: 'A2',
      deviceId: 'D1',
      shipmentId: 'S1',
      occurredAt: T1,
      source: 'webhook',
    });

    const statusStore = {
      getLastRun: (): Promise<null> => Promise.resolve(null),
      saveLastRun: (): Promise<void> => Promise.resolve(),
    };
    const result = await new RunReconciliationRound({
      tive: fakeTive(),
      checkpoints,
      status: statusStore,
      context: { saveSnapshot: () => Promise.resolve(), loadSnapshot: () => Promise.resolve(null) },
      readings,
      alerts,
      lifecycle,
      accountId: '7',
      overlapMinutes: 30,
      initialLookbackHours: 24,
      maxShipmentFailures: 5,
      parkedRetryMinutes: 60,
    }).execute({
      scope: { kind: 'full' },
      reason: 'scheduled',
      runId: 'run-r4',
      startedAt: new Date('2026-12-08T00:00:00.000Z'),
      now: new Date('2026-12-08T00:00:00.000Z'),
    });

    assert.equal(result.status, 'ok');
    assert.equal(result.readingsRecovered, 1);
    assert.equal(result.alertsRecovered, 2);
    assert.equal(result.incidentsAffected, 2);
    assert.deepEqual(result.discrepancies, ['alert:S1:sin-alert-id']);

    // Lecturas: T1 sigue siendo webhook; T2 es api. Sin duplicados.
    const readingRows = await pool.query(
      `SELECT entry_time, source FROM readings WHERE device_id = 'D1' ORDER BY entry_time`,
    );
    assert.deepEqual(
      readingRows.rows.map((r) => [
        (r as Record<string, unknown>)['entry_time'],
        (r as Record<string, unknown>)['source'],
      ]),
      [
        [T1, 'webhook'],
        [T2, 'api'],
      ],
    );

    // Alertas: A1 abierta intacta; A2 suma su cierre; A3 nace abierta api.
    const alertRows = await pool.query(
      `SELECT alert_id, is_closed, source FROM alerts WHERE device_id = 'D1' ORDER BY alert_id, is_closed`,
    );
    assert.deepEqual(
      alertRows.rows.map((r) => [
        (r as Record<string, unknown>)['alert_id'],
        (r as Record<string, unknown>)['is_closed'],
        (r as Record<string, unknown>)['source'],
      ]),
      [
        ['A1', false, 'webhook'],
        ['A2', false, 'webhook'],
        ['A2', true, 'api'],
        ['A3', false, 'api'],
      ],
    );

    // Incidencias: sin duplicados, `closed_at` fijado en A2 y `status` intacto.
    const incidentRows = await pool.query(`SELECT alert_id, status, closed_at FROM incidents ORDER BY alert_id`);
    assert.deepEqual(
      incidentRows.rows.map((r) => (r as Record<string, unknown>)['alert_id']),
      ['A1', 'A2', 'A3'],
    );
    assert.ok(
      incidentRows.rows.every((r) => (r as Record<string, unknown>)['status'] === 'open'),
      'la conciliación no toca incidents.status',
    );
    const a2 = incidentRows.rows.find((r) => (r as Record<string, unknown>)['alert_id'] === 'A2') as Record<
      string,
      unknown
    >;
    assert.ok(a2['closed_at'] !== null, 'el cierre del sensor fija closed_at');
    const openedEvents = await pool.query(`SELECT COUNT(*) AS n FROM incident_events WHERE kind = 'opened'`);
    assert.equal((openedEvents.rows[0] as Record<string, unknown>)['n'], '3');
  });
});

/** Ronda completa contra la base scratch con el puerto de Tive indicado. */
const runRound = async (tive: TiveApiClient, runId: string, now: Date) =>
  new RunReconciliationRound({
    tive,
    checkpoints: new DrizzleCheckpointStore(db),
    status: { getLastRun: () => Promise.resolve(null), saveLastRun: () => Promise.resolve() },
    context: { saveSnapshot: () => Promise.resolve(), loadSnapshot: () => Promise.resolve(null) },
    readings: new DrizzleReadingStore(db),
    alerts: new DrizzleAlertStore(db),
    lifecycle: createIncidentLifecycle(new DrizzleIncidentRecords(db)),
    accountId: '7',
    overlapMinutes: 30,
    initialLookbackHours: 24,
    maxShipmentFailures: 5,
    parkedRetryMinutes: 60,
  }).execute({ scope: { kind: 'full' }, reason: 'scheduled', runId, startedAt: now, now });

describe('R7 (#24): la ronda guarda la ubicación de las lecturas api', () => {
  test('las lecturas api nuevas quedan con latitud, longitud, dirección y método en readings', async () => {
    const base = fakeTive();
    const tive: TiveApiClient = {
      ...base,
      listShipments: (params) =>
        Promise.resolve((params?.states ?? []).includes('Completed') ? [] : [{ shipmentId: 'S7', deviceIds: ['D7'] }]),
      getShipmentTrackerData: () =>
        Promise.resolve([
          {
            deviceId: 'D7',
            entryTime: '2026-12-07T21:00:00Z',
            temperatureCelsius: 5,
            latitude: 19.43,
            longitude: -99.13,
            locationAddress: 'Av. Prueba 7',
            locationMethod: 'gps',
          },
          { deviceId: 'D7', entryTime: '2026-12-07T21:15:00Z', temperatureCelsius: 6 },
        ]),
      getShipmentAlerts: () => Promise.resolve([]),
    };
    const result = await runRound(tive, 'run-r7-24', new Date('2026-12-08T00:00:00.000Z'));
    assert.equal(result.readingsRecovered, 2);
    const { rows } = await pool.query(
      `SELECT source, latitude, longitude, location_address, location_method FROM readings
       WHERE device_id = 'D7' ORDER BY entry_time`,
    );
    assert.deepEqual(rows, [
      {
        source: 'api',
        latitude: '19.43',
        longitude: '-99.13',
        location_address: 'Av. Prueba 7',
        location_method: 'gps',
      },
      { source: 'api', latitude: null, longitude: null, location_address: null, location_method: null },
    ]);
  });
});

describe('R17 (#24): de trackerData real a la telemetría de la consola', () => {
  test('cliente con la muestra, ronda, almacén y telemetría con rango explícito dan la ubicación', async () => {
    const fetchFn: FetchFn = (url) => {
      const target = new URL(url);
      const path = target.pathname;
      if (path.endsWith('/authenticate'))
        return Promise.resolve(Response.json({ access_token: 'tok', expires_in: 3600 }));
      if (path.endsWith('/trackerData')) {
        return Promise.resolve(new Response(restSampleText('shipment-tracker-data.json'), { status: 200 }));
      }
      if (path.endsWith('/alerts')) return Promise.resolve(Response.json({ data: [] }));
      if (path === '/public/v3/Shipments') {
        const completed = target.searchParams.getAll('States').includes('Completed');
        return Promise.resolve(
          Response.json({ data: completed ? [] : [{ shipmentId: 'muestra-200', deviceIds: ['muestra-201'] }] }),
        );
      }
      if (path.startsWith('/public/v3/Devices/')) {
        return Promise.resolve(new Response(restSampleText('device-last-location.json'), { status: 200 }));
      }
      return Promise.resolve(new Response('', { status: 404 }));
    };
    const tive = new HttpTiveApiClient({
      config: {
        clientId: 'cid',
        clientSecret: 'test-secret',
        accountId: 7,
        baseUrl: 'https://tive.fixture.test/public/v3',
        timeoutMs: 10_000,
        tokenRefreshMarginS: 60,
        readOnly: true,
      },
      fetchFn,
      clock: { now: () => Date.now(), sleep: () => Promise.resolve() },
    });
    const result = await runRound(tive, 'run-r17-24', new Date('2025-11-04T20:00:00.000Z'));
    assert.equal(result.readingsRecovered, 3);

    const incidentId = '17171717-1717-4717-8717-171717171717';
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, shipment_id, opened_at)
       VALUES ($1, 'open', 'muestra-201', 'muestra-200', '2025-11-04T16:00:00Z')`,
      [incidentId],
    );
    const telemetry = await new GetIncidentTelemetry(
      new DrizzleDashboardRepository(db, {
        repository: new DrizzleAlertCatalogRepository(db),
        overrides: new RawCustomFieldSeverityReader(),
      }),
    ).execute(
      incidentId,
      { from: '2025-11-04T15:00:00.000Z', to: '2025-11-04T20:00:00.000Z' },
      new Date('2025-11-04T20:00:00.000Z'),
    );
    assert.equal(telemetry.points.length, 3);
    assert.deepEqual(telemetry.location, {
      entryTime: '2025-11-04T18:59:38.000Z',
      latitude: 10.027,
      longitude: -20.024,
      address: 'muestra-206',
    });
  });
});
