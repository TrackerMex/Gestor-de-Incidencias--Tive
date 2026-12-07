import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { createDbClient } from '../../db/client.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from '../../db/test-helpers.ts';
import { DrizzleIncidentRecords } from './drizzle-incident-records.ts';
import { createIncidentLifecycle } from '../application/manage-incident.use-case.ts';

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

const alertId = (): string => randomUUID();

const rowsOf = async (table: string): Promise<Record<string, unknown>[]> => {
  const { rows } = await pool.query(`SELECT * FROM ${table}`);
  return rows as Record<string, unknown>[];
};

describe('R6: apertura crea la incidencia con opened_at y evento opened', () => {
  test('flujo normal: open crea, close marca; reproceso no duplica', async () => {
    const id = alertId();
    const lifecycle = createIncidentLifecycle(new DrizzleIncidentRecords(createDbClient(pool)));
    const open = { alertId: id, deviceId: 'D-1', shipmentId: 'S-1', occurredAt: new Date('2026-12-01T10:00:00.000Z'), source: 'webhook' };
    const close = { ...open, occurredAt: new Date('2026-12-01T12:00:00.000Z') };
    await lifecycle.openFromAlert(open);
    await lifecycle.openFromAlert(open);
    await lifecycle.closeFromAlert(close);
    await lifecycle.closeFromAlert(close);

    const incidents = await rowsOf('incidents');
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0]?.['status'], 'open');
    assert.equal((incidents[0]?.['opened_at'] as Date).toISOString(), '2026-12-01T10:00:00.000Z');
    assert.equal((incidents[0]?.['closed_at'] as Date).toISOString(), '2026-12-01T12:00:00.000Z');
    const events = await rowsOf('incident_events');
    assert.equal(events.length, 2);
    assert.deepEqual(
      events.map((e) => e['kind']).sort(),
      ['closed', 'opened'],
    );
    await pool.query(`DELETE FROM incident_events`);
    await pool.query(`DELETE FROM incidents`);
  });
});

describe('R7: cierre fuera de orden y sin resolver', () => {
  test('close antes que open deja la incidencia cerrada y consistente', async () => {
    const id = alertId();
    const lifecycle = createIncidentLifecycle(new DrizzleIncidentRecords(createDbClient(pool)));
    await lifecycle.closeFromAlert({ alertId: id, deviceId: 'D-2', shipmentId: null, occurredAt: new Date('2026-12-01T12:00:00.000Z'), source: 'webhook' });
    await lifecycle.openFromAlert({ alertId: id, deviceId: 'D-2', shipmentId: null, occurredAt: new Date('2026-12-01T10:00:00.000Z'), source: 'webhook' });

    const incidents = await rowsOf('incidents');
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0]?.['status'], 'open');
    assert.equal((incidents[0]?.['opened_at'] as Date).toISOString(), '2026-12-01T10:00:00.000Z');
    assert.equal((incidents[0]?.['closed_at'] as Date).toISOString(), '2026-12-01T12:00:00.000Z');
    const events = await rowsOf('incident_events');
    assert.equal(events.length, 2);
    await pool.query(`DELETE FROM incident_events`);
    await pool.query(`DELETE FROM incidents`);
  });

  test('apertura tardía no limpia un cierre ya aplicado', async () => {
    const id = alertId();
    const lifecycle = createIncidentLifecycle(new DrizzleIncidentRecords(createDbClient(pool)));
    await lifecycle.closeFromAlert({ alertId: id, deviceId: 'D-3', shipmentId: null, occurredAt: new Date('2026-12-01T12:00:00.000Z'), source: 'webhook' });
    await lifecycle.openFromAlert({ alertId: id, deviceId: 'D-3', shipmentId: null, occurredAt: new Date('2026-12-01T11:00:00.000Z'), source: 'webhook' });
    const { rows } = await pool.query(`SELECT closed_at, opened_at, status FROM incidents WHERE alert_id = $1`, [id]);
    assert.equal(rows.length, 1);
    assert.equal((rows[0] as Record<string, unknown> & { closed_at: Date })['closed_at'].toISOString(), '2026-12-01T12:00:00.000Z');
    assert.equal((rows[0] as Record<string, unknown> & { opened_at: Date })['opened_at'].toISOString(), '2026-12-01T11:00:00.000Z');
    assert.equal((rows[0] as Record<string, unknown>)['status'], 'open');
    await pool.query(`DELETE FROM incident_events`);
    await pool.query(`DELETE FROM incidents`);
  });
});
