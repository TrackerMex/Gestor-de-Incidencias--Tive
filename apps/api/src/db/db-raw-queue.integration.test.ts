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
const dbUrl = scratchDatabaseUrl('raw');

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

describe('R4: tive_events_raw con receipt_id único y ciclo de cola', () => {
  test('DATABASE_URL está definida para los tests de integración', () => {
    assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  });

  test('fila mínima: defectos webhook/pending/attempts y received_at generado', async () => {
    const receipt = randomUUID();
    const { rows } = await pool.query(
      `INSERT INTO tive_events_raw (receipt_id, payload)
       VALUES ($1, '{"EntityName":"probe"}') RETURNING *`,
      [receipt],
    );
    assert.equal(rows.length, 1);
    const row = rows[0] as Record<string, unknown>;
    assert.equal(row['source'], 'webhook');
    assert.equal(row['status'], 'pending');
    assert.equal(row['attempts'], 0);
    assert.ok(row['received_at'] instanceof Date);
    assert.equal(row['last_error'], null);
    // bigserial llega como string por el driver pg (int8); basta con que sea un entero generado.
    assert.match(String(row['id']), /^\d+$/);
  });

  test('doble inserción del mismo receipt_id: una sola fila y 0 afectadas', async () => {
    const receipt = randomUUID();
    const first = await pool.query(
      `INSERT INTO tive_events_raw (receipt_id, payload)
       VALUES ($1, '{}') ON CONFLICT (receipt_id) DO NOTHING`,
      [receipt],
    );
    const second = await pool.query(
      `INSERT INTO tive_events_raw (receipt_id, payload)
       VALUES ($1, '{}') ON CONFLICT (receipt_id) DO NOTHING`,
      [receipt],
    );
    assert.equal(first.rowCount, 1);
    assert.equal(second.rowCount, 0);
    const { rows } = await pool.query(`SELECT id FROM tive_events_raw WHERE receipt_id = $1`, [
      receipt,
    ]);
    assert.equal(rows.length, 1);
  });

  test('ciclo pending → processing → done y reencolado error → pending', async () => {
    const receipt = randomUUID();
    await pool.query(`INSERT INTO tive_events_raw (receipt_id, payload) VALUES ($1, '{}')`, [
      receipt,
    ]);
    await pool.query(
      `UPDATE tive_events_raw SET status = 'processing' WHERE receipt_id = $1`,
      [receipt],
    );
    await pool.query(`UPDATE tive_events_raw SET status = 'done' WHERE receipt_id = $1`, [
      receipt,
    ]);
    await pool.query(
      `UPDATE tive_events_raw SET status = 'error', last_error = 'boom' WHERE receipt_id = $1`,
      [receipt],
    );
    const requeued = await pool.query(
      `UPDATE tive_events_raw SET status = 'pending', attempts = attempts + 1
       WHERE receipt_id = $1 RETURNING status, attempts`,
      [receipt],
    );
    assert.equal(requeued.rows.length, 1);
    assert.equal((requeued.rows[0] as Record<string, unknown>)['status'], 'pending');
  });

  test('rechaza status, source o nulos inválidos', async () => {
    await assert.rejects(
      pool.query(
        `INSERT INTO tive_events_raw (receipt_id, payload, status) VALUES ($1, '{}', 'bogus')`,
        [randomUUID()],
      ),
    );
    await assert.rejects(
      pool.query(
        `INSERT INTO tive_events_raw (receipt_id, payload, source) VALUES ($1, '{}', 'sms')`,
        [randomUUID()],
      ),
    );
    await assert.rejects(pool.query(`INSERT INTO tive_events_raw (payload) VALUES ('{}')`));
    await assert.rejects(
      pool.query(`INSERT INTO tive_events_raw (receipt_id) VALUES ($1)`, [randomUUID()]),
    );
  });

  test('received_at explícito se respeta (hora original de la reinyección)', async () => {
    const receipt = randomUUID();
    const { rows } = await pool.query(
      `INSERT INTO tive_events_raw (receipt_id, payload, received_at)
       VALUES ($1, '{}', '2026-01-02T03:04:05Z') RETURNING received_at`,
      [receipt],
    );
    assert.equal(rows.length, 1);
    assert.equal(
      ((rows[0] as Record<string, unknown>)['received_at'] as Date).toISOString(),
      '2026-01-02T03:04:05.000Z',
    );
  });
});

describe('R5: payload con campos desconocidos se guarda íntegro', () => {
  test('un JSON con claves desconocidas se recupera íntegro', async () => {
    const payload = {
      EntityName: 'Tracker X',
      DeviceId: 'T123',
      FutureField: { nested: [1, 2, { deep: true }] },
      WeirdNull: null,
      AirTransport: { FlightNumber: 'XX123' },
    };
    const receipt = randomUUID();
    await pool.query(`INSERT INTO tive_events_raw (receipt_id, payload) VALUES ($1, $2)`, [
      receipt,
      JSON.stringify(payload),
    ]);
    const { rows } = await pool.query(`SELECT payload FROM tive_events_raw WHERE receipt_id = $1`, [
      receipt,
    ]);
    assert.equal(rows.length, 1);
    assert.deepEqual((rows[0] as Record<string, unknown>)['payload'], payload);
  });
});
