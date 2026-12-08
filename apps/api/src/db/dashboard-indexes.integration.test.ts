import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from './test-helpers.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('dashboard-indexes');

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

/** R7: índices btree compartidos de #14 sobre `incidents`. */
describe('R7: la migración crea los índices compartidos sin duplicar', () => {
  test('pg_indexes contiene los tres índices btree de #14', async () => {
    const { rows } = await pool.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'incidents' AND indexname IN
       ('incidents_opened_at_idx', 'incidents_status_opened_at_idx', 'incidents_device_opened_at_idx')
       ORDER BY indexname`,
    );
    assert.deepEqual(rows.map((r) => (r as Record<string, unknown>)['indexname']), [
      'incidents_device_opened_at_idx',
      'incidents_opened_at_idx',
      'incidents_status_opened_at_idx',
    ]);
  });

  test('una segunda migración no falla ni duplica índices', async () => {
    assert.equal(runDbMigrate(dbUrl), 0);
    const { rows } = await pool.query(
      `SELECT COUNT(*) AS n FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'incidents' AND indexname LIKE 'incidents\\_%opened_at_idx'`,
    );
    assert.equal((rows[0] as Record<string, unknown>)['n'], '3');
  });
});
