import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { createDbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleIncidentRecords } from './drizzle-incident-records.ts';
import { createIncidentLifecycle } from '@/incidents/application/manage-incident.use-case.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('worker-incidents');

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

const counts = async (): Promise<Record<string, number>> => {
  const out: Record<string, number> = {};
  for (const table of ['incidents', 'incident_events']) {
    const { rows } = await pool.query<{ n: string }>(`SELECT COUNT(*) AS n FROM ${table}`);
    out[table] = Number(rows[0]?.n ?? 0);
  }
  return out;
};

const clean = async (): Promise<void> => {
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incidents`);
};

describe('R6: apertura crea la incidencia con opened_at y evento opened', () => {
  test('apertura, reapertura y cierre normal con una sola fila y eventos justos', async () => {
    const id = randomUUID();
    const lifecycle = createIncidentLifecycle(new DrizzleIncidentRecords(createDbClient(pool)));
    const open = {
      alertId: id,
      deviceId: 'D-1',
      shipmentId: 'S-1',
      occurredAt: new Date('2026-12-01T10:00:00.000Z'),
      source: 'webhook',
    };
    const close = { ...open, occurredAt: new Date('2026-12-01T12:00:00.000Z') };
    await lifecycle.openFromAlert(open);
    await lifecycle.openFromAlert(open);
    await lifecycle.closeFromAlert(close);
    await lifecycle.closeFromAlert(close);

    const { rows } = await pool.query(`SELECT status, opened_at, closed_at FROM incidents WHERE alert_id = $1`, [id]);
    assert.equal(rows.length, 1);
    assert.equal((rows[0] as Record<string, unknown>)['status'], 'open');
    assert.equal(((rows[0] as Record<string, unknown>)['opened_at'] as Date).toISOString(), '2026-12-01T10:00:00.000Z');
    assert.equal(((rows[0] as Record<string, unknown>)['closed_at'] as Date).toISOString(), '2026-12-01T12:00:00.000Z');
    const { rows: events } = await pool.query<{ kind: string }>(`SELECT kind FROM incident_events ORDER BY id`);
    assert.deepEqual(
      events.map((e) => e.kind),
      ['opened', 'closed'],
    );
    await clean();
  });
});

describe('R7: cierre fuera de orden y sin resolver', () => {
  test('close antes que open: incidencia cerrada y consistente', async () => {
    const id = randomUUID();
    const lifecycle = createIncidentLifecycle(new DrizzleIncidentRecords(createDbClient(pool)));
    await lifecycle.closeFromAlert({
      alertId: id,
      deviceId: 'D-2',
      shipmentId: null,
      occurredAt: new Date('2026-12-01T12:00:00.000Z'),
      source: 'webhook',
    });
    await lifecycle.openFromAlert({
      alertId: id,
      deviceId: 'D-2',
      shipmentId: null,
      occurredAt: new Date('2026-12-01T10:00:00.000Z'),
      source: 'webhook',
    });

    const { rows } = await pool.query(`SELECT status, opened_at, closed_at FROM incidents WHERE alert_id = $1`, [id]);
    assert.equal(rows.length, 1);
    assert.equal((rows[0] as Record<string, unknown>)['status'], 'open');
    assert.equal(((rows[0] as Record<string, unknown>)['opened_at'] as Date).toISOString(), '2026-12-01T10:00:00.000Z');
    assert.equal(((rows[0] as Record<string, unknown>)['closed_at'] as Date).toISOString(), '2026-12-01T12:00:00.000Z');
    const { rows: events } = await pool.query<{ kind: string }>(`SELECT kind FROM incident_events ORDER BY id`);
    assert.deepEqual(
      events.map((e) => e.kind),
      ['closed', 'opened'],
    );
    await clean();
  });

  test('apertura tardía no limpia un cierre ya aplicado', async () => {
    const id = randomUUID();
    const lifecycle = createIncidentLifecycle(new DrizzleIncidentRecords(createDbClient(pool)));
    await lifecycle.closeFromAlert({
      alertId: id,
      deviceId: 'D-3',
      shipmentId: null,
      occurredAt: new Date('2026-12-01T12:00:00.000Z'),
      source: 'webhook',
    });
    await lifecycle.openFromAlert({
      alertId: id,
      deviceId: 'D-3',
      shipmentId: null,
      occurredAt: new Date('2026-12-01T11:00:00.000Z'),
      source: 'webhook',
    });
    const { rows } = await pool.query(`SELECT opened_at, closed_at, status FROM incidents WHERE alert_id = $1`, [id]);
    assert.equal(((rows[0] as Record<string, unknown>)['closed_at'] as Date).toISOString(), '2026-12-01T12:00:00.000Z');
    assert.equal(((rows[0] as Record<string, unknown>)['opened_at'] as Date).toISOString(), '2026-12-01T11:00:00.000Z');
    assert.equal((rows[0] as Record<string, unknown>)['status'], 'open');
    const before = await counts();
    await lifecycle.openFromAlert({
      alertId: id,
      deviceId: 'D-3',
      shipmentId: null,
      occurredAt: new Date('2026-12-01T11:00:00.000Z'),
      source: 'webhook',
    });
    assert.deepEqual(await counts(), before);
    await clean();
  });
});
