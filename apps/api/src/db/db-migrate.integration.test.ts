import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  schemaSnapshot,
  scratchDatabaseUrl,
} from './test-helpers.ts';

// Nunca se salta: sin DATABASE_URL o sin base alcanzable el test falla (R13 de #1).
const databaseUrl = process.env.DATABASE_URL ?? '';

const EXPECTED_TABLES = [
  'tive_events_raw',
  'readings',
  'alerts',
  'incidents',
  'incident_events',
  'users',
  'sync_checkpoints',
];

describe('R1: db:migrate crea las 7 tablas desde una base vacía', () => {
  test('DATABASE_URL está definida para los tests de integración', () => {
    assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  });

  test('migrar una base scratch vacía crea las 7 tablas y sale 0', async () => {
    const dbUrl = scratchDatabaseUrl('r1');
    await createScratchDb(dbUrl);
    try {
      assert.equal(runDbMigrate(dbUrl), 0);
      const pool = new Pool({ connectionString: dbUrl });
      try {
        const { rows } = await pool.query<{ tablename: string }>(
          `SELECT tablename FROM pg_tables
           WHERE schemaname = 'public' AND tablename = ANY($1)
           ORDER BY tablename`,
          [EXPECTED_TABLES],
        );
        assert.deepEqual(
          rows.map((row) => row.tablename),
          [...EXPECTED_TABLES].sort(),
        );
      } finally {
        await pool.end();
      }
    } finally {
      await dropScratchDb(dbUrl);
    }
  });
});

describe('R3: reejecutar db:migrate no cambia el esquema y sale 0', () => {
  test('segunda ejecución: exit 0 y mismo esquema', async () => {
    const dbUrl = scratchDatabaseUrl('r3');
    await createScratchDb(dbUrl);
    try {
      assert.equal(runDbMigrate(dbUrl), 0);
      const before = await schemaSnapshot(dbUrl);
      assert.equal(runDbMigrate(dbUrl), 0);
      assert.equal(await schemaSnapshot(dbUrl), before);
    } finally {
      await dropScratchDb(dbUrl);
    }
  });
});
