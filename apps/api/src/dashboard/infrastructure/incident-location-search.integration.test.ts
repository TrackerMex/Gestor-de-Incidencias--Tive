import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { Hono } from 'hono';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { parseIncidentFilters } from '@/dashboard/application/parse-incident-filters.ts';
import { DrizzleAlertCatalogRepository } from '@/alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '@/alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { DrizzleUserRepository } from '@/auth/infrastructure/drizzle-user-repository.ts';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import { createDashboardRoutes } from './dashboard.routes.ts';
import { DrizzleDashboardRepository } from './drizzle-dashboard-repository.ts';
import { createAlwaysUnavailableFeed } from './pg-change-feed.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('location-search');
const INCIDENT = '24242424-2424-4424-8424-242424242424';

let pool: Pool;
let db: DbClient;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
  db = createDbClient(pool);
  await pool.query(
    `INSERT INTO incidents (id, status, device_id, shipment_id, opened_at) VALUES ($1, 'open', 'dev-loc', 'S-LOC', '2026-12-08T09:00:00Z')`,
    [INCIDENT],
  );
});

after(async () => {
  await pool.end();
  await dropScratchDb(dbUrl);
});

const repository = (): DrizzleDashboardRepository =>
  new DrizzleDashboardRepository(db, {
    repository: new DrizzleAlertCatalogRepository(db),
    overrides: new RawCustomFieldSeverityReader(),
  });

const app = (): Hono =>
  new Hono().route(
    '/api/dashboard',
    createDashboardRoutes({
      reader: repository(),
      feed: createAlwaysUnavailableFeed(),
      sessions: new HmacSessionService({ secret: 'location-search-secret-que-supera-32!!', ttlSeconds: 3600 }),
      users: new DrizzleUserRepository(db),
    }),
  );

/** Coincidencias de `q` en el listado, los KPIs y la exportación, que comparten el filtro. */
const matches = async (q: string): Promise<{ list: string[]; kpis: number; export: number }> => {
  const listed = await app().request(`/api/dashboard/incidents?q=${encodeURIComponent(q)}`);
  assert.equal(listed.status, 200);
  const kpis = await app().request(`/api/dashboard/kpis?q=${encodeURIComponent(q)}`);
  assert.equal(kpis.status, 200);
  const exported = await repository().listExportRows(parseIncidentFilters({ q }), 10);
  return {
    list: ((await listed.json()) as { items: Array<{ id: string }> }).items.map((item) => item.id),
    kpis: ((await kpis.json()) as { openCount: number }).openCount,
    export: exported.rows.length,
  };
};

describe('R15 (#24): la búsqueda usa la última dirección conocida del dispositivo', () => {
  test('una lectura posterior sin ubicación no oculta la dirección anterior', async () => {
    await pool.query(
      `INSERT INTO readings (device_id, entry_time, shipment_id, source, location_address, latitude, longitude)
       VALUES ('dev-loc', '2026-12-08T10:00:00Z', 'S-LOC', 'api', 'Av. Prueba 1', 19.4, -99.1),
              ('dev-loc', '2026-12-08T11:00:00Z', 'S-LOC', 'api', NULL, NULL, NULL)`,
    );
    assert.deepEqual(await matches('prueba'), { list: [INCIDENT], kpis: 1, export: 1 });
    assert.deepEqual(await matches('dev-loc'), { list: [INCIDENT], kpis: 1, export: 1 });
  });

  test('con una dirección más reciente distinta, la antigua deja de encontrarla', async () => {
    await pool.query(
      `INSERT INTO readings (device_id, entry_time, shipment_id, source, location_address)
       VALUES ('dev-loc', '2026-12-08T12:00:00Z', 'S-LOC', 'api', 'Calle Nueva 2')`,
    );
    assert.deepEqual(await matches('prueba'), { list: [], kpis: 0, export: 0 });
    assert.deepEqual(await matches('NUEVA'), { list: [INCIDENT], kpis: 1, export: 1 });
  });
});
