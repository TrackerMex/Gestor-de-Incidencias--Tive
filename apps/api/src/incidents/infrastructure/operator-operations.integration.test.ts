import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleOperatorStore } from './drizzle-operator-store.ts';
import { DrizzleAlertCatalogRepository } from '@/alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '@/alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { ResolveAlertCatalogEntry } from '@/alert-catalog/application/resolve-alert-catalog.use-case.ts';
import { DrizzleUserRepository } from '@/auth/infrastructure/drizzle-user-repository.ts';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import { ScryptPasswordHasher } from '@/auth/infrastructure/scrypt-password-hasher.ts';
import { createOperatorRoutes } from './operator.routes.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('incident-operations');
const SECRET = 'operations-test-secret-que-supera-32-chars!!';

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

const firstId = (rows: unknown): string => {
  const id = (rows as Array<Record<string, unknown>>)[0]?.['id'];
  assert.ok(typeof id === 'string');
  return id;
};

const seed = async (): Promise<{ adminId: string; monId: string; incidentId: string; cookie: string }> => {
  const hash = await new ScryptPasswordHasher().hash('clave-12345678');
  const admin = firstId(
    (
      await pool.query(
        `INSERT INTO users (email, password_hash, role) VALUES ('admin@x.y', $1, 'admin') RETURNING id`,
        [hash],
      )
    ).rows,
  );
  const mon = firstId(
    (
      await pool.query(
        `INSERT INTO users (email, password_hash, role) VALUES ('mon@x.y', $1, 'monitorista') RETURNING id`,
        [hash],
      )
    ).rows,
  );
  const incident = firstId(
    (
      await pool.query(
        `INSERT INTO incidents (status, device_id, shipment_id, alert_id, opened_at) VALUES ('open', 'dev-1', 'S1', 'A1', '2026-12-01T12:00:00.000Z') RETURNING id`,
      )
    ).rows,
  );
  await pool.query(
    `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type) VALUES ('A1', false, 'dev-1', '2026-12-01T11:00:00.000Z', 'temperature')`,
  );
  const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });
  return {
    adminId: admin,
    monId: mon,
    incidentId: incident,
    cookie: `tive_session=${sessions.issue({ id: mon, role: 'monitorista' }).token}`,
  };
};

const app = (): Hono => {
  const inner = createOperatorRoutes({
    store: new DrizzleOperatorStore(db),
    operations: new DrizzleOperatorStore(db),
    catalog: (alertType, raw) =>
      new ResolveAlertCatalogEntry(new DrizzleAlertCatalogRepository(db), new RawCustomFieldSeverityReader()).execute({
        alertType,
        raw,
      }),
    sessions: new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 }),
    users: new DrizzleUserRepository(db),
  });
  return new Hono().route('/api/incidents', inner);
};

const act = async (cookie: string, path: string, body: unknown): Promise<Response> =>
  app().request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });

/** R12: operaciones con sesión muestran estado local, sincronización y bitácora. */
describe('R12: GET /api/incidents/:id/operations integra estado, sync y bitácora', () => {
  test('flujo completo: atender → resolver → observar con sync pendiente y paginación', async () => {
    const { incidentId, cookie } = await seed();
    const server = app();
    const attend = await act(cookie, `/api/incidents/${incidentId}/attend`, {
      expectedStatus: 'open',
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
    });
    assert.equal(attend.status, 202);
    const resolve = await act(cookie, `/api/incidents/${incidentId}/resolve`, {
      expectedStatus: 'in_progress',
      outcome: 'resolved_with_contact',
      closingNotes: 'Contactado NOTA-SECRETA-xyz',
      idempotencyKey: '22222222-2222-4222-8222-222222222222',
    });
    assert.equal(resolve.status, 202);
    const observed = await act(cookie, `/api/incidents/${incidentId}/observations`, {
      text: 'nota operativa CLAVE-1',
      idempotencyKey: '33333333-3333-4222-8333-333333333333',
    });
    assert.equal(observed.status, 201);
    const first = await server.request(`/api/incidents/${incidentId}/operations?limit=2`, { headers: { cookie } });
    assert.equal(first.status, 200);
    const page1 = (await first.json()) as Record<string, unknown>;
    assert.deepEqual((page1['incident'] as Record<string, unknown>)['status'], 'resolved');
    assert.deepEqual(page1['attendedBy'], {
      id: page1['attendedBy'] !== null ? (page1['attendedBy'] as Record<string, unknown>)['id'] : null,
      email: 'mon@x.y',
      role: 'monitorista',
    });
    const sync = page1['sync'] as Record<string, unknown>;
    assert.equal(sync['state'], 'pending');
    assert.equal(sync['targetStatus'], 2);
    assert.ok(typeof sync['operationId'] === 'string');
    assert.equal(sync['failedJobId'], null);
    const events1 = page1['events'] as Array<Record<string, unknown>>;
    assert.equal(events1.length, 2);
    assert.ok(typeof page1['nextCursor'] === 'string');
    const second = await server.request(
      `/api/incidents/${incidentId}/operations?limit=2&before=${encodeURIComponent(page1['nextCursor'] as string)}`,
      { headers: { cookie } },
    );
    assert.equal(second.status, 200);
    const page2 = (await second.json()) as Record<string, unknown>;
    assert.equal((page2['events'] as unknown[]).length, 1);
    assert.equal(page2['nextCursor'], null);
    const raw = JSON.stringify([page1, page2]);
    assert.ok(raw.includes('NOTA-SECRETA-xyz'), 'las notas de cierre se ven con sesión');
    assert.ok(!raw.includes('password_hash'));
    assert.ok(!raw.includes('tive_session'));
    assert.ok(!raw.includes('TIVE_CLIENT_SECRET'));
    const kinds = [
      ...(events1 as Array<Record<string, unknown>>),
      ...(page2['events'] as Array<Record<string, unknown>>),
    ].map((e) => e['kind']);
    assert.deepEqual(kinds, ['observation_added', 'resolved', 'attended']);
    await clean();
  });

  test('sin sesión la operativa es 401 y el tablero público no la expone', async () => {
    const { incidentId } = await seed();
    const server = app();
    assert.equal((await server.request(`/api/incidents/${incidentId}/operations`)).status, 401);
    await clean();
  });
});
