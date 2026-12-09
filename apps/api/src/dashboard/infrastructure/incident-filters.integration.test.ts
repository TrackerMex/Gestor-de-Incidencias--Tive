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
import { DrizzleUserRepository } from '@/auth/infrastructure/drizzle-user-repository.ts';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import { ScryptPasswordHasher } from '@/auth/infrastructure/scrypt-password-hasher.ts';
import { createAlwaysUnavailableFeed } from './pg-change-feed.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('dashboard-filters');
const SECRET = 'filters-test-secret-que-supera-32-chars!!';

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

const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });

const app = (): Hono =>
  new Hono().route(
    '/api/dashboard',
    createDashboardRoutes({
      reader: new DrizzleDashboardRepository(db, {
        repository: new DrizzleAlertCatalogRepository(db),
        overrides: new RawCustomFieldSeverityReader(),
      }),
      feed: createAlwaysUnavailableFeed(),
      sessions,
      users: new DrizzleUserRepository(db),
    }),
  );

const get = async (path: string, cookie?: string): Promise<Response> =>
  app().request(path, cookie === undefined ? undefined : { headers: { cookie } });

const rowId = (row: Record<string, unknown>): string => {
  const id = row['id'];
  if (typeof id !== 'string') throw new Error('fila sin id');
  return id;
};

const pageIds = async (
  path: string,
  cookie?: string,
): Promise<{ items: Array<{ id: string }>; nextCursor: string | null }> => {
  const res = await get(path, cookie);
  assert.equal(res.status, 200, path);
  return (await res.json()) as { items: Array<{ id: string }>; nextCursor: string | null };
};

/** Siembra determinista: estados, tipos, severidades, simulación, fechas y actores. */
async function seed(): Promise<{ monCookie: string; adminCookie: string }> {
  const hash = await new ScryptPasswordHasher().hash('clave-12345678');
  const monRow = (
    await pool.query(
      `INSERT INTO users (email, password_hash, role) VALUES ('mon@x.test', $1, 'monitorista') RETURNING id`,
      [hash],
    )
  ).rows[0] as Record<string, unknown>;
  const adminRow = (
    await pool.query(`INSERT INTO users (email, password_hash, role) VALUES ('adm@x.test', $1, 'admin') RETURNING id`, [
      hash,
    ])
  ).rows[0] as Record<string, unknown>;
  const mon = rowId(monRow);
  const admin = rowId(adminRow);
  await pool.query(
    `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
     ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 30),
     ('TEMP_LOW', 'Temperatura baja', 'relevante', '[]', 60)`,
  );
  await pool.query(
    `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES
     ('AL-1', false, 'dev-a', '2026-12-01T10:00:00Z', 'TEMP_HIGH', '{"n":1}'),
     ('AL-2', false, 'dev-b', '2026-12-01T11:00:00Z', 'TEMP_LOW', '{"customSeverity":"critica"}'),
     ('AL-3', false, 'dev-sim', '2026-12-01T12:00:00Z', 'TEMP_HIGH', '{"IsSimulation":true}'),
     ('AL-4', false, 'dev-c', '2026-12-02T10:00:00Z', 'TEMP_HIGH', '{"n":4}')`,
  );
  const i1 = (
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, shipment_id, alert_id, opened_at) VALUES ('11111111-1111-4111-8111-111111111111', 'open', 'dev-a', 'SHIP-1', 'AL-1', '2026-12-01T10:00:00Z') RETURNING id`,
    )
  ).rows[0] as Record<string, string>;
  const i2 = (
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES ('22222222-2222-4222-8222-222222222222', 'in_progress', 'dev-b', 'AL-2', '2026-12-01T11:00:00Z') RETURNING id`,
    )
  ).rows[0] as Record<string, string>;
  const i3 = (
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES ('33333333-3333-4333-8333-333333333333', 'open', 'dev-sim', 'AL-3', '2026-12-01T12:00:00Z') RETURNING id`,
    )
  ).rows[0] as Record<string, string>;
  const i4 = (
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, alert_id, opened_at, closed_at) VALUES ('44444444-4444-4444-8444-444444444444', 'resolved', 'dev-c', 'AL-4', '2026-12-02T10:00:00Z', '2026-12-03T00:00:00Z') RETURNING id`,
    )
  ).rows[0] as Record<string, string>;
  await pool.query(
    `INSERT INTO incident_events (incident_id, kind, occurred_at, detail, actor_user_id) VALUES
     ($1, 'attended', '2026-12-01T10:30:00Z', '{}', $2),
     ($3, 'resolved', '2026-12-03T01:00:00Z', '{"outcome":"resolved_with_contact","closingNotes":"ok"}', $4)`,
    [i1['id'], mon, i4['id'], admin],
  );
  await pool.query(
    `INSERT INTO readings (device_id, entry_time, shipment_id, location_address) VALUES ('dev-a', '2026-12-01T10:05:00Z', 'SHIP-1', 'Av. Siempre Viva 123')`,
  );
  assert.ok(i2['id'] !== undefined && i3['id'] !== undefined);
  return {
    monCookie: `tive_session=${sessions.issue({ id: mon, role: 'monitorista' }).token}`,
    adminCookie: `tive_session=${sessions.issue({ id: admin, role: 'admin' }).token}`,
  };
}

const clean = async (): Promise<void> => {
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incident_action_receipts`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM alerts`);
  await pool.query(`DELETE FROM readings`);
  await pool.query(`DELETE FROM alert_catalog`);
  await pool.query(`DELETE FROM users`);
  await pool.query(`DELETE FROM sync_checkpoints`);
};

/** R1: filtros combinables, búsqueda, vistas y paginación ligada al filtro. */
describe('R1: la lista filtra, busca y pagina con cursor ligado', () => {
  test('combina estado, tipo, severidad, dispositivo, envío, fechas y q', async () => {
    const { monCookie } = await seed();
    try {
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?status=open')).items.map((i) => i.id),
        ['11111111-1111-4111-8111-111111111111'],
      );
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?alertType=TEMP_LOW')).items.map((i) => i.id),
        ['22222222-2222-4222-8222-222222222222'],
      );
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?severity=relevante')).items.map((i) => i.id),
        [],
      );
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?deviceId=dev-a')).items.map((i) => i.id),
        ['11111111-1111-4111-8111-111111111111'],
      );
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?shipmentId=SHIP-1')).items.map((i) => i.id),
        ['11111111-1111-4111-8111-111111111111'],
      );
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?from=2026-12-02T00%3A00%3A00Z&to=2026-12-02T23%3A59%3A59Z')).items.map(
          (i) => i.id,
        ),
        ['44444444-4444-4444-8444-444444444444'],
      );
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?q=siempre%20viva')).items.map((i) => i.id),
        ['11111111-1111-4111-8111-111111111111'],
      );
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?q=SHIP-1')).items.map((i) => i.id),
        ['11111111-1111-4111-8111-111111111111'],
      );
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?status=open&deviceId=dev-a&severity=critica')).items.map((i) => i.id),
        ['11111111-1111-4111-8111-111111111111'],
      );
      void monCookie;
    } finally {
      await clean();
    }
  });

  test('vistas: critical, unattended, simulations y mías con sesión', async () => {
    const { monCookie } = await seed();
    try {
      assert.deepEqual((await pageIds('/api/dashboard/incidents?view=critical')).items.map((i) => i.id).sort(), [
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
        '44444444-4444-4444-8444-444444444444',
      ]);
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?view=unattended')).items.map((i) => i.id),
        ['11111111-1111-4111-8111-111111111111'],
      );
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?view=simulations')).items.map((i) => i.id),
        ['33333333-3333-4333-8333-333333333333'],
      );
      assert.deepEqual((await pageIds('/api/dashboard/incidents?view=all')).items.map((i) => i.id).sort(), [
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
        '44444444-4444-4444-8444-444444444444',
      ]);
      assert.equal((await get('/api/dashboard/incidents?view=mine')).status, 401);
      assert.deepEqual(
        (await pageIds('/api/dashboard/incidents?view=mine', monCookie)).items.map((i) => i.id),
        ['11111111-1111-4111-8111-111111111111'],
      );
    } finally {
      await clean();
    }
  });

  test('parámetros inválidos y cursor de otro filtro dan 400', async () => {
    await seed();
    try {
      for (const path of [
        '/api/dashboard/incidents?status=raro',
        '/api/dashboard/incidents?severity=grave',
        '/api/dashboard/incidents?view=todo',
        '/api/dashboard/incidents?limit=0',
        '/api/dashboard/incidents?limit=101',
        '/api/dashboard/incidents?cursor=no-es-cursor',
        '/api/dashboard/incidents?from=no-fecha',
        '/api/dashboard/incidents?from=2026-12-03T00:00:00Z&to=2026-12-01T00:00:00Z',
      ]) {
        assert.equal((await get(path)).status, 400, path);
      }
      const first = await pageIds('/api/dashboard/incidents?limit=1');
      assert.notEqual(first.nextCursor, null);
      const foreign = await get(
        `/api/dashboard/incidents?status=open&cursor=${encodeURIComponent(first.nextCursor as string)}`,
      );
      assert.equal(foreign.status, 400);
    } finally {
      await clean();
    }
  });

  test('paginación estable: sin saltos ni duplicados con filtros', async () => {
    await seed();
    try {
      const seen: string[] = [];
      let cursor: string | null = null;
      for (let page = 0; page < 5; page += 1) {
        const path =
          cursor === null
            ? '/api/dashboard/incidents?limit=2'
            : `/api/dashboard/incidents?limit=2&cursor=${encodeURIComponent(cursor)}`;
        const body = await pageIds(path);
        for (const item of body.items) {
          assert.ok(!seen.includes(item.id), `duplicado ${item.id}`);
          seen.push(item.id);
        }
        cursor = body.nextCursor;
        if (cursor === null) break;
      }
      assert.deepEqual(seen.sort(), [
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
        '44444444-4444-4444-8444-444444444444',
      ]);
      assert.equal(cursor, null);
    } finally {
      await clean();
    }
  });
});
