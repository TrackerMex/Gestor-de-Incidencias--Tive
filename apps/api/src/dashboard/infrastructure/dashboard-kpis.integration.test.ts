import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { Hono } from 'hono';
import { createDbClient, type DbClient } from '../../db/client.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from '../../db/test-helpers.ts';
import { createDashboardRoutes } from './dashboard.routes.ts';
import { DrizzleDashboardRepository } from './drizzle-dashboard-repository.ts';
import { DrizzleAlertCatalogRepository } from '../../alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '../../alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { createAlwaysUnavailableFeed } from './pg-change-feed.ts';
import { mexicoMidnightUtc } from '../domain/mexico-time.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('dashboard-kpis');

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

const app = (): Hono =>
  new Hono().route(
    '/api/dashboard',
    createDashboardRoutes({
      reader: new DrizzleDashboardRepository(db, {
        repository: new DrizzleAlertCatalogRepository(db),
        overrides: new RawCustomFieldSeverityReader(),
      }),
      feed: createAlwaysUnavailableFeed(),
    }),
  );

const get = (path: string): Promise<Response> => Promise.resolve(app().request(path));

/** R2: KPIs coherentes con filtros en SQL agregado. */
describe('R2: los KPIs agregan sin duplicar y respetan filtros y turno', () => {
  test('conteos, más antigua con meta y resueltas en turno', async () => {
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 30)`,
    );
    const openOld = '11111111-1111-4111-8111-111111111111';
    const openNew = '22222222-2222-4222-8222-222222222222';
    const res1 = '33333333-3333-4333-8333-333333333333';
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, shipment_id, alert_id, opened_at) VALUES
       ($1, 'open', 'dev-a', 'S1', 'AL-1', '2026-12-01T10:00:00.000Z'),
       ($2, 'in_progress', 'dev-b', null, 'AL-2', '2026-12-01T11:00:00.000Z'),
       ($3, 'resolved', 'dev-c', null, 'AL-3', '2026-12-02T10:00:00.000Z')`,
      [openOld, openNew, res1],
    );
    await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES
       ('AL-1', false, 'dev-a', '2026-12-01T10:00:00.000Z', 'TEMP_HIGH', '{"n":1}'),
       ('AL-2', false, 'dev-b', '2026-12-01T11:00:00.000Z', 'otro', '{"severity":"relevante"}'),
       ('AL-3', true, 'dev-c', '2026-12-02T10:00:00.000Z', 'TEMP_HIGH', '{"n":3}'),
       ('AL-4', false, 'dev-sim', '2026-12-01T12:00:00.000Z', 'TEMP_HIGH', '{"IsSimulation":true}')`,
    );
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES
       ('44444444-4444-4444-8444-444444444444', 'resolved', 'dev-d', 'AL-4', '2026-12-01T12:00:00.000Z')`,
    );
    const now = new Date();
    const shiftStart = mexicoMidnightUtc(now);
    const inShift = new Date(shiftStart.getTime() + 60_000).toISOString();
    const beforeShift = new Date(shiftStart.getTime() - 60_000).toISOString();
    await pool.query(
      `INSERT INTO incident_events (incident_id, kind, occurred_at, detail) VALUES
       ($1, 'resolved', $2, '{"outcome":"resolved_with_contact"}'),
       ($3, 'resolved', $4, '{"outcome":"false_alarm"}')`,
      [res1, inShift, openOld, beforeShift],
    );
    const res = await get('/api/dashboard/kpis');
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body['openCount'], 2);
    assert.equal(body['criticalCount'], 2);
    assert.equal(body['criticalUnattendedCount'], 1);
    assert.equal(body['relevantCount'], 1);
    assert.equal(body['ordinaryCount'], 0);
    assert.equal(body['resolvedInShiftCount'], 1);
    const oldest = body['oldestUnattended'] as Record<string, unknown>;
    assert.equal(oldest['id'], openOld);
    assert.equal(oldest['targetMinutes'], 30);
    assert.equal(oldest['overTarget'], true);
    assert.ok(typeof oldest['elapsedMinutes'] === 'number' && (oldest['elapsedMinutes'] as number) > 30);
    await pool.query(`DELETE FROM incident_events`);
    await pool.query(`DELETE FROM incident_action_receipts`);
    await pool.query(`DELETE FROM incidents`);
    await pool.query(`DELETE FROM alerts`);
    await pool.query(`DELETE FROM alert_catalog`);
  });
});
