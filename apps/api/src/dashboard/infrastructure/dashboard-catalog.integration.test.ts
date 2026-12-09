import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { createDashboardRoutes } from './dashboard.routes.ts';
import { DrizzleDashboardRepository } from './drizzle-dashboard-repository.ts';
import { DrizzleAlertCatalogRepository } from '@/alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '@/alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { createAlwaysUnavailableFeed } from './pg-change-feed.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('dashboard-catalog');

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
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM alerts`);
  await pool.query(`DELETE FROM readings`);
  await pool.query(`DELETE FROM alert_catalog`);
};

const server = (): ReturnType<typeof createDashboardRoutes> =>
  createDashboardRoutes({
    reader: new DrizzleDashboardRepository(db, {
      repository: new DrizzleAlertCatalogRepository(db),
      overrides: new RawCustomFieldSeverityReader(),
    }),
    feed: createAlwaysUnavailableFeed(),
  });

/** R5: la proyección pública incluye severidad, protocolo, meta y pendiente. */
describe('R5: el tablero enriquece con el catálogo sin sesión', () => {
  test('tipo conocido, desconocido (pendiente y materializado) y sin alerta', async () => {
    const repo = new DrizzleAlertCatalogRepository(db);
    await repo.create({
      alertType: 'temperature',
      alertTypeId: null,
      label: 'Temperatura',
      severity: 'critica',
      protocolSteps: ['Paso 1', 'Paso 2'],
      responseTargetMinutes: 5,
      isDefaultPending: false,
      updatedByUserId: null,
    });
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES
       ('11111111-1111-4111-8111-111111111111', 'open', 'dev-a', 'al-known', '2026-12-01T12:00:00.000Z'),
       ('22222222-2222-4222-8222-222222222222', 'open', 'dev-b', 'al-new', '2026-12-02T12:00:00.000Z'),
       ('33333333-3333-4333-8333-333333333333', 'open', 'dev-c', NULL, '2026-12-03T12:00:00.000Z')`,
    );
    await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type) VALUES
       ('al-known', false, 'dev-a', '2026-12-01T11:00:00.000Z', 'temperature'),
       ('al-new', false, 'dev-b', '2026-12-02T11:00:00.000Z', 'tipo-nuevo-xyz')`,
    );
    const app = server();
    const list = (await (await app.request('/incidents')).json()) as { items: Array<Record<string, unknown>> };
    assert.equal(list.items.length, 3);
    const known = list.items.find((i) => i['id'] === '11111111-1111-4111-8111-111111111111');
    assert.deepEqual(
      {
        severity: known?.['severity'],
        protocolSteps: known?.['protocolSteps'],
        responseTargetMinutes: known?.['responseTargetMinutes'],
        catalogPending: known?.['catalogPending'],
      },
      { severity: 'critica', protocolSteps: ['Paso 1', 'Paso 2'], responseTargetMinutes: 5, catalogPending: false },
    );
    const unknown = list.items.find((i) => i['id'] === '22222222-2222-4222-8222-222222222222');
    assert.equal(unknown?.['severity'], 'relevante');
    assert.equal(unknown?.['responseTargetMinutes'], 10);
    assert.equal(unknown?.['catalogPending'], true);
    assert.ok(Array.isArray(unknown?.['protocolSteps']) && (unknown?.['protocolSteps'] as unknown[]).length > 0);
    // El tipo desconocido quedó materializado como pendiente.
    const materialized = await repo.findByAlertType('tipo-nuevo-xyz');
    assert.ok(materialized !== null && materialized.isDefaultPending);
    const none = list.items.find((i) => i['id'] === '33333333-3333-4333-8333-333333333333');
    assert.deepEqual(
      {
        severity: none?.['severity'],
        protocolSteps: none?.['protocolSteps'],
        responseTargetMinutes: none?.['responseTargetMinutes'],
        catalogPending: none?.['catalogPending'],
      },
      { severity: null, protocolSteps: [], responseTargetMinutes: null, catalogPending: false },
    );
    const detail = (await (await app.request('/incidents/11111111-1111-4111-8111-111111111111')).json()) as Record<
      string,
      unknown
    >;
    assert.equal(detail['severity'], 'critica');
    assert.deepEqual(detail['protocolSteps'], ['Paso 1', 'Paso 2']);
    await clean();
  });
});
