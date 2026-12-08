import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '../../db/client.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from '../../db/test-helpers.ts';
import { DrizzleAnalyticsRepository } from './drizzle-analytics-repository.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('analytics-repo');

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

const clean = async (): Promise<void> => {
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incident_action_receipts`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM alerts`);
  await pool.query(`DELETE FROM alert_catalog`);
};

const FROM = new Date('2026-12-01T00:00:00.000Z');
const TO = new Date('2026-12-08T00:00:00.000Z');
const NOW = new Date('2026-12-08T00:00:00.000Z');

/** Siembra base R2/R3/R6: 5 reales + 1 simulada. */
async function seedBase(): Promise<void> {
  await pool.query(
    `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
     ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 30),
     ('OTRO', 'Otro tipo', 'relevante', '[]', 60)`,
  );
  await pool.query(
    `INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES
     ('11111111-1111-4111-8111-111111111111', 'open', 'dev-1', 'AL-1', '2026-12-01T10:00:00.000Z'),
     ('22222222-2222-4222-8222-222222222222', 'open', 'dev-1', 'AL-2', '2026-12-01T11:00:00.000Z'),
     ('33333333-3333-4333-8333-333333333333', 'resolved', 'dev-2', 'AL-3', '2026-12-01T12:00:00.000Z'),
     ('44444444-4444-4444-8444-444444444444', 'resolved', 'dev-2', 'AL-4', '2026-12-01T13:00:00.000Z'),
     ('55555555-5555-4555-8555-555555555555', 'open', 'dev-3', 'AL-5', '2026-12-01T14:00:00.000Z'),
     ('66666666-6666-4666-8666-666666666666', 'open', 'dev-sim', 'AL-SIM', '2026-12-01T15:00:00.000Z')`,
  );
  await pool.query(
    `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES
     ('AL-1', false, 'dev-1', '2026-12-01T10:00:00.000Z', 'TEMP_HIGH', '{"n":1}'),
     ('AL-2', false, 'dev-1', '2026-12-01T11:00:00.000Z', 'TEMP_HIGH', '{"n":2}'),
     ('AL-3', false, 'dev-2', '2026-12-01T12:00:00.000Z', 'OTRO', '{"n":3}'),
     ('AL-4', false, 'dev-2', '2026-12-01T13:00:00.000Z', 'OTRO', '{"n":4}'),
     ('AL-5', false, 'dev-3', '2026-12-01T14:00:00.000Z', 'NUEVO', '{"n":5}'),
     ('AL-SIM', false, 'dev-sim', '2026-12-01T15:00:00.000Z', 'TEMP_HIGH', '{"IsSimulation":true}')`,
  );
  await pool.query(
    `INSERT INTO incident_events (incident_id, kind, occurred_at, detail) VALUES
     ('11111111-1111-4111-8111-111111111111', 'attended', '2026-12-01T10:20:00.000Z', '{}'),
     ('33333333-3333-4333-8333-333333333333', 'resolved', '2026-12-01T13:30:00.000Z', '{}'),
     ('44444444-4444-4444-8444-444444444444', 'resolved', '2026-12-01T13:30:00.000Z', '{}'),
     ('55555555-5555-4555-8555-555555555555', 'attended', '2026-12-01T14:05:00.000Z', '{}')`,
  );
}

/** Repositorio de analítica: KPIs, agregados y rankings (R2, R3, R6, R7). */
describe('analytics repository', () => {
  /** R2: KPIs con atención humana y vencidas sin atender. */
    describe('R2: KPIs del periodo desde eventos humanos de #10', () => {
    test('media, tasa con vencida fuera de meta y reincidentes distintos', async () => {
      await seedBase();
      const summary = await new DrizzleAnalyticsRepository(db).getSummary({
        from: FROM,
        to: TO,
        period: 'custom',
        now: NOW,
        repeatThreshold: 2,
      });
      assert.equal(summary.totalIncidents, 5);
      assert.equal(summary.meanAttentionMinutes, 36.25);
      assert.equal(summary.attentionRateWithinTarget, 60);
      assert.equal(summary.repeatDeviceCount, 2);
      assert.deepEqual(
        summary.repeatDevices.map((d) => [d.deviceId, d.alertType, d.count]),
        [
          ['dev-1', 'TEMP_HIGH', 2],
          ['dev-2', 'OTRO', 2],
        ],
      );
      await clean();
    });

    test('sin eventos ni vencidas devuelve nulls («sin datos»)', async () => {
      const summary = await new DrizzleAnalyticsRepository(db).getSummary({
        from: FROM,
        to: TO,
        period: 'custom',
        now: NOW,
        repeatThreshold: 3,
      });
      assert.equal(summary.totalIncidents, 0);
      assert.equal(summary.meanAttentionMinutes, null);
      assert.equal(summary.attentionRateWithinTarget, null);
      assert.equal(summary.repeatDeviceCount, 0);
      await clean();
    });
  });

  /** R3: agregados por tipo y severidad con la regla única de #12. */
  describe('R3: byType ordenado y bySeverity con regla única', () => {
    test('tipos con etiqueta de catálogo y severidades con defecto', async () => {
      await seedBase();
      const summary = await new DrizzleAnalyticsRepository(db).getSummary({
        from: FROM,
        to: TO,
        period: 'custom',
        now: NOW,
        repeatThreshold: 3,
      });
      assert.deepEqual(
        summary.byType.map((t) => [t.alertType, t.label, t.count]),
        [
          ['OTRO', 'Otro tipo', 2],
          ['TEMP_HIGH', 'Temperatura alta', 2],
          ['NUEVO', 'NUEVO', 1],
        ],
      );
      assert.deepEqual(summary.bySeverity, { critica: 2, relevante: 3, ordinaria: 0 });
      assert.deepEqual(
        summary.topDevices.map((d) => [d.deviceId, d.count]),
        [
          ['dev-1', 2],
          ['dev-2', 2],
          ['dev-3', 1],
        ],
      );
      await clean();
    });
  });

  /** R6: las simuladas no alteran ninguna métrica. */
  describe('R6: exclusión de simulaciones con la regla compartida', () => {
    test('solo cuentan las reales en KPIs, tipos, severidades y rankings', async () => {
      await seedBase();
      const summary = await new DrizzleAnalyticsRepository(db).getSummary({
        from: FROM,
        to: TO,
        period: 'custom',
        now: NOW,
        repeatThreshold: 3,
      });
      assert.equal(summary.totalIncidents, 5);
      assert.ok(!summary.byType.some((t) => t.count === 3));
      assert.ok(!summary.topDevices.some((d) => d.deviceId === 'dev-sim'));
      assert.ok(!summary.repeatDevices.some((d) => d.deviceId === 'dev-sim'));
      await clean();
    });
  });

  /** R7: agregados en SQL reutilizando los índices de #14. */
  describe('R7: métricas agregadas sobre los índices compartidos', () => {
    test('existen los índices de #14 y el resumen sale de agregados', async () => {
      const { rows } = await pool.query(
        `SELECT indexname FROM pg_indexes WHERE tablename = 'incidents' AND indexname IN ('incidents_opened_at_idx', 'incidents_device_opened_at_idx')`,
      );
      assert.deepEqual(
        (rows as Array<{ indexname: string }>).map((r) => r.indexname).sort(),
        ['incidents_device_opened_at_idx', 'incidents_opened_at_idx'],
      );
      await seedBase();
      const summary = await new DrizzleAnalyticsRepository(db).getSummary({
        from: FROM,
        to: TO,
        period: 'custom',
        now: NOW,
        repeatThreshold: 3,
      });
      assert.equal(summary.totalIncidents, 5);
      await clean();
    });
  });

});
