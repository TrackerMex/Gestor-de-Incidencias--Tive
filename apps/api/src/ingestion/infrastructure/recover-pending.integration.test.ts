import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createHmac } from 'node:crypto';
import { Pool } from 'pg';
import { createDbClient } from '../../db/client.ts';
import { runMigrations } from '../../db/migrate.ts';
import { createScratchDb, dropScratchDb, scratchDatabaseUrl } from '../../db/test-helpers.ts';
import type { ReceivedDelivery } from '../domain/received-delivery.ts';
import type { IngestionLogEntry } from '../domain/ingestion-log.ts';
import { DrizzleReceiptStore } from './drizzle-receipt-store.ts';
import { FileSpoolStore } from './file-spool.ts';
import { recoverPendingOnce } from '../application/recover-pending.use-case.ts';
import { ingestionRoutes } from './ingestion.routes.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('ingest-recover');
const SECRET = 'test-secret-r7';

const sign = (timestamp: string, raw: string): string => {
  const v1 = createHmac('sha256', Buffer.from(SECRET, 'utf8'))
    .update(`${timestamp}.${raw}`, 'utf8')
    .digest('base64');
  return `t=${timestamp},v1=${v1}`;
};

let pool: Pool;
let spoolDir = '';

before(async () => {
  await createScratchDb(dbUrl);
  await runMigrations(dbUrl);
  pool = new Pool({ connectionString: dbUrl });
  spoolDir = await mkdtemp(path.join(tmpdir(), 'tive-spool-recover-'));
});

after(async () => {
  await pool.end();
  await rm(spoolDir, { recursive: true, force: true });
  await dropScratchDb(dbUrl);
});

const deliveryOf = (receiptId: string, body: string): ReceivedDelivery => ({
  receiptId,
  receivedAt: new Date('2026-12-07T12:00:00.000Z'),
  rawBody: new TextEncoder().encode(body),
});

describe('R7: reinyección con spool y store reales', () => {
  test('DATABASE_URL está definida para los tests de integración', () => {
    assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  });

  test('respaldo → recuperación: fila idéntica y archivo retirado', async () => {
    const spool = new FileSpoolStore(spoolDir);
    const store = new DrizzleReceiptStore(createDbClient(pool));
    const logs: IngestionLogEntry[] = [];
    const receiptId = randomUUID();
    await spool.save(deliveryOf(receiptId, '{"EntityName":"probe"}'));
    const report = await recoverPendingOnce({
      store,
      spool,
      log: { log: (entry) => void logs.push(entry) },
    });
    assert.deepEqual(report, { recovered: 1, kept: 0, corrupt: 0 });
    const { rows } = await pool.query(
      `SELECT receipt_id, received_at, source, payload FROM tive_events_raw WHERE receipt_id = $1`,
      [receiptId],
    );
    assert.equal(rows.length, 1);
    const row = rows[0] as Record<string, unknown>;
    assert.equal((row['received_at'] as Date).toISOString(), '2026-12-07T12:00:00.000Z');
    assert.equal(row['source'], 'webhook');
    assert.deepEqual(row['payload'], { EntityName: 'probe' });
    assert.deepEqual(await readdir(spoolDir), []);
    assert.deepEqual(logs, [{ receipt_id: receiptId, category: 'recovered' }]);
  });

  test('sin Postgres el respaldo se conserva y tras volver se recupera', async () => {
    const spool = new FileSpoolStore(spoolDir);
    const badPool = new Pool({ connectionString: 'postgres://nobody:nothing@127.0.0.1:1/none' });
    const logs: IngestionLogEntry[] = [];
    const receiptId = randomUUID();
    await spool.save(deliveryOf(receiptId, '{"a":1}'));
    try {
      const kept = await recoverPendingOnce({
        store: new DrizzleReceiptStore(createDbClient(badPool)),
        spool,
        log: { log: (entry) => void logs.push(entry) },
      });
      assert.deepEqual(kept, { recovered: 0, kept: 1, corrupt: 0 });
      assert.deepEqual(await readdir(spoolDir), [`${receiptId}.json`]);
    } finally {
      await badPool.end();
    }
    const store = new DrizzleReceiptStore(createDbClient(pool));
    const report = await recoverPendingOnce({
      store,
      spool,
      log: { log: (entry) => void logs.push(entry) },
    });
    assert.deepEqual(report, { recovered: 1, kept: 0, corrupt: 0 });
    assert.deepEqual(await readdir(spoolDir), []);
  });
});

describe('R8: reintentos y recepciones distintas no duplican', () => {
  test('commit incierto: fila ya confirmada + reinyección → una sola fila sin archivo', async () => {
    const spool = new FileSpoolStore(spoolDir);
    const store = new DrizzleReceiptStore(createDbClient(pool));
    const receiptId = randomUUID();
    assert.equal(await store.save(deliveryOf(receiptId, '{"a":1}')), 'stored');
    await spool.save(deliveryOf(receiptId, '{"a":1}'));
    const report = await recoverPendingOnce({
      store,
      spool,
      log: { log: () => {} },
    });
    assert.deepEqual(report, { recovered: 1, kept: 0, corrupt: 0 });
    const { rows } = await pool.query(`SELECT id FROM tive_events_raw WHERE receipt_id = $1`, [
      receiptId,
    ]);
    assert.equal(rows.length, 1);
    assert.deepEqual(await readdir(spoolDir), []);
  });

  test('dos solicitudes válidas idénticas reciben receipt_id distintos', async () => {
    const spool = new FileSpoolStore(spoolDir);
    const store = new DrizzleReceiptStore(createDbClient(pool));
    const logs: IngestionLogEntry[] = [];
    const route = ingestionRoutes({
      secret: SECRET,
      maxBodyBytes: 1_048_576,
      ports: {
        store,
        spool,
        log: { log: (entry) => void logs.push(entry) },
        dbTimeoutMs: 2000,
      },
    });
    const body = '{"EntityName":"probe"}';
    const headers = {
      'content-type': 'application/json',
      'x-tive-signature': sign('2026-12-07 12:00:00Z', body),
    };
    const first = await route.request(new Request('http://localhost/', { method: 'POST', headers, body }));
    // Una entrega posterior con el mismo cuerpo pero fuera de orden también vale.
    const older = '{"EntityName":"probe","EntryTimeEpoch":1700000000000}';
    const second = await route.request(
      new Request('http://localhost/', {
        method: 'POST',
        headers: { ...headers, 'x-tive-signature': sign('2026-12-07 12:00:00Z', older) },
        body: older,
      }),
    );
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    const { rows } = await pool.query<{ receipt_id: string }>(
      `SELECT receipt_id FROM tive_events_raw WHERE payload ->> 'EntityName' = 'probe' ORDER BY id DESC LIMIT 2`,
    );
    assert.equal(rows.length, 2);
    assert.notEqual(rows[0]?.receipt_id, rows[1]?.receipt_id);
    assert.deepEqual(await readdir(spoolDir), []);
  });
});
