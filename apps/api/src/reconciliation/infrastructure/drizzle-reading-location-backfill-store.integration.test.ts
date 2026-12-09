import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import type { NormalizedReading } from '@/processing/domain/normalize.ts';
import { DrizzleReadingLocationBackfillStore } from './drizzle-reading-location-backfill-store.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('location-backfill-store');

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

const insert = async (row: {
  deviceId: string;
  entryTime: string;
  shipmentId: string | null;
  source: 'api' | 'webhook';
  address?: string;
}): Promise<void> => {
  await pool.query(
    `INSERT INTO readings (device_id, entry_time, shipment_id, source, temperature_celsius, location_address, raw)
     VALUES ($1, $2, $3, $4, 5, $5, '{"origen": true}')`,
    [row.deviceId, row.entryTime, row.shipmentId, row.source, row.address ?? null],
  );
};

const located = (deviceId: string, entryTime: string, shipmentId: string): NormalizedReading => ({
  deviceId,
  entryTime: new Date(entryTime),
  shipmentId,
  source: 'api',
  temperatureCelsius: 99,
  temperatureFahrenheit: null,
  humidityPercent: null,
  pressurePsi: null,
  lightLux: null,
  batteryPercent: null,
  isCharging: null,
  latitude: 10.5,
  longitude: -20.5,
  locationAddress: 'Calle 1',
  locationMethod: 'gps',
  raw: { original: entryTime },
});

const total = async (): Promise<number> =>
  Number(((await pool.query(`SELECT count(*) AS n FROM readings`)).rows[0] as { n: string }).n);

describe('R11 (#24): plan y relleno del almacén, sin insertar', () => {
  test('el plan agrupa por envío las lecturas api sin ubicación y cuenta las que no tienen envío', async () => {
    await insert({ deviceId: 'P1', entryTime: '2026-12-03T10:00:00Z', shipmentId: 'S-B', source: 'api' });
    await insert({ deviceId: 'P1', entryTime: '2026-12-03T12:00:00Z', shipmentId: 'S-B', source: 'api' });
    await insert({ deviceId: 'P2', entryTime: '2026-12-02T08:00:00Z', shipmentId: 'S-A', source: 'api' });
    await insert({ deviceId: 'P2', entryTime: '2026-12-02T09:00:00Z', shipmentId: 'S-A', source: 'webhook' });
    await insert({
      deviceId: 'P2',
      entryTime: '2026-12-02T10:00:00Z',
      shipmentId: 'S-A',
      source: 'api',
      address: 'Ya tiene',
    });
    await insert({ deviceId: 'P3', entryTime: '2026-12-04T10:00:00Z', shipmentId: null, source: 'api' });
    const plan = await new DrizzleReadingLocationBackfillStore(db).planPending();
    assert.deepEqual(plan, {
      items: [
        {
          shipmentId: 'S-A',
          from: new Date('2026-12-02T08:00:00Z'),
          to: new Date('2026-12-02T08:00:00Z'),
          pendingRows: 1,
        },
        {
          shipmentId: 'S-B',
          from: new Date('2026-12-03T10:00:00Z'),
          to: new Date('2026-12-03T12:00:00Z'),
          pendingRows: 2,
        },
      ],
      readingsWithoutShipment: 1,
    });
    await pool.query(`DELETE FROM readings`);
  });

  test('completa solo filas api sin ubicación del envío; no inserta ni toca webhook ni otros envíos', async () => {
    await insert({ deviceId: 'F1', entryTime: '2026-12-05T10:00:00Z', shipmentId: 'S1', source: 'api' });
    await insert({ deviceId: 'F1', entryTime: '2026-12-05T10:15:00Z', shipmentId: 'S1', source: 'webhook' });
    await insert({ deviceId: 'F1', entryTime: '2026-12-05T10:30:00Z', shipmentId: 'S-OTRO', source: 'api' });
    const before = await pool.query(`SELECT * FROM readings WHERE entry_time <> '2026-12-05T10:00:00Z' ORDER BY id`);
    const count = await total();
    const store = new DrizzleReadingLocationBackfillStore(db);
    const filled = await store.fillLocations('S1', [
      located('F1', '2026-12-05T10:00:00Z', 'S1'),
      located('F1', '2026-12-05T10:00:00Z', 'S1'),
      located('F1', '2026-12-05T10:15:00Z', 'S1'),
      located('F1', '2026-12-05T10:30:00Z', 'S1'),
      located('F1', '2026-12-05T10:45:00Z', 'S1'),
    ]);
    assert.equal(filled, 1);
    assert.equal(await total(), count);
    const { rows } = await pool.query(
      `SELECT latitude, longitude, location_address, location_method, raw, temperature_celsius FROM readings
       WHERE entry_time = '2026-12-05T10:00:00Z'`,
    );
    assert.deepEqual(rows, [
      {
        latitude: '10.5',
        longitude: '-20.5',
        location_address: 'Calle 1',
        location_method: 'gps',
        raw: { original: '2026-12-05T10:00:00Z' },
        temperature_celsius: '5',
      },
    ]);
    const after = await pool.query(`SELECT * FROM readings WHERE entry_time <> '2026-12-05T10:00:00Z' ORDER BY id`);
    assert.deepEqual(after.rows, before.rows);
    assert.equal(await store.fillLocations('S1', [located('F1', '2026-12-05T10:00:00Z', 'S1')]), 0);
    assert.equal(await store.fillLocations('S1', []), 0);
    await pool.query(`DELETE FROM readings`);
  });
});
