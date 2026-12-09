import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleUserRepository } from './drizzle-user-repository.ts';
import { DrizzleAuditLogger } from './drizzle-audit-logger.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('auth-persist');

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
  await pool.query(`DELETE FROM audit_log`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM users`);
};

describe('R10: audit_log existe con su migración versionada', () => {
  test('el esquema declara audit_log y el journal la incluye', async () => {
    const drizzleDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'drizzle');
    const journalPath = path.join(drizzleDir, 'meta', '_journal.json');
    assert.ok(existsSync(journalPath), 'existe el journal de migraciones');
    const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: Array<{ tag: string }> };
    const tags = journal.entries.map((e) => e.tag);
    assert.ok(
      tags.some((t) => t.includes('audit')),
      `journal incluye la migración audit_log: ${tags.join(',')}`,
    );
    const { rows } = await pool.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'audit_log' ORDER BY column_name`,
    );
    assert.deepEqual(
      rows.map((r) => (r as Record<string, unknown>)['column_name']),
      ['action', 'actor_user_id', 'detail', 'id', 'occurred_at', 'target_id'],
    );
  });
});

describe('R7: DrizzleUserRepository persiste y busca usuarios', () => {
  test('crear, buscar por id y email insensible a mayúsculas, listar y cambiar rol', async () => {
    const repo = new DrizzleUserRepository(db);
    const created = await repo.create({ email: 'Op@Example.com', passwordHash: 'hash-1', role: 'monitorista' });
    assert.equal(created.email, 'Op@Example.com');
    assert.equal(created.passwordHash, 'hash-1');
    const byEmail = await repo.findByEmail('op@example.com');
    assert.equal(byEmail?.id, created.id);
    const byId = await repo.findById(created.id);
    assert.equal(byId?.email, 'Op@Example.com');
    const listed = await repo.list();
    assert.ok(listed.some((u) => u.id === created.id));
    const updated = await repo.updateRole(created.id, 'admin');
    assert.equal(updated?.role, 'admin');
    await repo.touchLastLogin(created.id, new Date('2026-12-07T10:00:00.000Z'));
    const { rows } = await pool.query(`SELECT last_login_at FROM users WHERE id = $1`, [created.id]);
    assert.equal((rows[0] as Record<string, unknown>)['last_login_at'] instanceof Date, true);
    await clean();
  });

  test('duplicado por email (case-insensitive) lanza DuplicateEmailError sin filtrar el hash', async () => {
    const repo = new DrizzleUserRepository(db);
    await repo.create({ email: 'dup@example.com', passwordHash: 'hash-1', role: 'monitorista' });
    await assert.rejects(
      repo.create({ email: 'DUP@example.com', passwordHash: 'hash-2', role: 'admin' }),
      (error: unknown) => {
        assert.match(String((error as Error).name), /DuplicateEmailError/);
        assert.equal(String((error as Error).message).includes('hash-2'), false);
        return true;
      },
    );
    await clean();
  });

  test('updateRole de inexistente devuelve null', async () => {
    const repo = new DrizzleUserRepository(db);
    assert.equal(await repo.updateRole('00000000-0000-0000-0000-000000000000', 'admin'), null);
    await clean();
  });
});

describe('R6: DrizzleAuditLogger persiste actor, acción y objetivo', () => {
  test('log incluye actorUserId, action, targetId y detail sin secretos', async () => {
    const repo = new DrizzleUserRepository(db);
    const logger = new DrizzleAuditLogger(db);
    const actor = await repo.create({ email: 'actor@example.com', passwordHash: 'hash-SECRETO-xyz', role: 'admin' });
    const target = await repo.create({
      email: 'objetivo@example.com',
      passwordHash: 'hash-SECRETO-xyz',
      role: 'monitorista',
    });
    await logger.log({
      actorUserId: actor.id,
      action: 'users:create',
      targetId: target.id,
      detail: { email: target.email },
    });
    const { rows } = await pool.query(`SELECT actor_user_id, action, target_id, detail, occurred_at FROM audit_log`);
    assert.equal(rows.length, 1);
    const row = rows[0] as Record<string, unknown>;
    assert.equal(row['actor_user_id'], actor.id);
    assert.equal(row['action'], 'users:create');
    assert.equal(row['target_id'], target.id);
    assert.deepEqual(row['detail'], { email: 'objetivo@example.com' });
    assert.ok(row['occurred_at'] instanceof Date);
    assert.equal(JSON.stringify(row).includes('SECRETO'), false);
    await clean();
  });

  test('actor inexistente viola la FK y no inserta nada', async () => {
    const logger = new DrizzleAuditLogger(db);
    await assert.rejects(
      logger.log({ actorUserId: '00000000-0000-0000-0000-000000000000', action: 'users:create' }),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.equal((error as Error).name, 'Error');
        return true;
      },
    );
    const { rows } = await pool.query(`SELECT COUNT(*) AS n FROM audit_log`);
    assert.equal(Number((rows[0] as Record<string, number>)['n']), 0);
    await clean();
  });
});
