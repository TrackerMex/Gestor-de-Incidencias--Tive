import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleAlertCatalogRepository } from './drizzle-alert-catalog-repository.ts';
import { DrizzleAuditLogger } from '@/auth/infrastructure/drizzle-audit-logger.ts';
import { DrizzleUserRepository } from '@/auth/infrastructure/drizzle-user-repository.ts';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import { ScryptPasswordHasher } from '@/auth/infrastructure/scrypt-password-hasher.ts';
import { createAlertCatalogRoutes } from './alert-catalog.routes.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('alert-catalog-audit');
const SECRET = 'audit-test-secret-que-supera-32-chars!!';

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

const seedAdmin = async (): Promise<{ cookie: string }> => {
  await pool.query(`DELETE FROM audit_log`);
  await pool.query(`DELETE FROM alert_catalog`);
  await pool.query(`DELETE FROM alert_catalog`);
  await pool.query(`DELETE FROM users`);
  const hash = await new ScryptPasswordHasher().hash('admin-12345678');
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, role) VALUES ('admin@example.com', $1, 'admin') RETURNING id`,
    [hash],
  );
  const id = (rows[0] as Record<string, string>)['id'] as string;
  const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });
  return { cookie: `tive_session=${sessions.issue({ id, role: 'admin' }).token}` };
};

const app = (): ReturnType<typeof createAlertCatalogRoutes> =>
  createAlertCatalogRoutes({
    catalog: new DrizzleAlertCatalogRepository(db),
    audit: new DrizzleAuditLogger(db),
    sessions: new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 }),
    users: new DrizzleUserRepository(db),
  });

/** R7: crear/editar el catálogo persiste actor, acción, objetivo y resumen en audit_log. */
describe('R7: la escritura del catálogo queda en audit_log sin secretos', () => {
  test('POST y PUT registran create/update con el resumen del cambio', async () => {
    const { cookie } = await seedAdmin();
    const server = app();
    const created = await server.request('/', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        alertType: 'tipo-auditoria-xyz',
        label: 'Tipo Auditoría',
        severity: 'relevante',
        protocolSteps: ['a', 'b'],
        responseTargetMinutes: 10,
      }),
    });
    assert.equal(created.status, 201);
    const updated = await server.request('/tipo-auditoria-xyz', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ label: 'Humedad', severity: 'critica', protocolSteps: ['a'], responseTargetMinutes: 5 }),
    });
    assert.equal(updated.status, 200);
    const { rows } = await pool.query(`SELECT actor_user_id, action, target_id, detail FROM audit_log ORDER BY id`);
    assert.equal(rows.length, 2);
    const [first, second] = rows as Array<Record<string, unknown>>;
    assert.equal(first?.['action'], 'alert_catalog:create');
    assert.equal(first?.['target_id'], 'tipo-auditoria-xyz');
    assert.ok(typeof first?.['actor_user_id'] === 'string');
    assert.deepEqual(first?.['detail'], {
      severity: { previous: null, current: 'relevante' },
      responseTargetMinutes: { previous: null, current: 10 },
      protocolSteps: { previousCount: 0, currentCount: 2 },
    });
    assert.equal(second?.['action'], 'alert_catalog:update');
    assert.deepEqual(second?.['detail'], {
      severity: { previous: 'relevante', current: 'critica' },
      responseTargetMinutes: { previous: 10, current: 5 },
      protocolSteps: { previousCount: 2, currentCount: 1 },
    });
    assert.equal(JSON.stringify(rows).includes('password'), false);
    await pool.query(`DELETE FROM audit_log`);
    await pool.query(`DELETE FROM alert_catalog`);
    await pool.query(`DELETE FROM alert_catalog`);
    await pool.query(`DELETE FROM users`);
  });
});
