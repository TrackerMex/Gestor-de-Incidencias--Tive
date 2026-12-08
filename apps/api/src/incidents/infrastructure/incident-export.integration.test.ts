import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { Hono } from 'hono';
import { createDbClient, type DbClient } from '../../db/client.ts';
import {
  createScratchDb,
  dropScratchDb,
  runDbMigrate,
  scratchDatabaseUrl,
} from '../../db/test-helpers.ts';
import { DrizzleDashboardRepository } from '../../dashboard/infrastructure/drizzle-dashboard-repository.ts';
import { DrizzleAlertCatalogRepository } from '../../alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts';
import { RawCustomFieldSeverityReader } from '../../alert-catalog/infrastructure/raw-custom-field-severity-reader.ts';
import { DrizzleUserRepository } from '../../auth/infrastructure/drizzle-user-repository.ts';
import { DrizzleAuditLogger } from '../../auth/infrastructure/drizzle-audit-logger.ts';
import { HmacSessionService } from '../../auth/infrastructure/hmac-session-service.ts';
import { ScryptPasswordHasher } from '../../auth/infrastructure/scrypt-password-hasher.ts';
import { ExcelExportWorkbook, readExportCells } from './excel-export-workbook.ts';
import { createIncidentExportRoutes } from './incident-export.routes.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('incident-export');
const SECRET = 'test-export-secret-que-supera-32-chars!!';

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

const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });

const appWith = (maxRows: number): Hono =>
  new Hono().route(
    '/api/incidents',
    createIncidentExportRoutes({
      reader: new DrizzleDashboardRepository(db, {
        repository: new DrizzleAlertCatalogRepository(db),
        overrides: new RawCustomFieldSeverityReader(),
      }),
      workbook: new ExcelExportWorkbook(),
      audit: new DrizzleAuditLogger(db),
      maxRows,
      sessions,
      users: new DrizzleUserRepository(db),
    }),
  );

const clean = async (): Promise<void> => {
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incident_action_receipts`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM alerts`);
  await pool.query(`DELETE FROM alert_catalog`);
  await pool.query(`DELETE FROM audit_log`);
  await pool.query(`DELETE FROM users`);
};

const seedUser = async (email: string, role: string): Promise<{ id: string; cookie: string }> => {
  const hasher = new ScryptPasswordHasher();
  const hash = await hasher.hash('Clave-secreta-1');
  const { rows } = await pool.query(`INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id`, [
    email,
    hash,
    role,
  ]);
  const id = (rows[0] as Record<string, string>)['id'] as string;
  const token = sessions.issue({ id, role: role as 'admin' | 'monitorista' }).token;
  return { id, cookie: `tive_session=${token}` };
};

const seedIncident = async (input: {
  id: string;
  status: string;
  deviceId: string;
  alertId: string | null;
  openedAt: string;
  closedAt?: string | null;
}): Promise<void> => {
  await pool.query(
    `INSERT INTO incidents (id, status, device_id, alert_id, opened_at, closed_at) VALUES ($1,$2,$3,$4,$5,$6)`,
    [input.id, input.status, input.deviceId, input.alertId, input.openedAt, input.closedAt ?? null],
  );
};

/** R4/R6: exportación protegida con 13 columnas, fechas MX y auditoría. */
describe('R4: GET /api/incidents/export exige sesión y devuelve el .xlsx filtrado', () => {
  test('401 sin sesión; 200 con 13 columnas, fechas MX y escape; 400 con filtro inválido', async () => {
    await seedUser('mon@example.com', 'monitorista');
    const { cookie } = await seedUser('admin@example.com', 'admin');
    await pool.query(
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 30)`,
    );
    await seedIncident({
      id: '11111111-1111-4111-8111-111111111111',
      status: 'open',
      deviceId: 'dev-a',
      alertId: 'AL-1',
      openedAt: '2026-12-01T10:00:00.000Z',
      closedAt: '2026-12-01T11:00:00.000Z',
    });
    await pool.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES ('AL-1', false, 'dev-a', '2026-12-01T10:00:00.000Z', 'TEMP_HIGH', '{"n":1}')`,
    );
    await pool.query(
      `INSERT INTO incident_events (incident_id, kind, occurred_at, detail, actor_user_id) VALUES ('11111111-1111-4111-8111-111111111111', 'observation_added', '2026-12-01T12:00:00.000Z', '{"text":"=PEGAR(A1)"}', NULL)`,
    );
    const app = appWith(5000);
    const anon = await app.request('/api/incidents/export');
    assert.equal(anon.status, 401);
    const bad = await app.request('/api/incidents/export?status=mal', { headers: { cookie } });
    assert.equal(bad.status, 400);
    assert.deepEqual(await bad.json(), { error: 'invalid_request' });
    const res = await app.request('/api/incidents/export', { headers: { cookie } });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /spreadsheetml\.sheet/);
    assert.match(res.headers.get('content-disposition') ?? '', /incidencias\.xlsx/);
    assert.equal(res.headers.get('x-export-truncated'), null);
    const cells = await readExportCells(new Uint8Array(await res.arrayBuffer()));
    assert.equal(cells.length, 2);
    assert.deepEqual(cells[0], [
      'ID de incidencia',
      'Estado',
      'Severidad',
      'Tipo de alerta',
      'Dispositivo',
      'Envío',
      'Apertura (Hora de México)',
      'Cierre del sensor (Hora de México)',
      'Atendida por',
      'Resolución (Hora de México)',
      'Resultado de cierre',
      'Notas de cierre',
      'Última observación',
    ]);
    assert.equal(cells[1]?.[0], '11111111-1111-4111-8111-111111111111');
    assert.equal(cells[1]?.[1], 'Abierta · condición cerrada');
    assert.equal(cells[1]?.[6], '2026-12-01 04:00:00');
    assert.equal(cells[1]?.[12], "'=PEGAR(A1)");
    const { rows } = await pool.query(`SELECT action, actor_user_id, target_id, detail FROM audit_log`);
    assert.equal(rows.length, 1);
    assert.equal((rows[0] as Record<string, unknown>)['action'], 'incidents:export');
    assert.equal((rows[0] as Record<string, unknown>)['target_id'], null);
    const detail = (rows[0] as Record<string, { rowCount: number; truncated: boolean }>)['detail'] as {
      rowCount: number;
      truncated: boolean;
    };
    assert.equal(detail.rowCount, 1);
    assert.equal(detail.truncated, false);
    assert.ok(!JSON.stringify(detail).includes('PEGAR'));
    await clean();
  });

  test('trunca a las más recientes con cabecera y lo audita', async () => {
    const { cookie } = await seedUser('mon2@example.com', 'monitorista');
    for (let i = 1; i <= 3; i += 1) {
      await seedIncident({
        id: `00000000-0000-4000-8000-00000000000${i}`,
        status: 'open',
        deviceId: `dev-${i}`,
        alertId: null,
        openedAt: `2026-12-0${i}T10:00:00.000Z`,
      });
    }
    const app = appWith(2);
    const res = await app.request('/api/incidents/export', { headers: { cookie } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-export-truncated'), 'true');
    const cells = await readExportCells(new Uint8Array(await res.arrayBuffer()));
    assert.equal(cells.length, 3);
    assert.equal(cells[1]?.[4], 'dev-3');
    assert.equal(cells[2]?.[4], 'dev-2');
    const { rows: auditRows } = await pool.query(`SELECT detail FROM audit_log`);
    const audit = (auditRows[0] as Record<string, unknown>)['detail'] as { rowCount: number; truncated: boolean };
    assert.equal(audit.truncated, true);
    await clean();
  });
});
