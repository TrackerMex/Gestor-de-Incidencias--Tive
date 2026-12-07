import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { createDbClient } from '../../db/client.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from '../../db/test-helpers.ts';
import { DrizzleEventQueue } from './drizzle-event-queue.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('worker-claim');

let pool: Pool;

const insertRaw = async (status = 'pending', attempts = 0): Promise<number> => {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO tive_events_raw (receipt_id, received_at, payload, status, attempts)
     VALUES ($1, now(), '{}', $2, $3) RETURNING id`,
    [randomUUID(), status, attempts],
  );
  const id = rows[0]?.id;
  assert.ok(id !== undefined);
  return Number(id);
};

const statusOf = async (id: number): Promise<string> => {
  const { rows } = await pool.query<{ status: string }>(
    `SELECT status FROM tive_events_raw WHERE id = $1`,
    [id],
  );
  const status = rows[0]?.status;
  assert.ok(status !== undefined);
  return status;
};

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

describe('R1: reclamar hasta WORKER_BATCH_SIZE en FIFO con SKIP LOCKED', () => {
  test('reclama solo pendientes en orden de id y los marca processing', async () => {
    const ids = [await insertRaw(), await insertRaw(), await insertRaw()];
    const extra = await insertRaw('done');
    const queue = new DrizzleEventQueue(createDbClient(pool));
    const claimed = await queue.claimBatch(100);
    assert.deepEqual(claimed.map((row) => row.id), ids);
    for (const id of ids) {
      assert.equal(await statusOf(id), 'processing');
    }
    assert.equal(await statusOf(extra), 'done');
    assert.ok(claimed.every((row) => row.receiptId.length === 36 && row.attempts === 0));
    await pool.query(`DELETE FROM tive_events_raw`);
  });

  test('respeta el tope del lote con los ids más bajos', async () => {
    const ids = [await insertRaw(), await insertRaw(), await insertRaw()];
    const queue = new DrizzleEventQueue(createDbClient(pool));
    const claimed = await queue.claimBatch(2);
    assert.deepEqual(
      claimed.map((row) => row.id),
      ids.slice(0, 2),
    );
    await pool.query(`DELETE FROM tive_events_raw`);
  });

  test('dos reclamaciones concurrentes devuelven conjuntos disjuntos', async () => {
    const ids = [await insertRaw(), await insertRaw(), await insertRaw(), await insertRaw()];
    const poolB = new Pool({ connectionString: dbUrl });
    try {
      const queueA = new DrizzleEventQueue(createDbClient(pool));
      const queueB = new DrizzleEventQueue(createDbClient(poolB));
      const [first, second] = await Promise.all([queueA.claimBatch(100), queueB.claimBatch(100)]);
      const got = [...first.map((row) => row.id), ...second.map((row) => row.id)].sort((a, b) => a - b);
      assert.deepEqual(got, ids);
    } finally {
      await poolB.end();
    }
    await pool.query(`DELETE FROM tive_events_raw`);
  });
});

describe('R10: resetear processing a pending al arrancar', () => {
  test('las filas en processing vuelven a pending conservando attempts', async () => {
    const id = await insertRaw('processing', 2);
    const queue = new DrizzleEventQueue(createDbClient(pool));
    assert.equal(await queue.resetStuck(), 1);
    assert.equal(await statusOf(id), 'pending');
    const { rows } = await pool.query<{ attempts: number }>(
      `SELECT attempts FROM tive_events_raw WHERE id = $1`,
      [id],
    );
    assert.equal(rows[0]?.attempts, 2);
    assert.equal(await queue.resetStuck(), 0);
    await pool.query(`DELETE FROM tive_events_raw`);
  });
});

describe('R8: marcar done / pending / error con attempts y motivo', () => {
  test('transiciones de estado y conteo de intentos', async () => {
    const queue = new DrizzleEventQueue(createDbClient(pool));
    const done = await insertRaw('processing', 0);
    await queue.markDone(done);
    assert.equal(await statusOf(done), 'done');

    const retry = await insertRaw('processing', 0);
    await queue.markPending(retry, 1);
    assert.equal(await statusOf(retry), 'pending');

    const failed = await insertRaw('processing', 4);
    await queue.markError(failed, 5, 'boom');
    assert.equal(await statusOf(failed), 'error');
    const { rows } = await pool.query<{ attempts: number; last_error: string }>(
      `SELECT attempts, last_error FROM tive_events_raw WHERE id = $1`,
      [failed],
    );
    assert.equal(rows[0]?.attempts, 5);
    assert.equal(rows[0]?.last_error, 'boom');
    await pool.query(`DELETE FROM tive_events_raw`);
  });
});
