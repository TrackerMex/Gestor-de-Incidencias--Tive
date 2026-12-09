import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import type { OperatorActionStore } from '@/incidents/domain/operator-action-ports.ts';
import type { OperationsView } from '@/incidents/application/operations-reader.ts';
import { createOperatorRoutes } from './operator.routes.ts';
import type { StoredUser, UserRepository } from '@/auth/domain/auth-ports.ts';

const SECRET = 'test-operations-secret-que-supera-32-chars!!';

const opsView: OperationsView = {
  incident: { id: '11111111-1111-4111-8111-111111111111', status: 'in_progress' },
  attendedBy: { id: 'u-mon', email: 'mon@example.com', role: 'monitorista' },
  sync: {
    operationId: 'op-1',
    targetStatus: 1,
    state: 'retrying',
    nextAttemptAt: '2026-12-07T12:01:00.000Z',
    reasonCode: 'http_500',
    failedJobId: null,
  },
  events: [
    {
      id: '9',
      kind: 'attended',
      occurredAt: '2026-12-07T12:00:00.000Z',
      actor: { id: 'u-mon', email: 'mon@example.com', role: 'monitorista' },
      detail: {},
    },
  ],
  nextCursor: null,
};

const user = (id: string, email: string, role: 'admin' | 'monitorista'): StoredUser => ({
  id,
  email,
  passwordHash: 'hashed:x',
  role,
  createdAt: new Date('2026-12-07T10:00:00.000Z'),
  lastLoginAt: null,
});

const makeDeps = (view: OperationsView | null) => {
  const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });
  const users: StoredUser[] = [
    user('u-admin', 'admin@example.com', 'admin'),
    user('u-mon', 'mon@example.com', 'monitorista'),
  ];
  const store: OperatorActionStore = {
    getIncidentContext: () => Promise.resolve(null),
    applyAttend: () => Promise.reject(new Error('no usado')),
    applyResolve: () => Promise.reject(new Error('no usado')),
    addObservation: () => Promise.reject(new Error('no usado')),
    requeue: () => Promise.reject(new Error('no usado')),
  };
  return {
    deps: {
      store,
      operations: {
        getOperations: (incidentId: string) =>
          Promise.resolve(incidentId === '11111111-1111-4111-8111-111111111111' ? view : null),
      },
      catalog: async () => ({ severity: null, protocolSteps: [], responseTargetMinutes: null, catalogPending: false }),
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
  };
};

const cookieFor = (sessions: HmacSessionService, userId: 'u-admin' | 'u-mon'): string => {
  const role = userId === 'u-admin' ? 'admin' : 'monitorista';
  return `tive_session=${sessions.issue({ id: userId, role }).token}`;
};

/** R1/R12: el detalle operativo exige sesión y muestra estado, sincronización y bitácora. */
describe('R12: GET /api/incidents/:id/operations exige sesión y expone la proyección', () => {
  test('sin sesión → 401; con sesión devuelve estado, sync y eventos', async () => {
    const { deps, sessions } = makeDeps(opsView);
    const app = new Hono().route('/api/incidents', createOperatorRoutes(deps));
    assert.equal((await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/operations')).status, 401);
    const res = await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/operations', {
      headers: { cookie: cookieFor(sessions, 'u-mon') },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body).sort(), ['attendedBy', 'events', 'incident', 'nextCursor', 'sync']);
    const sync = body['sync'] as Record<string, unknown>;
    assert.equal(sync['state'], 'retrying');
    assert.equal(sync['reasonCode'], 'http_500');
    assert.ok(!JSON.stringify(body).includes('password'));
  });

  test('UUID inválido → 400; inexistente → 404', async () => {
    const { deps, sessions } = makeDeps(opsView);
    const app = new Hono().route('/api/incidents', createOperatorRoutes(deps));
    const cookie = cookieFor(sessions, 'u-admin');
    const bad = await app.request('/api/incidents/no-uuid/operations', { headers: { cookie } });
    assert.equal(bad.status, 400);
    const missing = await app.request('/api/incidents/22222222-2222-4222-8222-222222222222/operations', {
      headers: { cookie },
    });
    assert.equal(missing.status, 404);
  });
});
