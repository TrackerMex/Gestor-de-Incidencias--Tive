import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { createDbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleReadingStore } from './drizzle-reading-store.ts';
import { DrizzleAlertStore } from './drizzle-alert-store.ts';
import type { NormalizedAlert, NormalizedReading } from '@/processing/domain/normalize.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('worker-telemetry');

let pool: Pool;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
});

after(async () => {
  await pool.end();
  await dropScratchDb(dbUrl);
});

const readingOf = (overrides: Partial<NormalizedReading> = {}): NormalizedReading => ({
  deviceId: 'D-1',
  entryTime: new Date('2023-11-14T22:13:20.000Z'),
  shipmentId: 'S-9',
  source: 'webhook',
  temperatureCelsius: 21.5,
  temperatureFahrenheit: 70.7,
  humidityPercent: 55,
  pressurePsi: 14.7,
  lightLux: 300,
  batteryPercent: 87,
  isCharging: true,
  latitude: 40.1,
  longitude: -3.7,
  locationAddress: 'Madrid',
  locationMethod: 'GPS',
  raw: { DeviceId: 'D-1' },
  ...overrides,
});

const alertOf = (overrides: Partial<NormalizedAlert> = {}): NormalizedAlert => ({
  alertId: randomUUID(),
  isClosed: false,
  deviceId: 'D-9',
  shipmentId: 'S-9',
  occurredAt: new Date('2026-12-01T10:00:00.000Z'),
  alertType: 'temperature',
  source: 'webhook',
  raw: { Alert: { IsClosed: false } },
  ...overrides,
});

describe('R3: upsert de readings con precisión y sin duplicar', () => {
  test('inserta con mapeo completo y raw equivalente', async () => {
    const store = new DrizzleReadingStore(createDbClient(pool));
    assert.equal(await store.upsert(readingOf()), 'inserted');
    const { rows } = await pool.query(
      `SELECT device_id, entry_time, shipment_id, source, temperature_celsius, battery_percent, is_charging, latitude, location_address, raw FROM readings WHERE device_id = 'D-1'`,
    );
    assert.equal(rows.length, 1);
    const row = rows[0] as Record<string, unknown>;
    assert.equal((row['entry_time'] as Date).toISOString(), '2023-11-14T22:13:20.000Z');
    assert.equal(row['shipment_id'], 'S-9');
    assert.equal(row['temperature_celsius'], '21.5');
    assert.equal(row['battery_percent'], '87');
    assert.equal(row['is_charging'], true);
    assert.deepEqual(row['raw'], { DeviceId: 'D-1' });
    await pool.query(`DELETE FROM readings`);
  });

  test('segunda inserción de la misma clave es duplicado y conserva la primera', async () => {
    const store = new DrizzleReadingStore(createDbClient(pool));
    assert.equal(await store.upsert(readingOf({ deviceId: 'D-2', temperatureCelsius: 20 })), 'inserted');
    assert.equal(await store.upsert(readingOf({ deviceId: 'D-2', temperatureCelsius: 99 })), 'duplicate');
    const { rows } = await pool.query(`SELECT temperature_celsius AS t FROM readings WHERE device_id = 'D-2'`);
    assert.equal(rows.length, 1);
    assert.equal((rows[0] as Record<string, string>)['t'], '20');
    await pool.query(`DELETE FROM readings`);
  });

  test('lectura fuera de orden queda correcta y nulos se guardan como null', async () => {
    const store = new DrizzleReadingStore(createDbClient(pool));
    assert.equal(
      await store.upsert(readingOf({ deviceId: 'D-3', entryTime: new Date('2023-11-14T12:05:00.000Z') })),
      'inserted',
    );
    assert.equal(
      await store.upsert(
        readingOf({
          deviceId: 'D-3',
          entryTime: new Date('2023-11-14T12:00:00.000Z'),
          temperatureCelsius: null,
          shipmentId: null,
        }),
      ),
      'inserted',
    );
    const { rows } = await pool.query<{ entry_time: Date; temperature_celsius: string | null }>(
      `SELECT entry_time, temperature_celsius FROM readings WHERE device_id = 'D-3' ORDER BY entry_time`,
    );
    assert.equal(rows.length, 2);
    assert.equal(rows[0]?.temperature_celsius, null);
    await pool.query(`DELETE FROM readings`);
  });
});

describe('R4: upsert de alerts por (alert_id, is_closed)', () => {
  test('apertura y cierre del mismo alert_id crean dos filas', async () => {
    const store = new DrizzleAlertStore(createDbClient(pool));
    const id = randomUUID();
    assert.equal(await store.upsert(alertOf({ alertId: id, isClosed: false })), 'inserted');
    assert.equal(await store.upsert(alertOf({ alertId: id, isClosed: true })), 'inserted');
    const { rows } = await pool.query(`SELECT is_closed FROM alerts WHERE alert_id = $1 ORDER BY is_closed`, [id]);
    assert.equal(rows.length, 2);
    await pool.query(`DELETE FROM alerts`);
  });

  test('misma fase dos veces es duplicado; occurred_at y tipo se conservan', async () => {
    const store = new DrizzleAlertStore(createDbClient(pool));
    const id = randomUUID();
    assert.equal(await store.upsert(alertOf({ alertId: id })), 'inserted');
    assert.equal(await store.upsert(alertOf({ alertId: id })), 'duplicate');
    const { rows } = await pool.query(`SELECT occurred_at, alert_type, source FROM alerts WHERE alert_id = $1`, [id]);
    assert.equal(rows.length, 1);
    assert.equal(
      (rows[0] as Record<string, unknown> & { occurred_at: Date })['occurred_at'].toISOString(),
      '2026-12-01T10:00:00.000Z',
    );
    assert.equal((rows[0] as Record<string, unknown>)['alert_type'], 'temperature');
    assert.equal((rows[0] as Record<string, unknown>)['source'], 'webhook');
    await pool.query(`DELETE FROM alerts`);
  });

  test('shipment_id y occurred_at nulos se guardan como null', async () => {
    const store = new DrizzleAlertStore(createDbClient(pool));
    const id = randomUUID();
    assert.equal(await store.upsert(alertOf({ alertId: id, shipmentId: null, occurredAt: null })), 'inserted');
    const { rows } = await pool.query(`SELECT shipment_id, occurred_at FROM alerts WHERE alert_id = $1`, [id]);
    assert.equal(rows[0]?.shipment_id, null);
    assert.equal(rows[0]?.occurred_at, null);
    await pool.query(`DELETE FROM alerts`);
  });
});

describe('R12: raw íntegro en la base y desconocidos fuera de columnas', () => {
  test('el payload con claves inventadas queda deep-equal en raw', async () => {
    const store = new DrizzleReadingStore(createDbClient(pool));
    const raw = { DeviceId: 'D-7', Mystery: [1, { deep: true }], NullKey: null };
    await store.upsert(readingOf({ deviceId: 'D-7', raw }));
    const { rows } = await pool.query(`SELECT raw FROM readings WHERE device_id = 'D-7'`);
    assert.deepEqual((rows[0] as Record<string, unknown>)['raw'], raw);
    await pool.query(`DELETE FROM readings`);
  });
});
