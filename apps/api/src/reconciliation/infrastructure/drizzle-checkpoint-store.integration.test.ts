import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleCheckpointStore } from './drizzle-checkpoint-store.ts';
import type { ReconciliationLastRun } from '@/reconciliation/domain/reconciliation-types.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('reconciliation-checkpoints');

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

const lastRun = (overrides: Partial<ReconciliationLastRun> = {}): ReconciliationLastRun => ({
  kind: 'last_run',
  runId: 'run-1',
  reason: 'scheduled',
  status: 'ok',
  startedAt: new Date('2026-12-08T00:00:00.000Z'),
  finishedAt: new Date('2026-12-08T00:05:00.000Z'),
  shipmentsProcessed: 2,
  shipmentsFailed: 0,
  readingsRecovered: 10,
  alertsRecovered: 3,
  incidentsAffected: 1,
  parkedShipments: [],
  errors: [],
  discrepancies: [],
  ...overrides,
});

/** R5: persistencia del checkpoint por envío y del resumen sobre `sync_checkpoints`. */
describe('R5: DrizzleCheckpointStore avanza, falla, aparta y resume', () => {
  test('éxito avanza el cursor y pone fallos a cero; fallo conserva cursor y suma', async () => {
    const store = new DrizzleCheckpointStore(db);
    assert.equal(await store.getShipmentState('S1'), null);
    await store.saveShipmentSuccess('S1', new Date('2026-12-08T00:00:00.000Z'));
    assert.deepEqual(await store.getShipmentState('S1'), {
      shipmentId: 'S1',
      cursorAt: new Date('2026-12-08T00:00:00.000Z'),
      consecutiveFailures: 0,
      parked: false,
      parkedAt: null,
      lastAttemptAt: new Date('2026-12-08T00:00:00.000Z'),
      closed: false,
    });
    const failed = await store.saveShipmentFailure('S1', new Date('2026-12-08T01:00:00.000Z'), 5);
    assert.equal(failed.consecutiveFailures, 1);
    assert.equal(failed.parked, false);
    assert.deepEqual((await store.getShipmentState('S1'))?.cursorAt, new Date('2026-12-08T00:00:00.000Z'));
    await pool.query(`DELETE FROM sync_checkpoints`);
  });

  test('al alcanzar el tope aparta; el cierre marca sin borrar el cursor', async () => {
    const store = new DrizzleCheckpointStore(db);
    await store.saveShipmentSuccess('S2', new Date('2026-12-08T00:00:00.000Z'));
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await store.saveShipmentFailure('S2', new Date(`2026-12-08T0${attempt}:00:00.000Z`), 5);
    }
    const parked = await store.getShipmentState('S2');
    assert.equal(parked?.consecutiveFailures, 5);
    assert.equal(parked?.parked, true);
    assert.deepEqual(parked?.parkedAt, new Date('2026-12-08T05:00:00.000Z'));
    await store.markShipmentClosed('S2');
    const closed = await store.getShipmentState('S2');
    assert.equal(closed?.closed, true);
    assert.deepEqual(closed?.cursorAt, new Date('2026-12-08T00:00:00.000Z'));
    const states = await store.listShipmentStates();
    assert.deepEqual(
      states.map((s) => s.shipmentId),
      ['S2'],
    );
    await pool.query(`DELETE FROM sync_checkpoints`);
  });

  test('el resumen de última ronda sobrevive a la nota y se relee íntegro', async () => {
    const store = new DrizzleCheckpointStore(db);
    assert.equal(await store.getLastRun(), null);
    await store.saveLastRun(
      lastRun({
        status: 'partial',
        parkedShipments: ['SX'],
        errors: [{ shipmentId: 'SY', code: 'tive_unavailable' }],
        discrepancies: ['alert:SZ:sin-alert-id'],
      }),
    );
    const read = await store.getLastRun();
    assert.equal(read?.status, 'partial');
    assert.deepEqual(read?.parkedShipments, ['SX']);
    assert.deepEqual(read?.errors, [{ shipmentId: 'SY', code: 'tive_unavailable' }]);
    assert.deepEqual(read?.discrepancies, ['alert:SZ:sin-alert-id']);
    assert.deepEqual(read?.finishedAt, new Date('2026-12-08T00:05:00.000Z'));
    await pool.query(`DELETE FROM sync_checkpoints`);
  });
});
