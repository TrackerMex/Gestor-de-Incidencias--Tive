import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { Hono } from 'hono';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { createDashboardRoutes } from './dashboard.routes.ts';
import { DrizzleDashboardRepository } from './drizzle-dashboard-repository.ts';
import { DrizzleAlertCatalogRepository } from '@/alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '@/alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { createAlwaysUnavailableFeed } from './pg-change-feed.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('incident-arrivals-api');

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

/** R2 + R4: contrato de `GET /api/dashboard/incident-arrivals` con contenido público. */
describe('R2: las altas se leen por cursor con severidad, simulación y procedencia', () => {
  test('sin cursor devuelve línea base vacía; con after pagina en orden de seq', async () => {
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 30)`,
    );
    await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES
       ('AL-1', false, 'dev-1', '2026-12-01T10:00:00Z', 'TEMP_HIGH', '{"n":1}'),
       ('AL-2', false, 'dev-2', '2026-12-01T11:00:00Z', 'TEMP_HIGH', '{"IsSimulation":true}')`,
    );
    const i1 = (
      await pool.query(
        `INSERT INTO incidents (status, device_id, alert_id, opened_at) VALUES ('open', 'dev-1', 'AL-1', '2026-12-01T10:00:00Z') RETURNING id`,
      )
    ).rows[0] as Record<string, unknown>;
    const i2 = (
      await pool.query(
        `INSERT INTO incidents (status, device_id, alert_id, opened_at) VALUES ('open', 'dev-2', 'AL-2', '2026-12-01T11:00:00Z') RETURNING id`,
      )
    ).rows[0] as Record<string, unknown>;
    await pool.query(
      `INSERT INTO incident_events (incident_id, kind, occurred_at, detail) VALUES
       ($1, 'opened', '2026-12-01T10:00:00Z', '{"source":"webhook"}'),
       ($2, 'opened', '2026-12-01T11:00:00Z', '{"source":"api"}')`,
      [i1['id'], i2['id']],
    );
    const server = app();

    const baseline = await server.request('/api/dashboard/incident-arrivals');
    assert.equal(baseline.status, 200);
    const baseBody = (await baseline.json()) as Record<string, unknown>;
    assert.deepEqual(baseBody['items'], []);
    assert.equal(baseBody['hasMore'], false);
    const cursor = baseBody['nextCursor'] as string;
    assert.match(cursor, /^\d+$/);

    const page = await server.request('/api/dashboard/incident-arrivals?after=0');
    assert.equal(page.status, 200);
    const body = (await page.json()) as { items: Array<Record<string, unknown>>; nextCursor: string; hasMore: boolean };
    assert.equal(body.items.length, 2);
    assert.equal(body.hasMore, false);
    const first = body.items[0] as Record<string, unknown>;
    assert.match(first['seq'] as string, /^\d+$/);
    assert.deepEqual(
      { ...first, seq: '<seq>' },
      {
        seq: '<seq>',
        incidentId: i1['id'],
        deviceId: 'dev-1',
        alertType: 'TEMP_HIGH',
        alertTypeLabel: 'Temperatura alta',
        severity: 'critica',
        simulation: false,
        origin: 'webhook',
      },
    );
    const second = body.items[1] as Record<string, unknown>;
    assert.match(second['seq'] as string, /^\d+$/);
    assert.ok((second['seq'] as string) > (first['seq'] as string));
    assert.deepEqual(
      { ...second, seq: '<seq>' },
      {
        seq: '<seq>',
        incidentId: i2['id'],
        deviceId: 'dev-2',
        alertType: 'TEMP_HIGH',
        alertTypeLabel: 'Temperatura alta',
        severity: 'critica',
        simulation: true,
        origin: 'api',
      },
    );
    assert.match(body.nextCursor, /^\d+$/);

    const tail = await server.request(`/api/dashboard/incident-arrivals?after=${body.nextCursor}`);
    assert.equal(tail.status, 200);
    assert.deepEqual(((await tail.json()) as Record<string, unknown>)['items'], []);

    const bad = await server.request('/api/dashboard/incident-arrivals?after=no-es-cursor');
    assert.equal(bad.status, 400);
  });

  test('R4: un campo de severidad ajeno al contrato de #12 no cambia el valor resuelto', async () => {
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_SEV', 'Temperatura', 'critica', '[]', 30)`,
    );
    await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES
       ('AL-SEV', false, 'dev-sev', '2026-12-01T12:00:00Z', 'TEMP_SEV', '{"Severity":"ordinaria","Alert":{"Severity":"ordinaria"}}')`,
    );
    const created = (
      await pool.query(
        `INSERT INTO incidents (status, device_id, alert_id, opened_at) VALUES ('open', 'dev-sev', 'AL-SEV', '2026-12-01T12:00:00Z') RETURNING id`,
      )
    ).rows[0] as Record<string, unknown>;
    const server = app();
    const page = await server.request('/api/dashboard/incident-arrivals?after=0');
    const body = (await page.json()) as { items: Array<Record<string, unknown>> };
    const item = body.items.find((i) => i['incidentId'] === created['id']);
    assert.equal(item?.['severity'], 'critica');
    assert.equal(item?.['alertTypeLabel'], 'Temperatura');
    assert.equal(item?.['simulation'], false);
  });

  test('R2: con más de 100 altas posteriores hay paginación', async () => {
    await pool.query(`DELETE FROM incident_audio_arrivals`);
    await pool.query(`DELETE FROM incidents`);
    for (let i = 0; i < 102; i += 1) {
      await pool.query(
        `INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', $1, '2026-12-01T10:00:00Z')`,
        [`dev-pag-${i}`],
      );
    }
    const server = app();
    const first = await server.request('/api/dashboard/incident-arrivals?after=0');
    const firstBody = (await first.json()) as { items: unknown[]; nextCursor: string; hasMore: boolean };
    assert.equal(firstBody.items.length, 100);
    assert.equal(firstBody.hasMore, true);
    const second = await server.request(`/api/dashboard/incident-arrivals?after=${firstBody.nextCursor}`);
    const secondBody = (await second.json()) as { items: unknown[]; nextCursor: string; hasMore: boolean };
    assert.equal(secondBody.items.length, 2);
    assert.equal(secondBody.hasMore, false);
  });
});
