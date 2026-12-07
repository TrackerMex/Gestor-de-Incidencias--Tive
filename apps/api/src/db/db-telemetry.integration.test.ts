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
const dbUrl = scratchDatabaseUrl('telemetry');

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

describe('R6: readings únicas por (device_id, entry_time)', () => {
  test('DATABASE_URL está definida para los tests de integración', () => {
    assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  });

  test('fila mínima: defectos webhook/raw y resto anulable', async () => {
    const { rows } = await pool.query(
      `INSERT INTO readings (device_id, entry_time)
       VALUES ('T-001', '2026-12-01T10:00:00Z') RETURNING *`,
    );
    assert.equal(rows.length, 1);
    const row = rows[0] as Record<string, unknown>;
    assert.equal(row['source'], 'webhook');
    assert.deepEqual(row['raw'], {});
    assert.equal(row['shipment_id'], null);
    assert.equal(row['temperature_celsius'], null);
    assert.equal(row['latitude'], null);
  });

  test('doble inserción de la misma clave: una fila y 0 afectadas', async () => {
    const first = await pool.query(
      `INSERT INTO readings (device_id, entry_time, temperature_celsius)
       VALUES ('T-002', '2026-12-01T11:00:00Z', 21.5)
       ON CONFLICT (device_id, entry_time) DO NOTHING`,
    );
    const second = await pool.query(
      `INSERT INTO readings (device_id, entry_time, temperature_celsius)
       VALUES ('T-002', '2026-12-01T11:00:00Z', 22.5)
       ON CONFLICT (device_id, entry_time) DO NOTHING`,
    );
    assert.equal(first.rowCount, 1);
    assert.equal(second.rowCount, 0);
    const { rows } = await pool.query(
      `SELECT temperature_celsius FROM readings
       WHERE device_id = 'T-002' AND entry_time = '2026-12-01T11:00:00Z'`,
    );
    assert.equal(rows.length, 1);
    // DO NOTHING conserva la primera escritura.
    assert.equal((rows[0] as Record<string, unknown>)['temperature_celsius'], '21.5');
  });

  test('mismo dispositivo con distinto instante: dos filas', async () => {
    await pool.query(
      `INSERT INTO readings (device_id, entry_time) VALUES ('T-003', '2026-12-01T12:00:00Z')
       ON CONFLICT (device_id, entry_time) DO NOTHING`,
    );
    await pool.query(
      `INSERT INTO readings (device_id, entry_time) VALUES ('T-003', '2026-12-01T12:05:00Z')
       ON CONFLICT (device_id, entry_time) DO NOTHING`,
    );
    const { rows } = await pool.query(`SELECT id FROM readings WHERE device_id = 'T-003'`);
    assert.equal(rows.length, 2);
  });

  test('device_id y entry_time son obligatorios', async () => {
    await assert.rejects(
      pool.query(`INSERT INTO readings (entry_time) VALUES ('2026-12-01T13:00:00Z')`),
    );
    await assert.rejects(pool.query(`INSERT INTO readings (device_id) VALUES ('T-004')`));
  });

  test('entry_time conserva el instante (timestamptz)', async () => {
    const { rows } = await pool.query(
      `INSERT INTO readings (device_id, entry_time)
       VALUES ('T-005', '2026-12-01T14:00:00+02:00') RETURNING entry_time`,
    );
    assert.equal(rows.length, 1);
    assert.equal(
      ((rows[0] as Record<string, unknown>)['entry_time'] as Date).toISOString(),
      '2026-12-01T12:00:00.000Z',
    );
  });
});

describe('R7: alerts únicas por (alert_id, is_closed)', () => {
  test('fila mínima: defectos webhook/raw y occurred_at anulable', async () => {
    const { rows } = await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id)
       VALUES ('a1111111-1111-1111-1111-111111111111', false, 'T-010') RETURNING *`,
    );
    assert.equal(rows.length, 1);
    const row = rows[0] as Record<string, unknown>;
    assert.equal(row['source'], 'webhook');
    assert.deepEqual(row['raw'], {});
    assert.equal(row['occurred_at'], null);
    assert.equal(row['shipment_id'], null);
  });

  test('misma fase dos veces: una fila y 0 afectadas', async () => {
    const alert = 'b2222222-2222-2222-2222-222222222222';
    const first = await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id)
       VALUES ($1, false, 'T-011') ON CONFLICT (alert_id, is_closed) DO NOTHING`,
      [alert],
    );
    const second = await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id)
       VALUES ($1, false, 'T-011') ON CONFLICT (alert_id, is_closed) DO NOTHING`,
      [alert],
    );
    assert.equal(first.rowCount, 1);
    assert.equal(second.rowCount, 0);
    const { rows } = await pool.query(`SELECT id FROM alerts WHERE alert_id = $1`, [alert]);
    assert.equal(rows.length, 1);
  });

  test('apertura y cierre del mismo alert_id: dos filas', async () => {
    const alert = 'c3333333-3333-3333-3333-333333333333';
    await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id)
       VALUES ($1, false, 'T-012') ON CONFLICT (alert_id, is_closed) DO NOTHING`,
      [alert],
    );
    await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id)
       VALUES ($1, true, 'T-012') ON CONFLICT (alert_id, is_closed) DO NOTHING`,
      [alert],
    );
    const { rows } = await pool.query(
      `SELECT is_closed FROM alerts WHERE alert_id = $1 ORDER BY is_closed`,
      [alert],
    );
    assert.equal(rows.length, 2);
  });
});
