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
const dbUrl = scratchDatabaseUrl('audit');

let pool: Pool;

before(async () => {
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
});

after(async () => {
  await pool.end();
  await dropScratchDb(dbUrl);
});

const EXPECTED_INDEXES = [
  'readings_device_id_idx',
  'readings_shipment_id_idx',
  'readings_entry_time_idx',
  'alerts_device_id_idx',
  'alerts_shipment_id_idx',
  'alerts_occurred_at_idx',
  'incidents_shipment_id_idx',
  'incidents_status_idx',
  'incidents_alert_id_unique',
  'incident_events_incident_occurred_idx',
  'tive_events_raw_status_received_idx',
  'users_email_lower_unique',
];

const EXPECTED_TIMESTAMPTZ = [
  ['tive_events_raw', 'received_at'],
  ['readings', 'entry_time'],
  ['alerts', 'occurred_at'],
  ['incidents', 'opened_at'],
  ['incidents', 'closed_at'],
  ['incident_events', 'occurred_at'],
  ['users', 'created_at'],
  ['users', 'last_login_at'],
  ['sync_checkpoints', 'cursor_at'],
  ['sync_checkpoints', 'updated_at'],
];

describe('R11: índices por device_id, shipment_id y fecha', () => {
  test('DATABASE_URL está definida para los tests de integración', () => {
    assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  });

  test('existen todos los índices previstos', async () => {
    const { rows } = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`,
    );
    const names = new Set(rows.map((row) => row.indexname));
    for (const expected of EXPECTED_INDEXES) {
      assert.ok(names.has(expected), `falta el índice ${expected}`);
    }
  });

  test('el índice parcial solo cubre alert_id no nulo', async () => {
    const { rows } = await pool.query<{ indexdef: string }>(
      `SELECT indexdef FROM pg_indexes WHERE indexname = 'incidents_alert_id_unique'`,
    );
    assert.equal(rows.length, 1);
    assert.match(rows[0]?.indexdef ?? '', /WHERE .*alert_id IS NOT NULL/);
  });

  test('sin GIN sobre tive_events_raw(payload)', async () => {
    const { rows } = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes
       WHERE schemaname = 'public' AND tablename = 'tive_events_raw' AND indexdef LIKE '%payload%'`,
    );
    assert.equal(rows.length, 0);
  });
});

describe('R12: todas las fechas en timestamptz', () => {
  test('las columnas de fecha previstas son timestamp with time zone', async () => {
    for (const [table, column] of EXPECTED_TIMESTAMPTZ) {
      const { rows } = await pool.query<{ data_type: string }>(
        `SELECT data_type FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
        [table, column],
      );
      assert.equal(rows.length, 1, `existe ${table}.${column}`);
      assert.equal(rows[0]?.data_type, 'timestamp with time zone');
    }
  });

  test('ninguna columna del modelo usa timestamp without time zone', async () => {
    const { rows } = await pool.query<{ table_name: string; column_name: string }>(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name IN ('tive_events_raw','readings','alerts','incidents','incident_events','users','sync_checkpoints')
         AND data_type = 'timestamp without time zone'`,
    );
    assert.deepEqual(rows, []);
  });
});
