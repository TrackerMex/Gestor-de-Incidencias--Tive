import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleReadingProbe } from './drizzle-reading-probe.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('gap-readings');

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

/** R5: última medición válida por par dentro de (inicio, ahora]. */
describe('R5: la sonda lee la última medición posterior a la asociación', () => {
  test('máximo entry_time del par en ventana; resto fuera', async () => {
    const store = new DrizzleReadingProbe(db);
    await pool.query(
      `INSERT INTO readings (device_id, entry_time, shipment_id, source) VALUES
       ('D1', '2026-12-08T00:10:00.000Z', 'S1', 'webhook'),
       ('D1', '2026-12-08T00:20:00.000Z', 'S1', 'api'),
       ('D1', '2026-12-08T00:30:00.000Z', 'S1', 'webhook'),
       ('D1', '2026-12-08T00:40:00.000Z', 'S2', 'webhook'),
       ('D1', '2026-12-08T00:50:00.000Z', NULL, 'webhook'),
       ('D2', '2026-12-08T00:30:00.000Z', 'S1', 'webhook')`,
    );
    assert.deepEqual(
      await store.getLatestEntryTime(
        'D1',
        'S1',
        new Date('2026-12-08T00:00:00.000Z'),
        new Date('2026-12-08T01:00:00.000Z'),
      ),
      new Date('2026-12-08T00:30:00.000Z'),
    );
    // Igual al inicio no cuenta (ventana abierta por la izquierda).
    assert.deepEqual(
      await store.getLatestEntryTime(
        'D1',
        'S1',
        new Date('2026-12-08T00:30:00.000Z'),
        new Date('2026-12-08T01:00:00.000Z'),
      ),
      null,
    );
    // Posterior a `now` no cuenta.
    assert.deepEqual(
      await store.getLatestEntryTime(
        'D1',
        'S1',
        new Date('2026-12-08T00:00:00.000Z'),
        new Date('2026-12-08T00:25:00.000Z'),
      ),
      new Date('2026-12-08T00:20:00.000Z'),
    );
    // Otro envío o sin lecturas: nulo.
    assert.equal(
      await store.getLatestEntryTime(
        'D9',
        'S1',
        new Date('2026-12-08T00:00:00.000Z'),
        new Date('2026-12-08T01:00:00.000Z'),
      ),
      null,
    );
    await pool.query(`DELETE FROM readings`);
  });
});
