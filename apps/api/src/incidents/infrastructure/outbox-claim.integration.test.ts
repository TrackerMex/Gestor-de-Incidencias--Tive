import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client, Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleOperatorStore } from './drizzle-operator-store.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('incident-outbox');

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

const clean = async (): Promise<void> => {
  await pool.query(`DELETE FROM incident_tive_outbox`);
  await pool.query(`DELETE FROM incident_action_receipts`);
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM alerts`);
  await pool.query(`DELETE FROM audit_log`);
  await pool.query(`DELETE FROM users`);
};

const seedJob = async (input: {
  userId: string;
  incidentId: string;
  state?: string;
  attempts?: number;
  nextAttemptAt?: Date;
  claimedBy?: string | null;
  claimedAt?: Date | null;
}): Promise<string> => {
  const { rows: receipts } = await pool.query(
    `INSERT INTO incident_action_receipts (incident_id, actor_user_id, idempotency_key, action, content_hash, result_status, result_body, sync_status, occurred_at)
     VALUES ($1, $2, gen_random_uuid(), 'attend', 'hash', 202, '{}', 'pending', now()) RETURNING id`,
    [input.incidentId, input.userId],
  );
  const receiptRow = receipts[0] as Record<string, string> | undefined;
  assert.ok(typeof receiptRow?.['id'] === 'string');
  const receiptId: string = receiptRow['id'];
  const { rows: jobs } = await pool.query(
    `INSERT INTO incident_tive_outbox (receipt_id, incident_id, shipment_id, alert_id, target_status, attempts, next_attempt_at, state, claimed_by, claimed_at)
     VALUES ($1, $2, 'S1', 'A1', 1, $3, $4, $5, $6, $7) RETURNING id`,
    [
      receiptId,
      input.incidentId,
      input.attempts ?? 0,
      (input.nextAttemptAt ?? new Date(0)).toISOString(),
      input.state ?? 'pending',
      input.claimedBy ?? null,
      input.claimedAt === undefined || input.claimedAt === null ? null : input.claimedAt.toISOString(),
    ],
  );
  const jobRow = jobs[0] as Record<string, string> | undefined;
  assert.ok(typeof jobRow?.['id'] === 'string');
  return jobRow['id'];
};

/** R11: reclamación exclusiva, recuperación y supersede; R9: aviso SSE al confirmar. */
describe('R11: el outbox se reclama en exclusiva y se recupera tras interrupciones', () => {
  test('dos consumidores no reclaman el mismo trabajo', async () => {
    const { rows: users } = await pool.query(
      `INSERT INTO users (email, password_hash, role) VALUES ('op@x.y', 'h', 'monitorista') RETURNING id`,
    );
    const userId = (users[0] as Record<string, string>)['id'] as string;
    const { rows: incidents } = await pool.query(
      `INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', 'dev-1', now()) RETURNING id`,
    );
    const incidentId = (incidents[0] as Record<string, string>)['id'] as string;
    const jobId = await seedJob({ userId, incidentId });
    const storeA = new DrizzleOperatorStore(db);
    const storeB = new DrizzleOperatorStore(db);
    const [a, b] = await Promise.all([
      storeA.claimNext(new Date(), 'worker-a', 300_000, 5),
      storeB.claimNext(new Date(), 'worker-b', 300_000, 5),
    ]);
    const winners = [a, b].filter((j) => j !== null);
    assert.equal(winners.length, 1);
    assert.equal(winners[0]?.id, jobId);
    await clean();
  });

  test('reclamo exclusivo, recuperación de reclamo vencido y supersede', async () => {
    const { rows: users } = await pool.query(
      `INSERT INTO users (email, password_hash, role) VALUES ('op2@x.y', 'h', 'monitorista') RETURNING id`,
    );
    const userId = (users[0] as Record<string, string>)['id'] as string;
    const { rows: incidents } = await pool.query(
      `INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', 'dev-2', now()) RETURNING id`,
    );
    const incidentId = (incidents[0] as Record<string, string>)['id'] as string;
    const store = new DrizzleOperatorStore(db);
    const jobId = await seedJob({ userId, incidentId });
    const first = await store.claimNext(new Date(), 'worker-a', 300_000, 5);
    assert.ok(first !== null && first.id === jobId && first.attempts === 1);
    // Segundo consumidor: el trabajo está reclamado y no ha vencido.
    assert.equal(await store.claimNext(new Date(), 'worker-b', 300_000, 5), null);
    // Reclamo vencido: otro worker lo recupera.
    const later = new Date(Date.now() + 600_000);
    const recovered = await store.claimNext(later, 'worker-b', 300_000, 5);
    assert.ok(recovered !== null && recovered.id === jobId && recovered.attempts === 2);
    // Con 5 intentos ya no es elegible; failStuckExhausted lo cierra como failed.
    await pool.query(
      `UPDATE incident_tive_outbox SET attempts = 5, claimed_at = now() - interval '1 hour' WHERE id = $1`,
      [jobId],
    );
    assert.equal(await store.claimNext(new Date(), 'worker-c', 300_000, 5), null);
    const failedId = await store.failStuckExhausted(new Date(), 5);
    assert.equal(failedId, jobId);
    const { rows } = await pool.query(`SELECT state FROM incident_tive_outbox WHERE id = $1`, [jobId]);
    assert.equal((rows[0] as Record<string, unknown>)['state'], 'failed');
    await clean();
  });

  test('finalizar publica la señal SSE sin datos', async () => {
    const listener = new Client({ connectionString: dbUrl });
    await listener.connect();
    try {
      await listener.query(`LISTEN "dashboard_invalidate"`);
      const notified = new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('sin aviso SSE')), 8000);
        listener.on('notification', (message) => {
          clearTimeout(timer);
          resolve(String(message.payload ?? ''));
        });
      });
      const { rows: users } = await pool.query(
        `INSERT INTO users (email, password_hash, role) VALUES ('op3@x.y', 'h', 'monitorista') RETURNING id`,
      );
      const userId = (users[0] as Record<string, string>)['id'] as string;
      const { rows: incidents } = await pool.query(
        `INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', 'dev-3', now()) RETURNING id`,
      );
      const incidentId = (incidents[0] as Record<string, string>)['id'] as string;
      const store = new DrizzleOperatorStore(db);
      const jobId = await seedJob({ userId, incidentId });
      await store.finalize(jobId, { kind: 'synced' }, new Date());
      assert.equal(await notified, '{}');
    } finally {
      await listener.end();
    }
    await clean();
  });
});
