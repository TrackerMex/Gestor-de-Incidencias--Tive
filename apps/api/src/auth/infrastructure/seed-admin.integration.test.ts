import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { Pool } from 'pg';
import { fileURLToPath } from 'node:url';
import { aliasHookArgs } from '@/test-support/alias-hook-args.ts';
import { createDbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleUserRepository } from './drizzle-user-repository.ts';
import { ScryptPasswordHasher } from './scrypt-password-hasher.ts';
import { seedAdmin } from './seed-admin.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('auth-seed-admin');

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

/** R12: `auth:seed-admin` crea o actualiza el admin de forma idempotente. */
describe('R12: seedAdmin crea o actualiza el admin sin filtrar secretos', () => {
  test('crea el admin cuando no existe y es idempotente al repetir', async () => {
    const db = createDbClient(pool);
    const passwords = new ScryptPasswordHasher();
    const first = await seedAdmin(db, passwords, {
      adminEmail: 'Admin@Example.com',
      adminPassword: 'primera-12345678',
    });
    assert.equal(first.email, 'Admin@Example.com');
    assert.equal(first.role, 'admin');
    assert.ok(!('passwordHash' in first));

    const repo = new DrizzleUserRepository(db);
    const stored = await repo.findByEmail('admin@example.com');
    assert.ok(stored !== null);
    assert.equal(stored.role, 'admin');
    assert.equal(await passwords.verify('primera-12345678', stored.passwordHash), true);

    const second = await seedAdmin(db, passwords, {
      adminEmail: 'admin@example.com',
      adminPassword: 'segunda-12345678',
    });
    assert.equal(second.id, first.id);
    const updated = await repo.findByEmail('admin@example.com');
    assert.ok(updated !== null);
    assert.equal(await passwords.verify('segunda-12345678', updated.passwordHash), true);
    assert.equal(await passwords.verify('primera-12345678', updated.passwordHash), false);
    const { rows } = await pool.query(`SELECT COUNT(*) AS n FROM users WHERE lower(email) = 'admin@example.com'`);
    assert.equal(Number((rows[0] as Record<string, number>)['n']), 1);
    await pool.query(`DELETE FROM audit_log`);
    await pool.query(`DELETE FROM incident_events`);
    await pool.query(`DELETE FROM incidents`);
    await pool.query(`DELETE FROM users`);
  });

  test('el CLI aborta con exit != 0 nombrando la variable sin su valor', async () => {
    const mainPath = fileURLToPath(new URL('./seed-admin.ts', import.meta.url));
    const run = (env: Record<string, string>): Promise<{ code: number | null; stderr: string }> =>
      new Promise((resolve) => {
        const child = spawn(process.execPath, [...aliasHookArgs, mainPath], {
          stdio: ['ignore', 'pipe', 'pipe'],
          env: { PATH: process.env.PATH ?? '', DATABASE_URL: dbUrl, ...env },
          timeout: 15_000,
        });
        let stderr = '';
        child.stderr?.on('data', (chunk: Buffer) => {
          stderr += chunk.toString();
        });
        child.on('exit', (code) => resolve({ code, stderr }));
      });
    const missing = await run({});
    assert.notEqual(missing.code, 0);
    assert.equal(missing.stderr.includes('ERR_MODULE_NOT_FOUND'), false, missing.stderr);
    assert.match(missing.stderr, /ADMIN_EMAIL/);
    const short = await run({ ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'corta' });
    assert.notEqual(short.code, 0);
    assert.equal(short.stderr.includes('ERR_MODULE_NOT_FOUND'), false, short.stderr);
    assert.match(short.stderr, /ADMIN_PASSWORD/);
    assert.equal(short.stderr.includes('corta'), false);
  });
});
