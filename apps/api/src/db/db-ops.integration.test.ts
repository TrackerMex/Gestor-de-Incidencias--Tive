import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from './test-helpers.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('ops');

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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('R8: incidents, eventos en cascada y nulabilidades fijadas', () => {
  test('DATABASE_URL está definida para los tests de integración', () => {
    assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  });

  test('incidencia mínima: id uuid, status open y opened_at generado', async () => {
    const { rows } = await pool.query(
      `INSERT INTO incidents (device_id, alert_id) VALUES ('T-020', $1) RETURNING *`,
      [randomUUID()],
    );
    assert.equal(rows.length, 1);
    const row = rows[0] as Record<string, unknown>;
    assert.match(String(row['id']), UUID_RE);
    assert.equal(row['status'], 'open');
    assert.ok(row['opened_at'] instanceof Date);
    assert.equal(row['closed_at'], null);
    assert.equal(row['shipment_id'], null);
  });

  test('doble apertura sobre la misma alerta: una incidencia y 0 afectadas', async () => {
    const alert = randomUUID();
    const first = await pool.query(
      `INSERT INTO incidents (device_id, alert_id) VALUES ('T-021', $1)
       ON CONFLICT (alert_id) WHERE alert_id IS NOT NULL DO NOTHING`,
      [alert],
    );
    const second = await pool.query(
      `INSERT INTO incidents (device_id, alert_id) VALUES ('T-021', $1)
       ON CONFLICT (alert_id) WHERE alert_id IS NOT NULL DO NOTHING`,
      [alert],
    );
    assert.equal(first.rowCount, 1);
    assert.equal(second.rowCount, 0);
    const { rows } = await pool.query(`SELECT id FROM incidents WHERE alert_id = $1`, [alert]);
    assert.equal(rows.length, 1);
  });

  test('incidencias sin alerta (NULL) no compiten entre sí', async () => {
    await pool.query(`INSERT INTO incidents (device_id) VALUES ('T-022')`);
    await pool.query(`INSERT INTO incidents (device_id) VALUES ('T-022')`);
    const { rows } = await pool.query(
      `SELECT id FROM incidents WHERE device_id = 'T-022' AND alert_id IS NULL`,
    );
    assert.equal(rows.length, 2);
  });

  test('borrar una incidencia borra sus eventos', async () => {
    const { rows } = await pool.query(
      `INSERT INTO incidents (device_id) VALUES ('T-023') RETURNING id`,
    );
    const incidentId = (rows[0] as Record<string, unknown>)['id'];
    await pool.query(
      `INSERT INTO incident_events (incident_id, kind) VALUES ($1, 'opened'), ($1, 'updated')`,
      [incidentId],
    );
    await pool.query(`DELETE FROM incidents WHERE id = $1`, [incidentId]);
    const { rows: left } = await pool.query(
      `SELECT id FROM incident_events WHERE incident_id = $1`,
      [incidentId],
    );
    assert.equal(left.length, 0);
  });

  test('borrar un usuario referenciado por un evento se rechaza', async () => {
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash) VALUES ('auditor@example.com', 'x') RETURNING id`,
    );
    const userId = (rows[0] as Record<string, unknown>)['id'];
    const { rows: inc } = await pool.query(
      `INSERT INTO incidents (device_id) VALUES ('T-024') RETURNING id`,
    );
    await pool.query(
      `INSERT INTO incident_events (incident_id, kind, actor_user_id)
       VALUES ($1, 'resolved', $2)`,
      [(inc[0] as Record<string, unknown>)['id'], userId],
    );
    await assert.rejects(pool.query(`DELETE FROM users WHERE id = $1`, [userId]));
  });

  test('device_id obligatorio y status válido', async () => {
    await assert.rejects(pool.query(`INSERT INTO incidents (alert_id) VALUES ($1)`, [randomUUID()]));
    await assert.rejects(
      pool.query(`INSERT INTO incidents (device_id, status) VALUES ('T-025', 'bogus')`),
    );
    await assert.rejects(
      pool.query(`INSERT INTO incident_events (incident_id, kind) VALUES ('00000000-0000-0000-0000-000000000000', $1)`, ['opened']),
    );
  });
});

describe('R9: users con id uuid, roles y email único por lower()', () => {
  test('usuario mínimo: id uuid, rol monitorista y created_at generado', async () => {
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash) VALUES ('op@example.com', 'hash') RETURNING *`,
    );
    assert.equal(rows.length, 1);
    const row = rows[0] as Record<string, unknown>;
    assert.match(String(row['id']), UUID_RE);
    assert.equal(row['role'], 'monitorista');
    assert.ok(row['created_at'] instanceof Date);
    assert.equal(row['last_login_at'], null);
  });

  test('rol admin válido y rol desconocido rechazado', async () => {
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash, role)
       VALUES ('admin@example.com', 'hash', 'admin') RETURNING role`,
      [],
    );
    assert.equal((rows[0] as Record<string, unknown>)['role'], 'admin');
    await assert.rejects(
      pool.query(`INSERT INTO users (email, password_hash, role) VALUES ('x@example.com', 'h', 'root')`),
    );
  });

  test('email duplicado con distinta capitalización se rechaza', async () => {
    await pool.query(`INSERT INTO users (email, password_hash) VALUES ('Case@Example.com', 'h')`);
    await assert.rejects(
      pool.query(`INSERT INTO users (email, password_hash) VALUES ('case@example.com', 'h')`),
    );
    await assert.rejects(
      pool.query(`INSERT INTO users (email, password_hash) VALUES ('CASE@EXAMPLE.COM', 'h')`),
    );
  });

  test('email y password_hash son obligatorios', async () => {
    await assert.rejects(pool.query(`INSERT INTO users (password_hash) VALUES ('h')`));
    await assert.rejects(pool.query(`INSERT INTO users (email) VALUES ('nohash@example.com')`));
  });
});

describe('R10: sync_checkpoints clave-valor con cursor', () => {
  test('insertar, avanzar el cursor y leer', async () => {
    await pool.query(
      `INSERT INTO sync_checkpoints (key, cursor_at) VALUES ('tracker:S-1', '2026-11-01T00:00:00Z')`,
    );
    const updated = await pool.query(
      `UPDATE sync_checkpoints SET cursor_at = '2026-12-01T00:00:00Z', note = 'ronda 7'
       WHERE key = 'tracker:S-1' RETURNING *`,
    );
    assert.equal(updated.rows.length, 1);
    const row = updated.rows[0] as Record<string, unknown>;
    assert.equal(
      (row['cursor_at'] as Date).toISOString(),
      '2026-12-01T00:00:00.000Z',
    );
    assert.equal(row['note'], 'ronda 7');
    assert.ok(row['updated_at'] instanceof Date);
  });

  test('clave duplicada y cursor nulo se rechazan', async () => {
    await pool.query(`INSERT INTO sync_checkpoints (key, cursor_at) VALUES ('dup', now())`);
    await assert.rejects(
      pool.query(`INSERT INTO sync_checkpoints (key, cursor_at) VALUES ('dup', now())`),
    );
    await assert.rejects(pool.query(`INSERT INTO sync_checkpoints (key) VALUES ('nocursor')`));
  });
});
