import { describe, test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleOperatorStore } from './drizzle-operator-store.ts';
import { OperatorConflictError } from '@/incidents/domain/operator-action-errors.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';
const dbUrl = scratchDatabaseUrl('incident-operator');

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
  await pool.query(`DELETE FROM audit_log`);
  await pool.query(`DELETE FROM incident_tive_outbox`);
  await pool.query(`DELETE FROM incident_action_receipts`);
  await pool.query(`DELETE FROM incident_events`);
  await pool.query(`DELETE FROM incidents`);
  await pool.query(`DELETE FROM alerts`);
  await pool.query(`DELETE FROM users`);
  await pool.query(`DELETE FROM alert_catalog`);
};

beforeEach(clean);

const NOW = new Date('2026-12-07T12:00:00.000Z');
const KEY = '11111111-1111-4111-8111-111111111111';

const seedUser = async (email: string, role: string): Promise<string> => {
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, 'hash', $2) RETURNING id`,
    [email, role],
  );
  const id = (rows[0] as Record<string, string> | undefined)?.['id'];
  assert.ok(typeof id === 'string');
  return id;
};

const seedIncident = async (input: {
  status?: string;
  deviceId?: string;
  shipmentId?: string | null;
  alertId?: string | null;
  openedAt?: string;
  closedAt?: string | null;
}): Promise<string> => {
  const { rows } = await pool.query(
    `INSERT INTO incidents (status, device_id, shipment_id, alert_id, opened_at, closed_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [
      input.status ?? 'open',
      input.deviceId ?? 'dev-1',
      input.shipmentId === undefined ? 'S1' : input.shipmentId,
      input.alertId === undefined ? 'A1' : input.alertId,
      input.openedAt ?? '2026-12-01T12:00:00.000Z',
      input.closedAt ?? null,
    ],
  );
  const id = (rows[0] as Record<string, string> | undefined)?.['id'];
  assert.ok(typeof id === 'string');
  return id;
};

const seedAlert = async (alertId: string, alertType: string, isClosed = false): Promise<void> => {
  await pool.query(
    `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type) VALUES ($1, $2, 'dev-1', '2026-12-01T11:00:00.000Z', $3)`,
    [alertId, isClosed, alertType],
  );
};

const store = (): DrizzleOperatorStore => new DrizzleOperatorStore(db);

/** R2–R8: transiciones, idempotencia, auditoría y destinos en Postgres real. */
describe('R2: Atender cambia a in_progress con objetivo 1 y conserva closed_at', () => {
  test('open con cierre registrado pasa a in_progress con trabajo pendiente', async () => {
    const actorId = await seedUser('op@example.com', 'monitorista');
    const incidentId = await seedIncident({ closedAt: '2026-12-02T12:00:00.000Z' });
    await seedAlert('A1', 'temperature');
    const result = await store().applyAttend({
      incidentId,
      actor: { userId: actorId, role: 'monitorista' },
      idempotencyKey: '22222222-2222-4222-8222-222222222222',
      expectedStatus: 'open',
      content: { action: 'attend', expectedStatus: 'open' },
      now: NOW,
    });
    assert.equal(result.status, 'in_progress');
    assert.equal(result.syncStatus, 'pending');
    assert.ok(result.jobId !== null);
    assert.equal(result.reused, false);
    const { rows } = await pool.query(`SELECT status, closed_at FROM incidents WHERE id = $1`, [incidentId]);
    assert.equal((rows[0] as Record<string, unknown>)['status'], 'in_progress');
    assert.ok((rows[0] as Record<string, unknown>)['closed_at'] !== null);
    const jobs = await pool.query(`SELECT target_status, state FROM incident_tive_outbox WHERE incident_id = $1`, [
      incidentId,
    ]);
    assert.equal(jobs.rows.length, 1);
    assert.equal((jobs.rows[0] as Record<string, unknown>)['target_status'], 1);
    assert.equal((jobs.rows[0] as Record<string, unknown>)['state'], 'pending');
    await clean();
  });
});

describe('R3: Resolver admite open e in_progress con objetivo 2 y notas obligatorias', () => {
  test('resolución directa desde open sin evento attended ni trabajo 1', async () => {
    const actorId = await seedUser('op@example.com', 'monitorista');
    const incidentId = await seedIncident({});
    await seedAlert('A1', 'temperature');
    const result = await store().applyResolve({
      incidentId,
      actor: { userId: actorId, role: 'monitorista' },
      idempotencyKey: '33333333-3333-4333-8333-333333333333',
      expectedStatus: 'open',
      outcome: 'false_alarm',
      closingNotes: 'Falsa alarma NOTA-SECRETA-xyz',
      protocol: null,
      content: { action: 'resolve' },
      now: NOW,
    });
    assert.equal(result.status, 'resolved');
    assert.equal(result.syncStatus, 'pending');
    const { rows } = await pool.query(`SELECT kind, detail FROM incident_events WHERE incident_id = $1 ORDER BY id`, [
      incidentId,
    ]);
    assert.deepEqual(
      (rows as Array<Record<string, unknown>>).map((r) => r['kind']),
      ['resolved'],
    );
    const row = rows[0] as Record<string, { outcome: string; closingNotes: string } | undefined> | undefined;
    assert.ok(row !== undefined);
    const detail = row['detail'];
    assert.ok(detail !== undefined);
    assert.equal(detail.outcome, 'false_alarm');
    assert.equal(detail.closingNotes, 'Falsa alarma NOTA-SECRETA-xyz');
    const jobs = await pool.query(`SELECT target_status FROM incident_tive_outbox WHERE incident_id = $1`, [
      incidentId,
    ]);
    assert.deepEqual(
      (jobs.rows as Array<Record<string, unknown>>).map((j) => j['target_status']),
      [2],
    );
    await clean();
  });

  test('resolver con checklist incompleto persiste el estado de cada paso', async () => {
    const actorId = await seedUser('op@example.com', 'monitorista');
    const incidentId = await seedIncident({});
    await seedAlert('A1', 'temperature');
    const protocol = {
      alertType: 'temperature',
      steps: [
        { id: 'step-0', text: 'Paso 1', checked: true },
        { id: 'step-1', text: 'Paso 2', checked: false },
      ],
    };
    await store().applyResolve({
      incidentId,
      actor: { userId: actorId, role: 'monitorista' },
      idempotencyKey: '44444444-4444-4222-8222-444444444444',
      expectedStatus: 'open',
      outcome: 'resolved_with_contact',
      closingNotes: 'ok',
      protocol,
      content: { action: 'resolve' },
      now: NOW,
    });
    const { rows } = await pool.query(
      `SELECT detail FROM incident_events WHERE incident_id = $1 AND kind = 'resolved'`,
      [incidentId],
    );
    const row = rows[0] as
      | Record<string, { protocol: { alertType: string; version: string; steps: unknown[] } } | undefined>
      | undefined;
    assert.ok(row !== undefined && row['detail'] !== undefined);
    const detail = row['detail'];
    assert.equal(detail.protocol.alertType, 'temperature');
    assert.match(detail.protocol.version, /^[0-9a-f]{64}$/);
    assert.deepEqual(detail.protocol.steps, [
      { id: 'step-0', text: 'Paso 1', checked: true },
      { id: 'step-1', text: 'Paso 2', checked: false },
    ]);
    await clean();
  });
});

describe('R6: idempotencia y concurrencia contra Postgres', () => {
  test('mismo reenvío tras reiniciar devuelve el resultado sin duplicar', async () => {
    const actorId = await seedUser('op@example.com', 'monitorista');
    const incidentId = await seedIncident({});
    await seedAlert('A1', 'temperature');
    const input = {
      incidentId,
      actor: { userId: actorId, role: 'monitorista' as const },
      idempotencyKey: '55555555-5555-4555-8555-555555555555',
      expectedStatus: 'open' as const,
      content: { action: 'attend', expectedStatus: 'open' },
      now: NOW,
    };
    const first = await new DrizzleOperatorStore(db).applyAttend(input);
    const second = await new DrizzleOperatorStore(db).applyAttend(input);
    assert.equal(second.receiptId, first.receiptId);
    assert.equal(second.reused, true);
    const { rows } = await pool.query(`SELECT COUNT(*) AS n FROM incident_action_receipts WHERE incident_id = $1`, [
      incidentId,
    ]);
    assert.equal(Number((rows[0] as Record<string, number>)['n']), 1);
    const events = await pool.query(`SELECT COUNT(*) AS n FROM incident_events WHERE incident_id = $1`, [incidentId]);
    assert.equal(Number((events.rows[0] as Record<string, number>)['n']), 1);
    await clean();
  });

  test('misma clave con otro contenido y dos operadores compitiendo dan 409', async () => {
    const actorA = await seedUser('a@example.com', 'monitorista');
    const actorB = await seedUser('b@example.com', 'monitorista');
    const incidentId = await seedIncident({});
    await seedAlert('A1', 'temperature');
    const key = '66666666-6666-4666-8666-666666666666';
    await store().applyAttend({
      incidentId,
      actor: { userId: actorA, role: 'monitorista' },
      idempotencyKey: key,
      expectedStatus: 'open',
      content: { action: 'attend', expectedStatus: 'open' },
      now: NOW,
    });
    await assert.rejects(
      store().applyAttend({
        incidentId,
        actor: { userId: actorA, role: 'monitorista' },
        idempotencyKey: key,
        expectedStatus: 'in_progress',
        content: { action: 'attend', expectedStatus: 'in_progress' },
        now: NOW,
      }),
      (error: unknown) => error instanceof OperatorConflictError && error.currentStatus === 'in_progress',
    );
    const results = await Promise.allSettled([
      store().applyResolve({
        incidentId,
        actor: { userId: actorA, role: 'monitorista' },
        idempotencyKey: '77777777-7777-4777-8777-777777777777',
        expectedStatus: 'in_progress',
        outcome: 'false_alarm',
        closingNotes: 'a',
        protocol: null,
        content: { action: 'resolve', by: 'a' },
        now: NOW,
      }),
      store().applyAttend({
        incidentId,
        actor: { userId: actorB, role: 'monitorista' },
        idempotencyKey: '88888888-8888-4888-8888-888888888888',
        expectedStatus: 'in_progress',
        content: { action: 'attend', expectedStatus: 'in_progress' },
        now: NOW,
      }),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.ok((rejected[0] as PromiseRejectedResult).reason instanceof OperatorConflictError);
    await clean();
  });
});

describe('R5: observaciones con autor y hora sin tocar estado ni Tive', () => {
  test('dos observaciones distintas conservan ambas entradas', async () => {
    const actorId = await seedUser('op@example.com', 'monitorista');
    const incidentId = await seedIncident({});
    await seedAlert('A1', 'temperature');
    const first = await store().addObservation({
      incidentId,
      actor: { userId: actorId, role: 'monitorista' },
      idempotencyKey: '99999999-9999-4999-8999-999999999999',
      text: '  Primera nota CLAVE-1  ',
      content: { action: 'observe', text: 'Primera nota CLAVE-1' },
      now: NOW,
    });
    const second = await store().addObservation({
      incidentId,
      actor: { userId: actorId, role: 'monitorista' },
      idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      text: 'Segunda nota CLAVE-2',
      content: { action: 'observe', text: 'Segunda nota CLAVE-2' },
      now: NOW,
    });
    assert.notEqual(first.eventId, second.eventId);
    const { rows } = await pool.query(
      `SELECT detail, actor_user_id, occurred_at FROM incident_events WHERE incident_id = $1 ORDER BY id`,
      [incidentId],
    );
    assert.equal(rows.length, 2);
    assert.deepEqual((rows[0] as Record<string, { text: string }>)['detail'], { text: 'Primera nota CLAVE-1' });
    assert.equal((rows[0] as Record<string, string>)['actor_user_id'], actorId);
    assert.ok((rows[0] as Record<string, unknown>)['occurred_at'] instanceof Date);
    const incident = await pool.query(`SELECT status FROM incidents WHERE id = $1`, [incidentId]);
    assert.equal((incident.rows[0] as Record<string, unknown>)['status'], 'open');
    const jobs = await pool.query(`SELECT COUNT(*) AS n FROM incident_tive_outbox WHERE incident_id = $1`, [
      incidentId,
    ]);
    assert.equal(Number((jobs.rows[0] as Record<string, number>)['n']), 0);
    await clean();
  });
});

describe('R7: evento y auditoría comparten actor, incidencia y hora sin secretos', () => {
  test('attend registra ambos con la misma hora y sin notas ni credenciales', async () => {
    const actorId = await seedUser('op@example.com', 'monitorista');
    const incidentId = await seedIncident({});
    await seedAlert('A1', 'temperature');
    await store().applyAttend({
      incidentId,
      actor: { userId: actorId, role: 'monitorista' },
      idempotencyKey: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      expectedStatus: 'open',
      content: { action: 'attend', expectedStatus: 'open' },
      now: NOW,
    });
    const events = await pool.query(
      `SELECT kind, actor_user_id, occurred_at FROM incident_events WHERE incident_id = $1`,
      [incidentId],
    );
    assert.equal(events.rows.length, 1);
    assert.equal((events.rows[0] as Record<string, unknown>)['kind'], 'attended');
    const audits = await pool.query(`SELECT actor_user_id, action, target_id, detail, occurred_at FROM audit_log`, []);
    assert.equal(audits.rows.length, 1);
    const audit = audits.rows[0] as Record<string, unknown>;
    assert.equal(audit['actor_user_id'], actorId);
    assert.equal(audit['action'], 'incidents:attend');
    assert.equal(audit['target_id'], incidentId);
    const occurredRaw = (events.rows[0] as Record<string, unknown> | undefined)?.['occurred_at'];
    const occurredMs = occurredRaw instanceof Date ? occurredRaw.getTime() : new Date(occurredRaw as string).getTime();
    assert.equal(new Date(audit['occurred_at'] as string).getTime(), occurredMs);
    assert.equal(JSON.stringify(audit).includes('password'), false);
    assert.equal(JSON.stringify(audit).includes('hash'), false);
    await clean();
  });
});

describe('R8: sin destino válido se confirma local sin PUT', () => {
  test('sin IDs → not_applicable; con IDs sin vínculo → blocked; sin trabajo', async () => {
    const actorId = await seedUser('op@example.com', 'monitorista');
    const noIds = await seedIncident({ shipmentId: null, alertId: null });
    const unlinked = await seedIncident({ shipmentId: 'S9', alertId: 'A9' });
    const naive = await store().applyAttend({
      incidentId: noIds,
      actor: { userId: actorId, role: 'monitorista' },
      idempotencyKey: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      expectedStatus: 'open',
      content: { action: 'attend', expectedStatus: 'open' },
      now: NOW,
    });
    assert.equal(naive.syncStatus, 'not_applicable');
    assert.equal(naive.syncReason, 'missing_ids');
    assert.equal(naive.jobId, null);
    const blocked = await store().applyAttend({
      incidentId: unlinked,
      actor: { userId: actorId, role: 'monitorista' },
      idempotencyKey: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      expectedStatus: 'open',
      content: { action: 'attend', expectedStatus: 'open' },
      now: NOW,
    });
    assert.equal(blocked.syncStatus, 'blocked');
    assert.equal(blocked.syncReason, 'unconfirmed_link');
    assert.equal(blocked.jobId, null);
    const jobs = await pool.query(`SELECT COUNT(*) AS n FROM incident_tive_outbox WHERE incident_id IN ($1, $2)`, [
      noIds,
      unlinked,
    ]);
    assert.equal(Number((jobs.rows[0] as Record<string, number>)['n']), 0);
    const observed = await store().addObservation({
      incidentId: unlinked,
      actor: { userId: actorId, role: 'monitorista' },
      idempotencyKey: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      text: 'nota local',
      content: { action: 'observe', text: 'nota local' },
      now: NOW,
    });
    assert.ok(observed.eventId !== undefined);
    await clean();
  });
});

describe('R4: la transacción revierte todo ante un fallo local', () => {
  test('fallo en el evento revierte estado, recibo, auditoría y trabajo', async () => {
    const actorId = await seedUser('op@example.com', 'monitorista');
    const incidentId = await seedIncident({});
    await seedAlert('A1', 'temperature');
    await pool.query(
      `CREATE OR REPLACE FUNCTION sabotage_resolved() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.kind = 'resolved' THEN RAISE EXCEPTION 'fallo inducido'; END IF; RETURN NEW; END; $$`,
    );
    await pool.query(
      `CREATE TRIGGER sabotage_resolved_trigger BEFORE INSERT ON incident_events FOR EACH ROW EXECUTE FUNCTION sabotage_resolved()`,
    );
    try {
      await assert.rejects(
        store().applyResolve({
          incidentId,
          actor: { userId: actorId, role: 'monitorista' },
          idempotencyKey: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
          expectedStatus: 'open',
          outcome: 'false_alarm',
          closingNotes: 'notas',
          protocol: null,
          content: { action: 'resolve' },
          now: NOW,
        }),
      );
    } finally {
      await pool.query(`DROP TRIGGER sabotage_resolved_trigger ON incident_events`);
      await pool.query(`DROP FUNCTION sabotage_resolved()`);
    }
    const incident = await pool.query(`SELECT status FROM incidents WHERE id = $1`, [incidentId]);
    assert.equal((incident.rows[0] as Record<string, unknown>)['status'], 'open');
    const counts = await pool.query(
      `SELECT (SELECT COUNT(*) FROM incident_events WHERE incident_id = $1) AS events, (SELECT COUNT(*) FROM incident_action_receipts WHERE incident_id = $1) AS receipts, (SELECT COUNT(*) FROM incident_tive_outbox WHERE incident_id = $1) AS jobs, (SELECT COUNT(*) FROM audit_log WHERE actor_user_id = $2) AS audits`,
      [incidentId, actorId],
    );
    assert.deepEqual(counts.rows[0], { events: '0', receipts: '0', jobs: '0', audits: '0' });
    await clean();
  });
});

describe('R16: reprogramar exige admin, fallo vigente y destino válido', () => {
  const setupFailed = async (): Promise<{ adminId: string; incidentId: string; jobId: string }> => {
    const adminId = await seedUser('admin@example.com', 'admin');
    const incidentId = await seedIncident({});
    await seedAlert('A1', 'temperature');
    const applied = await store().applyAttend({
      incidentId,
      actor: { userId: adminId, role: 'admin' },
      idempotencyKey: '11111111-2222-4333-8333-333333333333',
      expectedStatus: 'open',
      content: { action: 'attend', expectedStatus: 'open' },
      now: NOW,
    });
    const jobId = applied.jobId as string;
    await pool.query(
      `UPDATE incident_tive_outbox SET state = 'failed', attempts = 5, last_error_code = 'http_500' WHERE id = $1`,
      [jobId],
    );
    return { adminId, incidentId, jobId };
  };

  test('admin reprograma el fallo vigente: nuevo trabajo pending e historial intacto', async () => {
    const { adminId, incidentId, jobId } = await setupFailed();
    const result = await store().requeue({
      incidentId,
      actor: { userId: adminId, role: 'admin' },
      idempotencyKey: '22222222-2222-4333-8333-333333333333',
      failedOperationId: jobId,
      content: { action: 'requeue', failedOperationId: jobId },
      now: NOW,
    });
    assert.equal(result.syncStatus, 'pending');
    assert.ok(result.jobId !== null && result.jobId !== jobId);
    const { rows } = await pool.query(
      `SELECT id, state FROM incident_tive_outbox WHERE incident_id = $1 ORDER BY seq`,
      [incidentId],
    );
    assert.equal(rows.length, 2);
    assert.equal((rows[0] as Record<string, unknown>)['state'], 'failed');
    assert.equal((rows[0] as Record<string, unknown>)['id'], jobId);
    assert.equal((rows[1] as Record<string, unknown>)['state'], 'pending');
    const events = await pool.query(`SELECT kind FROM incident_events WHERE incident_id = $1 ORDER BY id`, [
      incidentId,
    ]);
    assert.deepEqual(
      (events.rows as Array<Record<string, unknown>>).map((r) => r['kind']),
      ['attended', 'sync_requeued'],
    );
    await clean();
  });

  test('repetir con el fallo ya superado o destino inválido devuelve 409', async () => {
    const { adminId, incidentId, jobId } = await setupFailed();
    await store().requeue({
      incidentId,
      actor: { userId: adminId, role: 'admin' },
      idempotencyKey: '33333333-3333-4333-8333-333333333333',
      failedOperationId: jobId,
      content: { action: 'requeue', failedOperationId: jobId },
      now: NOW,
    });
    await assert.rejects(
      store().requeue({
        incidentId,
        actor: { userId: adminId, role: 'admin' },
        idempotencyKey: '44444444-4444-4333-8334-444444444444',
        failedOperationId: jobId,
        content: { action: 'requeue', failedOperationId: jobId },
        now: NOW,
      }),
      OperatorConflictError,
    );
    await pool.query(`UPDATE incidents SET shipment_id = NULL WHERE id = $1`, [incidentId]);
    const other = await seedIncident({ shipmentId: 'SX', alertId: 'AX' });
    await seedAlert('AX', 'temperature');
    const otherApplied = await store().applyAttend({
      incidentId: other,
      actor: { userId: adminId, role: 'admin' },
      idempotencyKey: '55555555-5555-4333-8335-555555555555',
      expectedStatus: 'open',
      content: { action: 'attend', expectedStatus: 'open' },
      now: NOW,
    });
    await pool.query(`UPDATE incident_tive_outbox SET state = 'failed', attempts = 5 WHERE id = $1`, [
      otherApplied.jobId,
    ]);
    await pool.query(`UPDATE incidents SET shipment_id = NULL WHERE id = $1`, [other]);
    await assert.rejects(
      store().requeue({
        incidentId: other,
        actor: { userId: adminId, role: 'admin' },
        idempotencyKey: '66666666-6666-4333-8336-666666666666',
        failedOperationId: otherApplied.jobId as string,
        content: { action: 'requeue' },
        now: NOW,
      }),
      OperatorConflictError,
    );
    await clean();
  });
});

test('A3: Atender, Resolver y observar persisten localmente sin outbox en solo lectura', async () => {
  const userId = await seedUser('readonly@example.test', 'monitorista');
  const actor = { userId, role: 'monitorista' as const };
  const incidentId = await seedIncident({});
  await seedAlert('A1', 'Temperature');
  const local = new DrizzleOperatorStore(db, { tiveReadOnly: true });
  const attend = await local.applyAttend({
    incidentId,
    actor,
    idempotencyKey: KEY,
    expectedStatus: 'open',
    content: { action: 'attend', expectedStatus: 'open' },
    now: NOW,
  });
  assert.equal(attend.status, 'in_progress');
  assert.equal(attend.syncReason, 'read_only');
  assert.equal(attend.jobId, null);
  await local.addObservation({
    incidentId,
    actor,
    idempotencyKey: '22222222-2222-4222-8222-222222222222',
    text: 'Observación ficticia',
    content: { action: 'observe', text: 'Observación ficticia' },
    now: new Date(NOW.getTime() + 1000),
  });
  const resolve = await local.applyResolve({
    incidentId,
    actor,
    idempotencyKey: '33333333-3333-4333-8333-333333333333',
    expectedStatus: 'in_progress',
    outcome: 'false_alarm',
    closingNotes: 'Notas ficticias',
    protocol: null,
    content: {
      action: 'resolve',
      expectedStatus: 'in_progress',
      outcome: 'false_alarm',
      closingNotes: 'Notas ficticias',
      checklist: [],
    },
    now: new Date(NOW.getTime() + 2000),
  });
  assert.equal(resolve.status, 'resolved');
  assert.equal(resolve.syncStatus, 'read_only');
  assert.equal(resolve.syncReason, 'read_only');
  assert.equal(resolve.jobId, null);
  const jobs = await pool.query('SELECT id FROM incident_tive_outbox WHERE incident_id = $1', [incidentId]);
  assert.equal(jobs.rowCount, 0);
  const events = await pool.query('SELECT kind FROM incident_events WHERE incident_id = $1 ORDER BY occurred_at', [
    incidentId,
  ]);
  assert.deepEqual(
    events.rows.map((r) => r.kind),
    ['attended', 'observation_added', 'resolved'],
  );
  const operations = await local.getOperations(incidentId, { before: null, limit: 10 });
  assert.equal(operations?.sync?.reasonCode, 'read_only');
  assert.equal(operations?.sync?.nextAttemptAt, null);
});
