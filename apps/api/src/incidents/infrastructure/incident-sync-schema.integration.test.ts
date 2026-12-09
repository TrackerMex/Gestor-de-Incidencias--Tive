import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Pool } from 'pg';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('incident-sync-schema');

let pool: Pool;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
});

after(async () => {
  await pool.end();
  await dropScratchDb(dbUrl);
});

/** R15: la migración de #10 crea recibos y outbox sin tocar lo existente. */
describe('R15: tablas incident_action_receipts e incident_tive_outbox versionadas', () => {
  test('columnas, constraints e índices existen', async () => {
    for (const table of ['incident_action_receipts', 'incident_tive_outbox']) {
      const { rows } = await pool.query(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
        [table],
      );
      assert.ok(rows.length > 0, `falta la tabla ${table}`);
    }
    const { rows: uniques } = await pool.query(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
       WHERE conrelid = 'incident_action_receipts'::regclass AND contype = 'u'`,
    );
    assert.ok(
      (uniques as Array<{ def: string }>).some(
        (u) => u.def.includes('incident_id') && u.def.includes('actor_user_id') && u.def.includes('idempotency_key'),
      ),
      'falta UNIQUE(incident_id, actor_user_id, idempotency_key)',
    );
    const { rows: checks } = await pool.query(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
       WHERE conrelid = 'incident_tive_outbox'::regclass AND contype = 'c'`,
    );
    const defs = (checks as Array<{ def: string }>).map((c) => c.def);
    assert.ok(
      defs.some((d) => d.includes('target_status') && d.includes('1') && d.includes('2')),
      'falta CHECK de target 1|2',
    );
    assert.ok(
      defs.some(
        (d) => d.includes('pending') && d.includes('synced') && d.includes('failed') && d.includes('superseded'),
      ),
      'falta CHECK de estados del outbox',
    );
    const { rows: fks } = await pool.query(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
       WHERE conrelid = 'incident_tive_outbox'::regclass AND contype = 'f'`,
    );
    assert.ok(
      (fks as Array<{ def: string }>).some((f) => f.def.includes('incident_action_receipts')),
      'falta FK al recibo',
    );
  });

  test('la migración está versionada en el journal', () => {
    const drizzleDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'drizzle');
    const journal = JSON.parse(readFileSync(path.join(drizzleDir, 'meta', '_journal.json'), 'utf8')) as {
      entries: Array<{ tag: string }>;
    };
    assert.ok(
      journal.entries.some((e) => e.tag.includes('incident-sync')),
      'journal sin migración incident-sync',
    );
  });

  test('segunda ejecución no duplica ni pierde datos de #2 y #9', async () => {
    const { rows: users } = await pool.query(
      `INSERT INTO users (email, password_hash, role) VALUES ('op@example.com', 'hash', 'monitorista') RETURNING id`,
    );
    const userId = (users[0] as Record<string, string>)['id'];
    const { rows: incidents } = await pool.query(
      `INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', 'dev-r15', now()) RETURNING id`,
    );
    const incidentId = (incidents[0] as Record<string, string>)['id'];
    await pool.query(`INSERT INTO incident_events (incident_id, kind, actor_user_id) VALUES ($1, 'opened', $2)`, [
      incidentId,
      userId,
    ]);
    await pool.query(`INSERT INTO audit_log (actor_user_id, action) VALUES ($1, 'users:create')`, [userId]);
    assert.equal(runDbMigrate(dbUrl), 0);
    const count = async (table: string): Promise<number> => {
      const { rows } = await pool.query(`SELECT COUNT(*) AS n FROM ${table}`);
      return Number((rows[0] as Record<string, number>)['n']);
    };
    assert.equal(await count('incidents'), 1);
    assert.equal(await count('incident_events'), 1);
    assert.equal(await count('audit_log'), 1);
    const { rows: tables } = await pool.query(
      `SELECT COUNT(*) AS n FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('incident_action_receipts', 'incident_tive_outbox')`,
    );
    assert.equal(Number((tables[0] as Record<string, number>)['n']), 2);
    await pool.query(`DELETE FROM audit_log`);
    await pool.query(`DELETE FROM incident_events`);
    await pool.query(`DELETE FROM incidents`);
    await pool.query(`DELETE FROM users`);
  });
});
