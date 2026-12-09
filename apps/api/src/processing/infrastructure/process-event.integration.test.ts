import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { createDbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import type { RawEvent } from '@/processing/domain/worker-event.ts';
import { DrizzleEventQueue } from './drizzle-event-queue.ts';
import { DrizzleReadingStore } from './drizzle-reading-store.ts';
import { DrizzleAlertStore } from './drizzle-alert-store.ts';
import { DrizzleIncidentRecords } from '@/incidents/infrastructure/drizzle-incident-records.ts';
import { createIncidentLifecycle } from '@/incidents/application/manage-incident.use-case.ts';
import { claimBatch } from '@/processing/application/claim-batch.use-case.ts';
import { processEvent, type ProcessEventDeps } from '@/processing/application/process-event.use-case.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('worker-cycle');

let pool: Pool;

const insertRaw = async (payload: unknown): Promise<void> => {
  await pool.query(`INSERT INTO tive_events_raw (receipt_id, payload) VALUES ($1, $2)`, [
    randomUUID(),
    JSON.stringify(payload),
  ]);
};

const count = async (table: string): Promise<number> => {
  const { rows } = await pool.query<{ n: string }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return Number(rows[0]?.n ?? 0);
};

const counts = async (): Promise<Record<string, number>> => ({
  rawPending: Number(
    (await pool.query(`SELECT COUNT(*) AS n FROM tive_events_raw WHERE status = 'pending'`)).rows[0]?.n ?? 0,
  ),
  rawDone: Number(
    (await pool.query(`SELECT COUNT(*) AS n FROM tive_events_raw WHERE status = 'done'`)).rows[0]?.n ?? 0,
  ),
  rawError: Number(
    (await pool.query(`SELECT COUNT(*) AS n FROM tive_events_raw WHERE status = 'error'`)).rows[0]?.n ?? 0,
  ),
  readings: await count('readings'),
  alerts: await count('alerts'),
  incidents: await count('incidents'),
  incident_events: await count('incident_events'),
});

const clean = async (): Promise<void> => {
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM alerts`);
  await pool.query(`DELETE FROM readings`);
  await pool.query(`DELETE FROM tive_events_raw`);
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

const depsFor = (maxAttempts = 5): ProcessEventDeps => {
  const db = createDbClient(pool);
  return {
    queue: new DrizzleEventQueue(db),
    readings: new DrizzleReadingStore(db),
    alerts: new DrizzleAlertStore(db),
    incidents: createIncidentLifecycle(new DrizzleIncidentRecords(db)),
    maxAttempts,
  };
};

const readingPayload = (deviceId: string, entryTimeEpoch: number): unknown => ({
  DeviceId: deviceId,
  EntryTimeEpoch: entryTimeEpoch,
  Temperature: { Celsius: 21 },
});

const alertPayload = (alertId: string, isClosed: boolean, entryTimeEpoch: number): unknown => ({
  AlertDate: '2026-12-01T10:00:00Z',
  DeviceId: 'D-9',
  Alert: { AlertId: alertId, IsClosed: isClosed, DeviceId: 'D-9' },
  EntryTimeEpoch: entryTimeEpoch,
});

const runCycle = async (
  deps: ProcessEventDeps,
  batchSize: number,
): Promise<{ claimed: number; done: number; errored: number }> => {
  const claimed = await claimBatch(deps.queue, batchSize);
  let done = 0;
  let errored = 0;
  for (const event of claimed) {
    const outcome = await processEvent(deps, event);
    if (outcome === 'done') done += 1;
    if (outcome === 'error') errored += 1;
  }
  return { claimed: claimed.length, done, errored };
};

describe('R8: el veneno no aborta el lote y el tope aparca en error', () => {
  test('lote con lectura válida, forma desconocida y alerta válida', async () => {
    await clean();
    await insertRaw(readingPayload('D-1', 1700000000000));
    await insertRaw({ Cosa: 1 });
    await insertRaw(alertPayload(randomUUID(), false, 1700000000000));
    const deps = depsFor();
    const result = await runCycle(deps, 100);
    assert.deepEqual(result, { claimed: 3, done: 2, errored: 1 });
    const counts = await (async () => ({
      readings: await (async () => (await pool.query(`SELECT COUNT(*) AS n FROM readings`)).rows[0]?.n)(),
      alerts: await (async () => (await pool.query(`SELECT COUNT(*) AS n FROM alerts`)).rows[0]?.n)(),
      incidents: await (async () => (await pool.query(`SELECT COUNT(*) AS n FROM incidents`)).rows[0]?.n)(),
      error: await (async () =>
        (await pool.query(`SELECT COUNT(*) AS n FROM tive_events_raw WHERE status = 'error'`)).rows[0]?.n)(),
    }))();
    assert.equal(Number(counts.readings), 1);
    assert.equal(Number(counts.alerts), 1);
    assert.equal(Number(counts.incidents), 1);
    assert.equal(Number(counts.error), 1);
    await clean();
  });

  test('transitorio que supera el tope se aparca con attempts e last_error sin payload', async () => {
    await clean();
    await insertRaw(readingPayload('D-2', 1700000000000));
    const deps = depsFor(2);
    // Simula 2 fallos transitorios saboteando el store tras reclamar.
    const claimed = await claimBatch(deps.queue, 100);
    assert.equal(claimed.length, 1);
    const failing = {
      ...deps,
      readings: {
        upsert: () => Promise.reject(new Error('boom')),
      },
    } as ProcessEventDeps;
    assert.equal(await processEvent(failing, claimed[0] as RawEvent), 'pending');
    assert.equal(await processEvent(failing, { ...(claimed[0] as RawEvent), attempts: 1 }), 'error');
    const { rows } = await pool.query(`SELECT status, attempts, last_error FROM tive_events_raw LIMIT 1`);
    assert.equal(rows[0]?.status, 'error');
    assert.equal(rows[0]?.attempts, 2);
    assert.equal(rows[0]?.last_error, 'unexpected');
    assert.ok(!(rows[0]?.last_error as string).includes('D-2'));
    await clean();
  });
});

describe('R9: procesar dos veces no duplica nada', () => {
  test('ciclo completo dos veces: conteos idénticos', async () => {
    await clean();
    const alertId = randomUUID();
    await insertRaw(readingPayload('D-3', 1700000000001));
    await insertRaw(alertPayload(alertId, false, 1700000000002));
    await insertRaw(alertPayload(alertId, true, 1700000000003));
    const deps = depsFor();
    const first = await runCycle(deps, 100);
    assert.deepEqual(first, { claimed: 3, done: 3, errored: 0 });
    const afterFirst = await counts();
    assert.equal(afterFirst['readings'], 1);
    assert.equal(afterFirst['alerts'], 2);
    assert.equal(afterFirst['incidents'], 1);
    assert.equal(afterFirst['incident_events'], 2);

    // Simula caídas antes de marcar: vuelve todo a pending y reprocesa.
    await pool.query(`UPDATE tive_events_raw SET status = 'pending'`);
    const second = await runCycle(deps, 100);
    assert.deepEqual(second, { claimed: 3, done: 3, errored: 0 });
    assert.deepEqual(await counts(), { ...afterFirst, rawPending: 0, rawDone: 3, rawError: 0 });
    await clean();
  });
});
