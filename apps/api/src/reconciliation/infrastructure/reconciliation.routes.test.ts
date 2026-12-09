import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import type { StoredUser, UserRepository } from '@/auth/domain/auth-ports.ts';
import type { ReconciliationStatusStore, ReconciliationTrigger } from '@/reconciliation/domain/reconciliation-ports.ts';
import type {
  ReconciliationLastRun,
  ReconciliationTriggerResult,
} from '@/reconciliation/domain/reconciliation-types.ts';
import { createReconciliationRoutes } from './reconciliation.routes.ts';

const SECRET = 'test-reconciliation-secret-que-supera-32-chars!!';

const LAST_RUN: ReconciliationLastRun = {
  kind: 'last_run',
  runId: 'run-9',
  reason: 'manual',
  status: 'partial',
  startedAt: new Date('2026-12-08T00:00:00.000Z'),
  finishedAt: new Date('2026-12-08T00:05:00.000Z'),
  shipmentsProcessed: 2,
  shipmentsFailed: 1,
  readingsRecovered: 10,
  alertsRecovered: 3,
  incidentsAffected: 1,
  parkedShipments: ['SP'],
  errors: [{ shipmentId: 'SX', code: 'tive_unavailable' }],
  discrepancies: ['alert:SY:sin-alert-id'],
};

const user = (id: string, email: string, role: 'admin' | 'monitorista'): StoredUser => ({
  id,
  email,
  passwordHash: 'hashed:x',
  role,
  createdAt: new Date('2026-12-07T10:00:00.000Z'),
  lastLoginAt: null,
});

interface FakeTrigger extends ReconciliationTrigger {
  running: boolean;
  result: ReconciliationTriggerResult;
  requests: number;
  settle(): void;
  isRunning(): boolean;
}

const fakeTrigger = (result: ReconciliationTriggerResult): FakeTrigger => {
  const trigger: FakeTrigger = {
    running: false,
    result,
    requests: 0,
    settle: () => {
      trigger.running = false;
    },
    isRunning: () => trigger.running,
    requestRun: () => {
      trigger.requests += 1;
      if (trigger.result.status === 'accepted') trigger.running = true;
      return Promise.resolve(trigger.result);
    },
  };
  return trigger;
};

const fakeStatus = (
  lastRun: ReconciliationLastRun | null,
): ReconciliationStatusStore & { saved: ReconciliationLastRun[] } => {
  const saved: ReconciliationLastRun[] = [];
  return {
    saved,
    getLastRun: () => Promise.resolve(lastRun),
    saveLastRun: (run) => {
      saved.push(run);
      return Promise.resolve();
    },
  };
};

const makeDeps = (trigger: FakeTrigger | undefined, lastRun: ReconciliationLastRun | null) => {
  const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });
  const users: StoredUser[] = [
    user('u-admin', 'admin@example.com', 'admin'),
    user('u-mon', 'mon@example.com', 'monitorista'),
  ];
  const audit: {
    entries: Array<{ action: string; actorUserId: string; detail: unknown }>;
    log(entry: { actorUserId: string; action: string; detail?: unknown }): Promise<void>;
  } = {
    entries: [],
    log: (entry) => {
      audit.entries.push({ action: entry.action, actorUserId: entry.actorUserId, detail: entry.detail });
      return Promise.resolve();
    },
  };
  return {
    deps: {
      trigger,
      status: fakeStatus(lastRun),
      audit,
      sessions,
      users: {
        findByEmail: (email: string) => Promise.resolve(users.find((u) => u.email.toLowerCase() === email) ?? null),
        findById: (id: string) => Promise.resolve(users.find((u) => u.id === id) ?? null),
        list: () => Promise.resolve([...users]),
        create: () => Promise.reject(new Error('no usado')),
        updateRole: () => Promise.resolve(null),
        touchLastLogin: () => Promise.resolve(),
      } satisfies UserRepository,
    },
    sessions,
    audit,
  };
};

const cookieFor = (sessions: HmacSessionService, userId: 'u-admin' | 'u-mon'): string => {
  const role = userId === 'u-admin' ? 'admin' : 'monitorista';
  return `tive_session=${sessions.issue({ id: userId, role }).token}`;
};

/** R7: disparo manual asíncrono y consulta de estado, solo `admin` con `tive:sync:run`. */
describe('R7: POST /api/reconciliation/run y GET /api/reconciliation/status', () => {
  test('sin sesión → 401; monitorista → 403; sin tocar trigger ni auditoría', async () => {
    const { deps, sessions } = makeDeps(
      fakeTrigger({ status: 'accepted', runId: 'run-1', startedAt: new Date() }),
      null,
    );
    const app = new Hono().route('/api/reconciliation', createReconciliationRoutes(deps));
    assert.equal((await app.request('/api/reconciliation/run', { method: 'POST' })).status, 401);
    assert.equal((await app.request('/api/reconciliation/status')).status, 401);
    const mon = await app.request('/api/reconciliation/run', {
      method: 'POST',
      headers: { cookie: cookieFor(sessions, 'u-mon') },
    });
    assert.equal(mon.status, 403);
    assert.equal(
      (await app.request('/api/reconciliation/status', { headers: { cookie: cookieFor(sessions, 'u-mon') } })).status,
      403,
    );
    assert.equal(deps.audit.entries.length, 0);
  });

  test('admin: 202 inmediato con runId, auditoría y running visible hasta el fin', async () => {
    const startedAt = new Date('2026-12-08T00:00:00.000Z');
    const trigger = fakeTrigger({ status: 'accepted', runId: 'run-1', startedAt });
    const { deps, sessions, audit } = makeDeps(trigger, null);
    const app = new Hono().route('/api/reconciliation', createReconciliationRoutes(deps));
    const cookie = cookieFor(sessions, 'u-admin');
    const res = await app.request('/api/reconciliation/run', { method: 'POST', headers: { cookie } });
    assert.equal(res.status, 202);
    assert.deepEqual(await res.json(), { accepted: true, runId: 'run-1', startedAt: startedAt.toISOString() });
    assert.deepEqual(audit.entries, [
      { action: 'reconciliation:manual_run', actorUserId: 'u-admin', detail: { runId: 'run-1', reason: 'manual' } },
    ]);
    const running = await app.request('/api/reconciliation/status', { headers: { cookie } });
    assert.equal(running.status, 200);
    assert.deepEqual(await running.json(), { running: true, lastRun: null });
    trigger.settle();
    const idle = await app.request('/api/reconciliation/status', { headers: { cookie } });
    assert.deepEqual(await idle.json(), { running: false, lastRun: null });
  });

  test('ronda en curso → 409; desactivada o sin Tive → 503', async () => {
    for (const [name, trigger, expected] of [
      ['busy', fakeTrigger({ status: 'busy' }), 409],
      ['unavailable', fakeTrigger({ status: 'unavailable' }), 503],
      ['sin-trigger', undefined, 503],
    ] as const) {
      const { deps, sessions } = makeDeps(trigger, null);
      const app = new Hono().route('/api/reconciliation', createReconciliationRoutes(deps));
      const res = await app.request('/api/reconciliation/run', {
        method: 'POST',
        headers: { cookie: cookieFor(sessions, 'u-admin') },
      });
      assert.equal(res.status, expected, name);
    }
  });

  test('GET status expone la última ronda con métricas y apartados', async () => {
    const { deps, sessions } = makeDeps(fakeTrigger({ status: 'busy' }), LAST_RUN);
    const app = new Hono().route('/api/reconciliation', createReconciliationRoutes(deps));
    const res = await app.request('/api/reconciliation/status', {
      headers: { cookie: cookieFor(sessions, 'u-admin') },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      running: false,
      lastRun: {
        runId: 'run-9',
        reason: 'manual',
        status: 'partial',
        startedAt: '2026-12-08T00:00:00.000Z',
        finishedAt: '2026-12-08T00:05:00.000Z',
        shipmentsProcessed: 2,
        shipmentsFailed: 1,
        readingsRecovered: 10,
        alertsRecovered: 3,
        incidentsAffected: 1,
        parkedShipments: ['SP'],
        errors: [{ shipmentId: 'SX', code: 'tive_unavailable' }],
        discrepancies: ['alert:SY:sin-alert-id'],
      },
    });
  });
});
