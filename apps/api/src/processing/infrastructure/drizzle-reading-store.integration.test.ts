import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client, Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import type { NormalizedReading } from '@/processing/domain/normalize.ts';
import { DrizzleReadingStore } from './drizzle-reading-store.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('reading-store-location');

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

interface Location {
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly locationAddress: string | null;
  readonly locationMethod: string | null;
}

const NO_LOCATION: Location = { latitude: null, longitude: null, locationAddress: null, locationMethod: null };
const LOCATED: Location = { latitude: 10.5, longitude: -20.5, locationAddress: 'Calle 8', locationMethod: 'gps' };

const reading = (
  deviceId: string,
  entryTime: Date,
  source: 'api' | 'webhook',
  location: Location,
  raw: unknown = { nuevo: true },
): NormalizedReading => ({
  deviceId,
  entryTime,
  shipmentId: 'S-NUEVO',
  source,
  temperatureCelsius: 99,
  temperatureFahrenheit: null,
  humidityPercent: 98,
  pressurePsi: null,
  lightLux: 97,
  batteryPercent: 96,
  isCharging: null,
  ...location,
  raw,
});

/** Siembra una fila con SQL directo para fijar origen, medidas y ubicación de partida. */
const seed = async (deviceId: string, entryTime: Date, source: 'api' | 'webhook', location: Location) => {
  await pool.query(
    `INSERT INTO readings (device_id, entry_time, shipment_id, source, temperature_celsius, humidity_percent,
       light_lux, battery_percent, latitude, longitude, location_address, location_method, raw)
     VALUES ($1, $2, 'S-ORIGEN', $3, 5, 40, 2, 80, $4, $5, $6, $7, '{"origen": true}')`,
    [
      deviceId,
      entryTime,
      source,
      location.latitude,
      location.longitude,
      location.locationAddress,
      location.locationMethod,
    ],
  );
};

const rowOf = async (deviceId: string): Promise<Record<string, unknown>> => {
  const { rows } = await pool.query(`SELECT * FROM readings WHERE device_id = $1`, [deviceId]);
  assert.equal(rows.length, 1, `una sola fila para ${deviceId}`);
  return rows[0] as Record<string, unknown>;
};

const total = async (): Promise<number> =>
  Number(((await pool.query(`SELECT count(*) AS n FROM readings`)).rows[0] as { n: string }).n);

const T = new Date('2026-12-08T10:00:00.000Z');

describe('R8 (#24): el upsert completa una lectura api sin ubicación', () => {
  test('completa las cinco columnas en la misma sentencia, sin tocar el resto, y devuelve duplicate', async () => {
    await seed('R8-a', T, 'api', NO_LOCATION);
    const before = await rowOf('R8-a');
    const count = await total();
    const store = new DrizzleReadingStore(db);
    assert.equal(await store.upsert(reading('R8-a', T, 'api', LOCATED, { original: 'tive' })), 'duplicate');
    const after = await rowOf('R8-a');
    assert.equal(await total(), count);
    assert.equal(after['latitude'], '10.5');
    assert.equal(after['longitude'], '-20.5');
    assert.equal(after['location_address'], 'Calle 8');
    assert.equal(after['location_method'], 'gps');
    assert.deepEqual(after['raw'], { original: 'tive' });
    for (const column of [
      'id',
      'source',
      'shipment_id',
      'temperature_celsius',
      'temperature_fahrenheit',
      'humidity_percent',
      'pressure_psi',
      'light_lux',
      'battery_percent',
      'is_charging',
      'entry_time',
    ]) {
      assert.deepEqual(after[column], before[column], column);
    }
  });

  test('la ubicación es una unidad: coordenadas sin dirección dejan dirección y método a null', async () => {
    await seed('R8-b', T, 'api', NO_LOCATION);
    const store = new DrizzleReadingStore(db);
    const coordsOnly: Location = { latitude: 0, longitude: 0, locationAddress: null, locationMethod: null };
    assert.equal(await store.upsert(reading('R8-b', T, 'api', coordsOnly)), 'duplicate');
    const after = await rowOf('R8-b');
    assert.equal(after['latitude'], '0');
    assert.equal(after['longitude'], '0');
    assert.equal(after['location_address'], null);
    assert.equal(after['location_method'], null);
    assert.deepEqual(after['raw'], { nuevo: true });
  });
});

describe('R9 (#24): casos sin cambios y semántica de inserted', () => {
  const OTHER: Location = { latitude: 1, longitude: 2, locationAddress: 'Otra', locationMethod: 'wifi' };
  const matrix: ReadonlyArray<{
    readonly name: string;
    readonly deviceId: string;
    readonly existing: { source: 'api' | 'webhook'; location: Location };
    readonly incoming: { source: 'api' | 'webhook'; location: Location };
  }> = [
    {
      name: 'fila webhook sin ubicación y lectura api con ubicación',
      deviceId: 'R9-a',
      existing: { source: 'webhook', location: NO_LOCATION },
      incoming: { source: 'api', location: LOCATED },
    },
    {
      name: 'fila api con ubicación y lectura api con otra ubicación',
      deviceId: 'R9-b',
      existing: { source: 'api', location: OTHER },
      incoming: { source: 'api', location: LOCATED },
    },
    {
      name: 'fila api sin ubicación y lectura api sin ubicación',
      deviceId: 'R9-c',
      existing: { source: 'api', location: NO_LOCATION },
      incoming: { source: 'api', location: NO_LOCATION },
    },
    {
      name: 'fila api sin ubicación y lectura webhook con ubicación',
      deviceId: 'R9-d',
      existing: { source: 'api', location: NO_LOCATION },
      incoming: { source: 'webhook', location: LOCATED },
    },
  ];

  for (const { name, deviceId, existing, incoming } of matrix) {
    test(`${name}: la fila queda idéntica y devuelve duplicate`, async () => {
      await seed(deviceId, T, existing.source, existing.location);
      const before = await rowOf(deviceId);
      const count = await total();
      const result = await new DrizzleReadingStore(db).upsert(reading(deviceId, T, incoming.source, incoming.location));
      assert.equal(result, 'duplicate');
      assert.deepEqual(await rowOf(deviceId), before);
      assert.equal(await total(), count);
    });
  }

  test('una inserción nueva devuelve inserted y guarda la ubicación', async () => {
    const count = await total();
    assert.equal(await new DrizzleReadingStore(db).upsert(reading('R9-e', T, 'api', LOCATED)), 'inserted');
    assert.equal(await total(), count + 1);
    const row = await rowOf('R9-e');
    assert.equal(row['location_address'], 'Calle 8');
    assert.equal(row['source'], 'api');
  });
});

describe('R10 (#24): señales dashboard_invalidate del upsert', () => {
  /**
   * Cuenta las señales `{}` emitidas por `work`. Tras `work` se envía un NOTIFY centinela: PostgreSQL
   * entrega las notificaciones en el orden de confirmación, así que al llegar el centinela ya
   * llegaron todas las de `work`.
   */
  const signalsDuring = async (work: () => Promise<unknown>): Promise<number> => {
    const listener = new Client({ connectionString: dbUrl });
    await listener.connect();
    try {
      const payloads: string[] = [];
      let sentinel: () => void = () => {};
      const sentinelSeen = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('sin centinela')), 8000);
        sentinel = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      listener.on('notification', (message) => {
        if (message.payload === 'centinela') sentinel();
        else payloads.push(String(message.payload ?? ''));
      });
      await listener.query(`LISTEN "dashboard_invalidate"`);
      await work();
      await pool.query(`SELECT pg_notify('dashboard_invalidate', 'centinela')`);
      await sentinelSeen;
      return payloads.filter((payload) => payload === '{}').length;
    } finally {
      await listener.end();
    }
  };

  test('un duplicado sin cambios no emite ninguna señal', async () => {
    await seed('R10-a', T, 'webhook', NO_LOCATION);
    const store = new DrizzleReadingStore(db);
    assert.equal(await signalsDuring(() => store.upsert(reading('R10-a', T, 'api', LOCATED))), 0);
  });

  test('un relleno emite una señal', async () => {
    await seed('R10-b', T, 'api', NO_LOCATION);
    const store = new DrizzleReadingStore(db);
    assert.equal(await signalsDuring(() => store.upsert(reading('R10-b', T, 'api', LOCATED))), 1);
  });

  test('una inserción emite una señal', async () => {
    const store = new DrizzleReadingStore(db);
    assert.equal(await signalsDuring(() => store.upsert(reading('R10-c', T, 'api', LOCATED))), 1);
  });
});
