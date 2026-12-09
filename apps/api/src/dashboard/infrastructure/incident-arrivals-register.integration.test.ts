import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool, Client } from 'pg';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('incident-arrivals');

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

const arrivalsOf = async (incidentId: string): Promise<Array<Record<string, unknown>>> => {
  const { rows } = await pool.query(`SELECT seq, incident_id FROM incident_audio_arrivals WHERE incident_id = $1`, [
    incidentId,
  ]);
  return rows as Array<Record<string, unknown>>;
};

/** R2: el trigger registra exactamente un alta por incidencia creada, en su misma transacción. */
describe('R2: el registro de altas nace con la incidencia y muere con el rollback', () => {
  test('insertar crea un alta; actualizar estado o cierre no crea otra', async () => {
    const created = await pool.query(
      `INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', 'dev-r2', now()) RETURNING id`,
    );
    const id = (created.rows[0] as Record<string, unknown>)['id'] as string;
    assert.equal((await arrivalsOf(id)).length, 1);
    await pool.query(`UPDATE incidents SET status = 'in_progress' WHERE id = $1`, [id]);
    await pool.query(`UPDATE incidents SET closed_at = now() WHERE id = $1`, [id]);
    assert.equal((await arrivalsOf(id)).length, 1);
    await pool.query(`DELETE FROM incident_audio_arrivals WHERE incident_id = $1`, [id]);
    await pool.query(`DELETE FROM incidents WHERE id = $1`, [id]);
  });

  test('una transacción revertida no deja alta', async () => {
    const client = new Client({ connectionString: dbUrl });
    await client.connect();
    try {
      await client.query('BEGIN');
      const created = await client.query(
        `INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', 'dev-rb', now()) RETURNING id`,
      );
      const id = (created.rows[0] as Record<string, unknown>)['id'] as string;
      const inside = await client.query(`SELECT COUNT(*) AS n FROM incident_audio_arrivals WHERE incident_id = $1`, [
        id,
      ]);
      assert.equal((inside.rows[0] as Record<string, unknown>)['n'], '1');
      await client.query('ROLLBACK');
      assert.equal((await arrivalsOf(id)).length, 0);
    } finally {
      await client.end();
    }
  });

  test('dos transacciones concurrentes obtienen seq consecutivas en orden de commit', async () => {
    const clientA = new Client({ connectionString: dbUrl });
    const clientB = new Client({ connectionString: dbUrl });
    await clientA.connect();
    await clientB.connect();
    try {
      await clientA.query('BEGIN');
      await clientA.query(`INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', 'dev-ca', now())`);
      // B intenta insertar mientras A no confirma: espera por el contador.
      const insertB = clientB.query(
        `INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', 'dev-cb', now()) RETURNING id`,
      );
      const waited = await Promise.race([
        insertB.then(() => 'committed-early'),
        new Promise((resolve) => setTimeout(() => resolve('waiting'), 300)),
      ]);
      assert.equal(waited, 'waiting');
      await clientA.query('COMMIT');
      const createdB = (await insertB).rows[0] as Record<string, unknown>;
      const seqs = (
        await pool.query(
          `SELECT a.seq, i.device_id FROM incident_audio_arrivals a JOIN incidents i ON i.id = a.incident_id ORDER BY a.seq DESC LIMIT 2`,
        )
      ).rows.map((r) => r as Record<string, unknown>);
      assert.deepEqual(seqs.map((r) => r['device_id']).sort(), ['dev-ca', 'dev-cb']);
      assert.equal(Number(seqs[0]?.['seq']) - Number(seqs[1]?.['seq']), 1);
      void createdB;
    } finally {
      await clientA.end().catch(() => {});
      await clientB.end().catch(() => {});
    }
  });

  test('ráfaga de altas: cada inserción confirma rápido', async () => {
    const latencies: number[] = [];
    for (let i = 0; i < 30; i += 1) {
      const start = performance.now();
      await pool.query(`INSERT INTO incidents (status, device_id, opened_at) VALUES ('open', $1, now())`, [
        `dev-burst-${i}`,
      ]);
      latencies.push(performance.now() - start);
    }
    const max = Math.max(...latencies);
    assert.ok(max < 1000, `inserción más lenta: ${max.toFixed(1)} ms`);
    const count = await pool.query(`SELECT COUNT(*) AS n FROM incident_audio_arrivals`);
    assert.equal((count.rows[0] as Record<string, unknown>)['n'], '32');
  });
});
