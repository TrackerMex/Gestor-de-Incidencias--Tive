import { describe, test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { Hono } from 'hono';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { createDashboardRoutes } from './dashboard.routes.ts';
import { DrizzleDashboardRepository } from './drizzle-dashboard-repository.ts';
import { DrizzleAlertCatalogRepository } from '@/alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '@/alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { createAlwaysUnavailableFeed } from './pg-change-feed.ts';
import { mexicoMidnightUtc } from '@/dashboard/domain/mexico-time.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('dashboard-kpis');

let pool: Pool;
let db: DbClient;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
  db = createDbClient(pool);
});

after(async () => {
  await pool.end();
  await dropScratchDb(dbUrl);
});

const app = (): Hono =>
  new Hono().route(
    '/api/dashboard',
    createDashboardRoutes({
      reader: new DrizzleDashboardRepository(db, {
        repository: new DrizzleAlertCatalogRepository(db),
        overrides: new RawCustomFieldSeverityReader(),
      }),
      feed: createAlwaysUnavailableFeed(),
    }),
  );

const get = (path: string): Promise<Response> => Promise.resolve(app().request(path));

/** R2: KPIs coherentes con filtros en SQL agregado. */
describe('R2: los KPIs agregan sin duplicar y respetan filtros y turno', () => {
  test('conteos, más antigua con meta y resueltas en turno', async () => {
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 30)`,
    );
    const openOld = '11111111-1111-4111-8111-111111111111';
    const openNew = '22222222-2222-4222-8222-222222222222';
    const res1 = '33333333-3333-4333-8333-333333333333';
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, shipment_id, alert_id, opened_at) VALUES
       ($1, 'open', 'dev-a', 'S1', 'AL-1', '2026-12-01T10:00:00.000Z'),
       ($2, 'in_progress', 'dev-b', null, 'AL-2', '2026-12-01T11:00:00.000Z'),
       ($3, 'resolved', 'dev-c', null, 'AL-3', '2026-12-02T10:00:00.000Z')`,
      [openOld, openNew, res1],
    );
    await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES
       ('AL-1', false, 'dev-a', '2026-12-01T10:00:00.000Z', 'TEMP_HIGH', '{"n":1}'),
       ('AL-2', false, 'dev-b', '2026-12-01T11:00:00.000Z', 'otro', '{"severity":"relevante"}'),
       ('AL-3', true, 'dev-c', '2026-12-02T10:00:00.000Z', 'TEMP_HIGH', '{"n":3}'),
       ('AL-4', false, 'dev-sim', '2026-12-01T12:00:00.000Z', 'TEMP_HIGH', '{"IsSimulation":true}')`,
    );
    await pool.query(
      `INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES
       ('44444444-4444-4444-8444-444444444444', 'resolved', 'dev-d', 'AL-4', '2026-12-01T12:00:00.000Z')`,
    );
    const now = new Date();
    const shiftStart = mexicoMidnightUtc(now);
    const inShift = new Date(shiftStart.getTime() + 60_000).toISOString();
    const beforeShift = new Date(shiftStart.getTime() - 60_000).toISOString();
    await pool.query(
      `INSERT INTO incident_events (incident_id, kind, occurred_at, detail) VALUES
       ($1, 'resolved', $2, '{"outcome":"resolved_with_contact"}'),
       ($3, 'resolved', $4, '{"outcome":"false_alarm"}')`,
      [res1, inShift, openOld, beforeShift],
    );
    const res = await get('/api/dashboard/kpis');
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body['openCount'], 2);
    assert.equal(body['criticalCount'], 2);
    assert.equal(body['criticalUnattendedCount'], 1);
    assert.equal(body['relevantCount'], 1);
    assert.equal(body['ordinaryCount'], 0);
    assert.equal(body['resolvedInShiftCount'], 1);
    const oldest = body['oldestUnattended'] as Record<string, unknown>;
    assert.equal(oldest['id'], openOld);
    assert.equal(oldest['targetMinutes'], 30);
    assert.equal(oldest['overTarget'], true);
    assert.ok(typeof oldest['elapsedMinutes'] === 'number' && (oldest['elapsedMinutes'] as number) > 30);
    await pool.query(`DELETE FROM incident_events`);
    await pool.query(`DELETE FROM incident_action_receipts`);
    await pool.query(`DELETE FROM incidents`);
    await pool.query(`DELETE FROM alerts`);
    await pool.query(`DELETE FROM alert_catalog`);
  });
});

/** Limpia las tablas que siembran los bloques de #21. */
const clearKpiSeed = async (): Promise<void> => {
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incident_action_receipts`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM alerts`);
  await pool.query(`DELETE FROM alert_catalog`);
};

/** Apertura relativa a ahora, para que `elapsedMinutes` y `overTarget` sean deterministas. */
const minutesAgo = (now: Date, minutes: number): string => new Date(now.getTime() - minutes * 60_000).toISOString();

/** Siembra una incidencia con su alerta (tipo y `raw`) en una sola llamada. */
const seedIncident = async (input: {
  id: string;
  status: 'open' | 'in_progress' | 'resolved';
  openedAt: string;
  alertType: string | null;
  raw?: string;
}): Promise<void> => {
  const alertId = `AL-${input.id.slice(0, 8)}`;
  await pool.query(
    `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES ($1, false, $2, $3, $4, $5)`,
    [alertId, `dev-${input.id.slice(0, 4)}`, input.openedAt, input.alertType, input.raw ?? '{"n":1}'],
  );
  await pool.query(`INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES ($1, $2, $3, $4, $5)`, [
    input.id,
    input.status,
    `dev-${input.id.slice(0, 4)}`,
    alertId,
    input.openedAt,
  ]);
};

const oldestOf = async (path: string): Promise<Record<string, unknown> | null> => {
  const res = await get(path);
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  return body['oldestUnattended'] as Record<string, unknown> | null;
};

/** R1 de #21: «Más antigua sin atender» es la `open` con el `opened_at` más antiguo del conjunto filtrado. */
describe('R1 (#21): oldestUnattended es la incidencia open más antigua del conjunto filtrado', () => {
  afterEach(clearKpiSeed);
  const OPEN_OLDEST = '0a000000-0000-4000-8000-000000000001';
  const OPEN_MIDDLE = '0b000000-0000-4000-8000-000000000002';
  const OPEN_NEWEST = '0c000000-0000-4000-8000-000000000003';
  const IN_PROGRESS_OLDER = '0d000000-0000-4000-8000-000000000004';
  const SIMULATION_OLDER = '0e000000-0000-4000-8000-000000000005';

  test('elige la open más antigua; ignora in_progress, resueltas y simulaciones más antiguas; id, apertura y antigüedad coinciden', async () => {
    const now = new Date();
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
       ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 600),
       ('SHOCK', 'Golpe', 'relevante', '[]', 600)`,
    );
    await seedIncident({
      id: IN_PROGRESS_OLDER,
      status: 'in_progress',
      openedAt: minutesAgo(now, 500),
      alertType: 'TEMP_HIGH',
    });
    await seedIncident({
      id: '0f000000-0000-4000-8000-000000000006',
      status: 'resolved',
      openedAt: minutesAgo(now, 480),
      alertType: 'TEMP_HIGH',
    });
    await seedIncident({
      id: SIMULATION_OLDER,
      status: 'open',
      openedAt: minutesAgo(now, 400),
      alertType: 'TEMP_HIGH',
      raw: '{"IsSimulation":true}',
    });
    await seedIncident({ id: OPEN_OLDEST, status: 'open', openedAt: minutesAgo(now, 240), alertType: 'TEMP_HIGH' });
    await seedIncident({ id: OPEN_MIDDLE, status: 'open', openedAt: minutesAgo(now, 120), alertType: 'SHOCK' });
    await seedIncident({ id: OPEN_NEWEST, status: 'open', openedAt: minutesAgo(now, 60), alertType: 'SHOCK' });

    const oldest = await oldestOf('/api/dashboard/kpis');
    assert.ok(oldest !== null);
    assert.equal(oldest['id'], OPEN_OLDEST);
    assert.equal(oldest['openedAt'], minutesAgo(now, 240));
    const elapsed = oldest['elapsedMinutes'] as number;
    assert.ok(elapsed >= 240 && elapsed <= 241, `elapsedMinutes ${elapsed} no describe a la misma incidencia`);

    // La vista de simulaciones solo ve la simulación: es su única open.
    const simulated = await oldestOf('/api/dashboard/kpis?view=simulations');
    assert.equal(simulated?.['id'], SIMULATION_OLDER);
  });

  test('con un filtro que deja fuera a la más antigua, elige la más antigua del conjunto filtrado', async () => {
    const now = new Date();
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
       ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 600),
       ('SHOCK', 'Golpe', 'relevante', '[]', 600)`,
    );
    await seedIncident({ id: OPEN_OLDEST, status: 'open', openedAt: minutesAgo(now, 240), alertType: 'TEMP_HIGH' });
    await seedIncident({ id: OPEN_MIDDLE, status: 'open', openedAt: minutesAgo(now, 120), alertType: 'SHOCK' });
    await seedIncident({ id: OPEN_NEWEST, status: 'open', openedAt: minutesAgo(now, 60), alertType: 'SHOCK' });

    const filtered = await oldestOf('/api/dashboard/kpis?alertType=SHOCK');
    assert.ok(filtered !== null);
    assert.equal(filtered['id'], OPEN_MIDDLE);
    assert.equal(filtered['openedAt'], minutesAgo(now, 120));
  });

  test('empate de apertura: gana el id menor según el orden de uuid de PostgreSQL', async () => {
    const now = new Date();
    const tied = minutesAgo(now, 300);
    const lowerId = '1a000000-0000-4000-8000-000000000001';
    const higherId = 'fa000000-0000-4000-8000-000000000001';
    // Se inserta primero el id mayor para que el orden físico no decida.
    await seedIncident({ id: higherId, status: 'open', openedAt: tied, alertType: 'TEMP_HIGH' });
    await seedIncident({ id: lowerId, status: 'open', openedAt: tied, alertType: 'TEMP_HIGH' });
    await seedIncident({ id: OPEN_NEWEST, status: 'open', openedAt: minutesAgo(now, 30), alertType: 'TEMP_HIGH' });

    const oldest = await oldestOf('/api/dashboard/kpis');
    assert.equal(oldest?.['id'], lowerId);
    assert.equal(oldest?.['openedAt'], tied);
  });

  test('sin incidencias open sigue siendo null y la forma de la respuesta no cambia', async () => {
    const now = new Date();
    await seedIncident({
      id: IN_PROGRESS_OLDER,
      status: 'in_progress',
      openedAt: minutesAgo(now, 90),
      alertType: 'TEMP_HIGH',
    });
    const res = await get('/api/dashboard/kpis');
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body).sort(), [
      'criticalCount',
      'criticalUnattendedCount',
      'oldestUnattended',
      'openCount',
      'ordinaryCount',
      'relevantCount',
      'resolvedInShiftCount',
    ]);
    assert.equal(body['oldestUnattended'], null);
  });
});

/** R2 de #21: la meta es la de la misma incidencia elegida en R1 y no interviene en la elección. */
describe('R2 (#21): targetMinutes y overTarget salen de la incidencia elegida; la meta no elige', () => {
  afterEach(clearKpiSeed);
  test('una más reciente con meta corta ya vencida no desplaza a la más antigua con meta amplia', async () => {
    const now = new Date();
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
       ('WIDE_TARGET', 'Meta amplia', 'critica', '[]', 600),
       ('SHORT_TARGET', 'Meta corta', 'critica', '[]', 5)`,
    );
    const oldestId = '2a000000-0000-4000-8000-000000000001';
    await seedIncident({ id: oldestId, status: 'open', openedAt: minutesAgo(now, 240), alertType: 'WIDE_TARGET' });
    await seedIncident({
      id: '2b000000-0000-4000-8000-000000000002',
      status: 'open',
      openedAt: minutesAgo(now, 60),
      alertType: 'SHORT_TARGET',
    });

    const oldest = await oldestOf('/api/dashboard/kpis');
    assert.ok(oldest !== null);
    assert.equal(oldest['id'], oldestId);
    assert.equal(oldest['targetMinutes'], 600);
    assert.equal(oldest['overTarget'], false);
  });

  test('la más antigua sin entrada en el catálogo da targetMinutes null y overTarget false', async () => {
    const now = new Date();
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
       ('SHORT_TARGET', 'Meta corta', 'critica', '[]', 5)`,
    );
    const oldestId = '3a000000-0000-4000-8000-000000000001';
    await seedIncident({ id: oldestId, status: 'open', openedAt: minutesAgo(now, 240), alertType: 'SIN_CATALOGO' });
    await seedIncident({
      id: '3b000000-0000-4000-8000-000000000002',
      status: 'open',
      openedAt: minutesAgo(now, 60),
      alertType: 'SHORT_TARGET',
    });

    const oldest = await oldestOf('/api/dashboard/kpis');
    assert.ok(oldest !== null);
    assert.equal(oldest['id'], oldestId);
    assert.equal(oldest['targetMinutes'], null);
    assert.equal(oldest['overTarget'], false);
  });

  test('overTarget es verdadero cuando la antigüedad de la elegida alcanza su propia meta', async () => {
    const now = new Date();
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
       ('MID_TARGET', 'Meta media', 'critica', '[]', 120),
       ('WIDE_TARGET', 'Meta amplia', 'critica', '[]', 600)`,
    );
    const oldestId = '4a000000-0000-4000-8000-000000000001';
    await seedIncident({ id: oldestId, status: 'open', openedAt: minutesAgo(now, 180), alertType: 'MID_TARGET' });
    await seedIncident({
      id: '4b000000-0000-4000-8000-000000000002',
      status: 'open',
      openedAt: minutesAgo(now, 10),
      alertType: 'WIDE_TARGET',
    });

    const oldest = await oldestOf('/api/dashboard/kpis');
    assert.ok(oldest !== null);
    assert.equal(oldest['id'], oldestId);
    assert.equal(oldest['targetMinutes'], 120);
    assert.equal(oldest['overTarget'], true);
  });
});
