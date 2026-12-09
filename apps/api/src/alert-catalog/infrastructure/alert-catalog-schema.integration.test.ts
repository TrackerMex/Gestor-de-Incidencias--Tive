import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Pool } from 'pg';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('alert-catalog-schema');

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

/** R1: la migración propia de #12 crea `alert_catalog` con sus constraints. */
describe('R1: tabla alert_catalog con columnas y constraints', () => {
  test('columnas, UNIQUE en alert_type, CHECKs y FK existen', async () => {
    const { rows } = await pool.query(
      `SELECT column_name, data_type, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'alert_catalog'
       ORDER BY column_name`,
    );
    const byName = new Map((rows as Array<Record<string, string>>).map((r) => [r['column_name'], r]));
    for (const column of [
      'id',
      'alert_type',
      'alert_type_id',
      'label',
      'severity',
      'protocol_steps',
      'response_target_minutes',
      'is_default_pending',
      'updated_by_user_id',
      'created_at',
      'updated_at',
    ]) {
      assert.ok(byName.has(column), `falta la columna ${column}`);
    }
    assert.equal(byName.get('alert_type')?.['is_nullable'], 'NO');
    assert.equal(byName.get('label')?.['is_nullable'], 'NO');
    const { rows: uniques } = await pool.query(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
       WHERE conrelid = 'alert_catalog'::regclass AND contype = 'u'`,
    );
    assert.ok(
      (uniques as Array<{ def: string }>).some((u) => u.def.includes('alert_type')),
      'falta UNIQUE en alert_type',
    );
    const { rows: checks } = await pool.query(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
       WHERE conrelid = 'alert_catalog'::regclass AND contype = 'c'`,
    );
    const defs = (checks as Array<{ def: string }>).map((c) => c.def);
    assert.ok(
      defs.some((d) => d.includes('critica') && d.includes('relevante') && d.includes('ordinaria')),
      'falta CHECK de severity',
    );
    assert.ok(
      defs.some((d) => d.includes('response_target_minutes') && d.includes('0')),
      'falta CHECK de response_target_minutes > 0',
    );
    const { rows: fks } = await pool.query(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
       WHERE conrelid = 'alert_catalog'::regclass AND contype = 'f'`,
    );
    assert.ok(
      (fks as Array<{ def: string }>).some((f) => f.def.includes('users') && f.def.includes('RESTRICT')),
      'falta FK updated_by_user_id → users(id) ON DELETE RESTRICT',
    );
  });

  test('la migración está versionada en el journal de drizzle', () => {
    const drizzleDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'drizzle');
    const journalPath = path.join(drizzleDir, 'meta', '_journal.json');
    assert.ok(existsSync(journalPath), 'existe el journal de migraciones');
    const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: Array<{ tag: string }> };
    const tags = journal.entries.map((e) => e.tag);
    assert.ok(
      tags.some((t) => t.includes('alert-catalog')),
      `journal sin migración alert-catalog: ${tags.join(',')}`,
    );
  });
});
