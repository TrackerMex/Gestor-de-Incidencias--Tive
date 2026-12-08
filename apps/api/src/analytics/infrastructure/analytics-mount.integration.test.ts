import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '../../db/client.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from '../../db/test-helpers.ts';
import { createApp } from '../../app.ts';
import { CheckHealth } from '../../health/application/check-health.use-case.ts';
import { DrizzleAnalyticsRepository } from './drizzle-analytics-repository.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('analytics-mount');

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

const app = () =>
  createApp({
    checkHealth: new CheckHealth({ check: async () => 'up' }, { timeoutMs: 2000 }),
    ingestion: {
      secret: undefined,
      maxBodyBytes: 1_048_576,
      ports: {
        store: { save: () => Promise.reject(new Error('no usado')) },
        spool: {
          save: () => Promise.reject(new Error('no usado')),
          list: () => Promise.resolve({ deliveries: [], corrupt: [] }),
          remove: () => Promise.resolve(),
        },
        log: { log: () => {} },
        dbTimeoutMs: 0,
      },
    },
    analytics: { repository: new DrizzleAnalyticsRepository(db), repeatThreshold: 3 },
  });

/** R1: `GET /api/analytics` montado y público en la app real. */
describe('R1: la app expone /api/analytics sin sesión', () => {
  test('200 con el resumen del periodo y 503 sin repositorio', async () => {
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES
       ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'open', 'dev-1', 'AL-M1', '2026-12-01T10:00:00.000Z')`,
    );
    await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES
       ('AL-M1', false, 'dev-1', '2026-12-01T10:00:00.000Z', 'OTRO', '{}')`,
    );
    const res = await app().request('/api/analytics?from=2026-12-01T00:00:00.000Z&to=2026-12-02T00:00:00.000Z');
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body['totalIncidents'], 1);
    assert.equal(body['period'], 'custom');
    assert.equal((body['hourly'] as unknown[]).length, 24);
    await pool.query(`DELETE FROM incidents`);
    await pool.query(`DELETE FROM alerts`);
    const stub = createApp({
      checkHealth: new CheckHealth({ check: async () => 'up' }, { timeoutMs: 2000 }),
      ingestion: {
        secret: undefined,
        maxBodyBytes: 1_048_576,
        ports: {
          store: { save: () => Promise.reject(new Error('no usado')) },
          spool: {
            save: () => Promise.reject(new Error('no usado')),
            list: () => Promise.resolve({ deliveries: [], corrupt: [] }),
            remove: () => Promise.resolve(),
          },
          log: { log: () => {} },
          dbTimeoutMs: 0,
        },
      },
    });
    assert.equal((await stub.request('/api/analytics')).status, 503);
  });
});
