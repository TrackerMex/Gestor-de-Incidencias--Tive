import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { createDbClient } from '../../db/client.ts';
import { runMigrations } from '../../db/migrate.ts';
import { createScratchDb, dropScratchDb, scratchDatabaseUrl } from '../../db/test-helpers.ts';
import { DrizzleReceiptStore } from './drizzle-receipt-store.ts';
import { PrimaryUnavailableError } from '../domain/receipt-store.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('ingest-store');

let pool: Pool;
let store: DrizzleReceiptStore;

before(async () => {
  await createScratchDb(dbUrl);
  await runMigrations(dbUrl);
  pool = new Pool({ connectionString: dbUrl });
  store = new DrizzleReceiptStore(createDbClient(pool));
});

after(async () => {
  await pool.end();
  await dropScratchDb(dbUrl);
});

const deliveryOf = (body: string) => ({
  receiptId: randomUUID(),
  receivedAt: new Date('2026-12-07T12:00:00.000Z'),
  rawBody: new TextEncoder().encode(body),
});

describe('R4: el adaptador persiste en tive_events_raw tras confirmar', () => {
  test('DATABASE_URL está definida para los tests de integración', () => {
    assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  });

  test('guarda receipt_id, received_at explícito, source y payload equivalente', async () => {
    const input = deliveryOf('{"EntityName":"probe","Shipment":null,"Unknown":{"x":[1,2]}}');
    assert.equal(await store.save(input), 'stored');
    const { rows } = await pool.query(
      `SELECT receipt_id, received_at, source, status, payload FROM tive_events_raw WHERE receipt_id = $1`,
      [input.receiptId],
    );
    assert.equal(rows.length, 1);
    const row = rows[0] as Record<string, unknown>;
    assert.equal(row['source'], 'webhook');
    assert.equal(row['status'], 'pending');
    assert.equal((row['received_at'] as Date).toISOString(), '2026-12-07T12:00:00.000Z');
    assert.deepEqual(row['payload'], JSON.parse('{"EntityName":"probe","Shipment":null,"Unknown":{"x":[1,2]}}'));
  });

  test('un entero mayor de 2^53 no pierde precisión (sin reserializar)', async () => {
    const input = deliveryOf('{"EntryTimeEpoch":9007199254740993}');
    assert.equal(await store.save(input), 'stored');
    const { rows } = await pool.query(
      `SELECT payload::text AS raw FROM tive_events_raw WHERE receipt_id = $1`,
      [input.receiptId],
    );
    assert.equal(rows.length, 1);
    assert.match((rows[0] as Record<string, string>)['raw'] ?? '', /9007199254740993/);
  });

  test('reescribir el mismo receipt_id es idempotente (duplicate, una fila)', async () => {
    const input = deliveryOf('{"a":1}');
    assert.equal(await store.save(input), 'stored');
    assert.equal(await store.save(input), 'duplicate');
    const { rows } = await pool.query(`SELECT id FROM tive_events_raw WHERE receipt_id = $1`, [
      input.receiptId,
    ]);
    assert.equal(rows.length, 1);
  });

  test('sin Postgres alcanzable lanza PrimaryUnavailableError sin detalles', async () => {
    const badPool = new Pool({ connectionString: 'postgres://nobody:nothing@127.0.0.1:1/none' });
    try {
      const badStore = new DrizzleReceiptStore(createDbClient(badPool));
      await assert.rejects(badStore.save(deliveryOf('{}')), (error: unknown) => {
        assert.ok(error instanceof PrimaryUnavailableError);
        assert.equal((error as Error).message.includes('nobody'), false);
        return true;
      });
    } finally {
      await badPool.end();
    }
  });
});
