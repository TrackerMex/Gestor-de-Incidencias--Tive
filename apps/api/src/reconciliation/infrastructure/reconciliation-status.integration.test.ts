import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { Pool, Client } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import { DrizzleUserRepository } from '@/auth/infrastructure/drizzle-user-repository.ts';
import { DrizzleAuditLogger } from '@/auth/infrastructure/drizzle-audit-logger.ts';
import { ScryptPasswordHasher } from '@/auth/infrastructure/scrypt-password-hasher.ts';
import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import type { ReconciliationRoundRunner } from '@/reconciliation/domain/reconciliation-ports.ts';
import { PostgresReconciliationLock } from './postgres-reconciliation-lock.ts';
import { ReconciliationTriggerService } from './reconciliation-trigger.ts';
import { DrizzleCheckpointStore } from './drizzle-checkpoint-store.ts';
import { createReconciliationRoutes } from './reconciliation.routes.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('reconciliation-status');
const SECRET = 'status-test-secret-que-supera-32-chars!!!';

let pool: Pool;
let db: DbClient;
let lockClient: Client;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
  db = createDbClient(pool);
  lockClient = new Client({ connectionString: dbUrl });
  await lockClient.connect();
});

after(async () => {
  await lockClient.end().catch(() => {});
  await pool.end();
  await dropScratchDb(dbUrl);
});

/** R7: `POST /run` audita y `GET /status` refleja rondas reales contra Postgres. */
describe('R7: estado y disparo manual integrados con Postgres', () => {
  test('202 con auditoría; running durante la ronda y última ronda al terminar', async () => {
    const hash = await new ScryptPasswordHasher().hash('admin-12345678');
    const created = await pool.query(
      `INSERT INTO users (email, password_hash, role) VALUES ('admin@example.com', $1, 'admin') RETURNING id`,
      [hash],
    );
    const adminId = (created.rows[0] as Record<string, unknown>)['id'] as string;
    const store = new DrizzleCheckpointStore(db);
    await store.saveLastRun({
      kind: 'last_run',
      runId: 'run-previa',
      reason: 'scheduled',
      status: 'ok',
      startedAt: new Date('2026-12-07T00:00:00.000Z'),
      finishedAt: new Date('2026-12-07T00:05:00.000Z'),
      shipmentsProcessed: 1,
      shipmentsFailed: 0,
      readingsRecovered: 5,
      alertsRecovered: 1,
      incidentsAffected: 1,
      parkedShipments: [],
      errors: [],
      discrepancies: [],
    });

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const rounds: ReconciliationRoundRunner = {
      run: () =>
        gate.then(() => ({
          runId: 'run-1',
          reason: 'manual' as const,
          status: 'ok' as const,
          startedAt: new Date('2026-12-08T00:00:00.000Z'),
          finishedAt: new Date('2026-12-08T00:01:00.000Z'),
          shipmentsProcessed: 0,
          shipmentsFailed: 0,
          readingsRecovered: 0,
          alertsRecovered: 0,
          incidentsAffected: 0,
          parkedShipments: [],
          errors: [],
          discrepancies: [],
        })),
    };
    const trigger = new ReconciliationTriggerService({
      enabled: true,
      tive: {} as TiveApiClient,
      lock: new PostgresReconciliationLock(lockClient),
      rounds,
    });
    const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });
    const app = new Hono().route(
      '/api/reconciliation',
      createReconciliationRoutes({
        trigger,
        status: store,
        audit: new DrizzleAuditLogger(db),
        sessions,
        users: new DrizzleUserRepository(db),
      }),
    );
    const cookie = `tive_session=${sessions.issue({ id: adminId, role: 'admin' }).token}`;

    const run = await app.request('/api/reconciliation/run', { method: 'POST', headers: { cookie } });
    assert.equal(run.status, 202);
    const accepted = (await run.json()) as Record<string, unknown>;
    assert.equal(accepted['accepted'], true);
    assert.equal(typeof accepted['runId'], 'string');

    const during = (await (await app.request('/api/reconciliation/status', { headers: { cookie } })).json()) as Record<
      string,
      unknown
    >;
    assert.equal(during['running'], true);
    assert.equal((during['lastRun'] as Record<string, unknown>)['runId'], 'run-previa');

    release();
    await new Promise((resolve) => setTimeout(resolve, 50));
    const afterRun = (await (
      await app.request('/api/reconciliation/status', { headers: { cookie } })
    ).json()) as Record<string, unknown>;
    assert.equal(afterRun['running'], false);

    const auditRows = await pool.query(
      `SELECT actor_user_id, action, detail FROM audit_log WHERE action = 'reconciliation:manual_run'`,
    );
    assert.equal(auditRows.rows.length, 1);
    assert.equal((auditRows.rows[0] as Record<string, unknown>)['actor_user_id'], adminId);
    assert.deepEqual((auditRows.rows[0] as Record<string, unknown>)['detail'], {
      runId: accepted['runId'],
      reason: 'manual',
    });
  });
});
