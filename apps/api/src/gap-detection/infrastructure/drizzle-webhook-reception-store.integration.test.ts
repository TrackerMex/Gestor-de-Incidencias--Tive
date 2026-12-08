import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '../../db/client.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from '../../db/test-helpers.ts';
import { DrizzleWebhookReceptionStore } from './drizzle-webhook-reception-store.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('gap-reception');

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

/** R2: la marca es el mayor `received_at` original de filas webhook. */
describe('R2: la marca de recepción ignora REST, proceso y medición', () => {
  test('MAX webhook con hora original; API, reintentos y lecturas no la mueven', async () => {
    const store = new DrizzleWebhookReceptionStore(db);
    assert.equal(await store.getLastWebhookAt(), null);
    await pool.query(
      `INSERT INTO tive_events_raw (receipt_id, received_at, source, status, payload) VALUES
       ($1, '2026-12-08T00:10:00.000Z', 'webhook', 'done', '{"a":1}'),
       ($2, '2026-12-08T00:05:00.000Z', 'webhook', 'pending', '{"a":2}'),
       ($3, '2026-12-08T01:00:00.000Z', 'api', 'done', '{"a":3}')`,
      [randomUUID(), randomUUID(), randomUUID()],
    );
    // Reinyección de #3: conserva su hora de recepción original anterior.
    await pool.query(
      `INSERT INTO tive_events_raw (receipt_id, received_at, source, status, payload) VALUES
       ($1, '2026-12-07T23:00:00.000Z', 'webhook', 'done', '{"a":4}')`,
      [randomUUID()],
    );
    // Mediciones con fechas posteriores no sustituyen la recepción.
    await pool.query(
      `INSERT INTO readings (device_id, entry_time, shipment_id, source) VALUES
       ('dev-1', '2026-12-08T02:00:00.000Z', 'S1', 'webhook'),
       ('dev-1', '2026-12-08T03:00:00.000Z', 'S1', 'api')`,
    );
    assert.deepEqual(await store.getLastWebhookAt(), new Date('2026-12-08T00:10:00.000Z'));
    await pool.query(`DELETE FROM readings`);
    await pool.query(`DELETE FROM tive_events_raw`);
  });

  test('un fallo de lectura se propaga para estado desconocido', async () => {
    const broken = new Pool({ connectionString: 'postgres://127.0.0.1:1/nonexistent' });
    const store = new DrizzleWebhookReceptionStore(createDbClient(broken));
    await assert.rejects(store.getLastWebhookAt());
    await broken.end();
  });
});
