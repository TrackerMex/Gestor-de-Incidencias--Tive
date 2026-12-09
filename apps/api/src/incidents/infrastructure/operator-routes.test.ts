import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { createHmac } from 'node:crypto';
import type { StoredUser, UserRepository } from '@/auth/domain/auth-ports.ts';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import type { OperatorActionStore, RequeueCommand } from '@/incidents/domain/operator-action-ports.ts';
import {
  OperatorConflictError,
  OperatorForbiddenError,
  OperatorNotFoundError,
} from '@/incidents/domain/operator-action-errors.ts';
import { createOperatorRoutes, type OperatorRouteDeps } from './operator.routes.ts';

const SECRET = 'test-operator-secret-que-supera-32-chars!!';

interface FakeDb {
  incidents: Map<string, { status: string; shipmentId: string | null; alertId: string | null }>;
  receipts: Map<string, { contentHash: string; receiptId: string }>;
  calls: string[];
}

const user = (id: string, email: string, role: 'admin' | 'monitorista'): StoredUser => ({
  id,
  email,
  passwordHash: 'hashed:x',
  role,
  createdAt: new Date('2026-12-07T10:00:00.000Z'),
  lastLoginAt: null,
});

const makeDeps = (): { deps: OperatorRouteDeps; db: FakeDb; sessions: HmacSessionService } => {
  const db: FakeDb = {
    incidents: new Map([['11111111-1111-4111-8111-111111111111', { status: 'open', shipmentId: 'S1', alertId: 'A1' }]]),
    receipts: new Map(),
    calls: [],
  };
  const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });
  const users: StoredUser[] = [
    user('u-admin', 'admin@example.com', 'admin'),
    user('u-mon', 'mon@example.com', 'monitorista'),
  ];
  const store: OperatorActionStore = {
    getIncidentContext: (id: string) => {
      const row = db.incidents.get(id);
      return Promise.resolve(
        row === undefined
          ? null
          : {
              id,
              status: row.status,
              shipmentId: row.shipmentId,
              alertId: row.alertId,
              alertType: 'temperature',
              raw: {},
            },
      );
    },
    applyAttend: (input) => {
      db.calls.push('applyAttend');
      const row = db.incidents.get(input.incidentId);
      if (row === undefined) throw new OperatorNotFoundError('no existe');
      const key = `${input.incidentId}|${input.actor.userId}|${input.idempotencyKey}`;
      const prior = db.receipts.get(key);
      if (prior !== undefined) {
        if (prior.contentHash !== JSON.stringify(input.content)) throw new OperatorConflictError(row.status);
        return Promise.resolve({
          receiptId: prior.receiptId,
          status: row.status as 'open',
          syncStatus: 'pending' as const,
          syncReason: null,
          jobId: 'job-replay',
          reused: true,
        });
      }
      if (input.expectedStatus !== row.status) throw new OperatorConflictError(row.status);
      row.status = 'in_progress';
      const receiptId = `op-${db.receipts.size + 1}`;
      db.receipts.set(key, { contentHash: JSON.stringify(input.content), receiptId });
      return Promise.resolve({
        receiptId,
        status: 'in_progress' as const,
        syncStatus: 'pending' as const,
        syncReason: null,
        jobId: 'job-1',
        reused: false,
      });
    },
    applyResolve: (input) => {
      db.calls.push('applyResolve');
      const row = db.incidents.get(input.incidentId);
      if (row === undefined) throw new OperatorNotFoundError('no existe');
      const key = `${input.incidentId}|${input.actor.userId}|${input.idempotencyKey}`;
      const prior = db.receipts.get(key);
      if (prior !== undefined) {
        if (prior.contentHash !== JSON.stringify(input)) throw new OperatorConflictError(row.status);
        return Promise.resolve({
          receiptId: prior.receiptId,
          status: row.status as 'resolved',
          syncStatus: 'pending' as const,
          syncReason: null,
          jobId: 'job-replay',
          reused: true,
        });
      }
      row.status = 'resolved';
      const receiptId = `op-r-${db.receipts.size + 1}`;
      db.receipts.set(key, { contentHash: JSON.stringify(input), receiptId });
      return Promise.resolve({
        receiptId,
        status: 'resolved' as const,
        syncStatus: 'pending' as const,
        syncReason: null,
        jobId: 'job-2',
        reused: false,
      });
    },
    addObservation: (input) => {
      db.calls.push('addObservation');
      if (!db.incidents.has(input.incidentId)) throw new OperatorNotFoundError('no existe');
      return Promise.resolve({ receiptId: 'op-o', eventId: '7', occurredAt: new Date('2026-12-07T12:00:00.000Z') });
    },
    requeue: (input: RequeueCommand) => {
      db.calls.push('requeue');
      if (input.actor.role !== 'admin') throw new OperatorForbiddenError('solo admin');
      return Promise.resolve({
        receiptId: 'op-q',
        status: 'resolved' as const,
        syncStatus: 'pending' as const,
        syncReason: null,
        jobId: 'job-q',
        reused: false,
      });
    },
  };
  const deps: OperatorRouteDeps = {
    store,
    operations: {
      getOperations: () => Promise.resolve(null),
    },
    catalog: async () => ({
      severity: 'critica',
      protocolSteps: ['Paso 1'],
      responseTargetMinutes: 5,
      catalogPending: false,
    }),
    sessions,
    users: {
      findByEmail: (email: string) => Promise.resolve(users.find((u) => u.email.toLowerCase() === email) ?? null),
      findById: (id: string) => Promise.resolve(users.find((u) => u.id === id) ?? null),
      list: () => Promise.resolve([...users]),
      create: () => Promise.reject(new Error('no usado')),
      updateRole: () => Promise.resolve(null),
      touchLastLogin: () => Promise.resolve(),
    } satisfies UserRepository,
  };
  return { deps, db, sessions };
};

const tokenFor = (sessions: HmacSessionService, userId: string, role: 'admin' | 'monitorista'): string =>
  `tive_session=${sessions.issue({ id: userId, role }).token}`;

const expiredToken = (secret: string): string => {
  const payload = Buffer.from(JSON.stringify({ sub: 'u-mon', role: 'monitorista', exp: 1 }), 'utf8').toString(
    'base64url',
  );
  const sig = createHmac('sha256', Buffer.from(secret, 'utf8'))
    .update(Buffer.from(payload, 'base64url'))
    .digest('base64url');
  return `tive_session=${payload}.${sig}`;
};

/** R1: la frontera de sesión y permisos protege sin mutar; R6: reenvíos y conflictos. */
describe('R1: requireAuth y permiso protegen las rutas operativas', () => {
  test('sin sesión, firma inválida o expirada → 401 sin tocar el store', async () => {
    const { deps, db } = makeDeps();
    const app = new Hono().route('/api/incidents', createOperatorRoutes(deps));
    const bodies: Array<[string, Record<string, unknown>]> = [
      ['/api/incidents/11111111-1111-4111-8111-111111111111/attend', { expectedStatus: 'open' }],
      ['/api/incidents/11111111-1111-4111-8111-111111111111/observations', { text: 'hola' }],
    ];
    for (const [path, body] of bodies) {
      for (const cookie of [undefined, 'tive_session=aaa.bbb', expiredToken(SECRET)] as const) {
        const res = await app.request(path, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...(cookie === undefined ? {} : { cookie }) },
          body: JSON.stringify({ ...body, idempotencyKey: '22222222-2222-4222-8222-222222222222' }),
        });
        assert.equal(res.status, 401, `${path} ${cookie ?? '(sin cookie)'}`);
      }
    }
    assert.deepEqual(db.calls, []);
  });

  test('monitorista reprogramando → 403 sin mutar; admin continúa', async () => {
    const { deps, sessions, db } = makeDeps();
    const app = new Hono().route('/api/incidents', createOperatorRoutes(deps));
    const key = '33333333-3333-4333-8333-333333333333';
    const denied = await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/sync/requeue', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: tokenFor(sessions, 'u-mon', 'monitorista') },
      body: JSON.stringify({ idempotencyKey: key, failedOperationId: '44444444-4444-4444-8444-444444444444' }),
    });
    assert.equal(denied.status, 403);
    assert.deepEqual(db.calls, []);
    const allowed = await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/sync/requeue', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: tokenFor(sessions, 'u-admin', 'admin') },
      body: JSON.stringify({ idempotencyKey: key, failedOperationId: '44444444-4444-4444-8444-444444444444' }),
    });
    assert.equal(allowed.status, 202);
  });

  test('sin auth configurado → 503 en las cuatro acciones', async () => {
    const { deps } = makeDeps();
    const app = new Hono().route(
      '/api/incidents',
      createOperatorRoutes({
        store: deps.store,
        catalog: deps.catalog,
        operations: { getOperations: () => Promise.resolve(null) },
      }),
    );
    for (const path of [
      '/api/incidents/11111111-1111-4111-8111-111111111111/attend',
      '/api/incidents/11111111-1111-4111-8111-111111111111/resolve',
      '/api/incidents/11111111-1111-4111-8111-111111111111/observations',
      '/api/incidents/11111111-1111-4111-8111-111111111111/sync/requeue',
    ]) {
      const res = await app.request(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      assert.equal(res.status, 503, path);
    }
  });
});

describe('R6: idempotencia y conflictos en Atender', () => {
  test('misma clave y contenido reenvía el resultado sin duplicar', async () => {
    const { deps, sessions } = makeDeps();
    const app = new Hono().route('/api/incidents', createOperatorRoutes(deps));
    const cookie = tokenFor(sessions, 'u-mon', 'monitorista');
    const body = { expectedStatus: 'open', idempotencyKey: '55555555-5555-4555-8555-555555555555' };
    const first = await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/attend', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(body),
    });
    assert.equal(first.status, 202);
    const firstBody = (await first.json()) as Record<string, unknown>;
    const second = await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/attend', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(body),
    });
    assert.equal(second.status, 202);
    assert.equal(((await second.json()) as Record<string, unknown>)['operationId'], firstBody['operationId']);
  });

  test('misma clave con otro contenido → 409 con el estado vigente', async () => {
    const { deps, sessions } = makeDeps();
    const app = new Hono().route('/api/incidents', createOperatorRoutes(deps));
    const cookie = tokenFor(sessions, 'u-mon', 'monitorista');
    const key = '66666666-6666-4666-8666-666666666666';
    await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/attend', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ expectedStatus: 'open', idempotencyKey: key }),
    });
    const res = await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/resolve', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        expectedStatus: 'in_progress',
        outcome: 'false_alarm',
        closingNotes: 'notas',
        idempotencyKey: key,
      }),
    });
    assert.equal(res.status, 409);
    assert.deepEqual(await res.json(), { error: 'conflict', status: 'in_progress' });
  });

  test('estado esperado obsoleto → 409 con el estado vigente', async () => {
    const { deps, sessions } = makeDeps();
    const app = new Hono().route('/api/incidents', createOperatorRoutes(deps));
    const cookie = tokenFor(sessions, 'u-mon', 'monitorista');
    await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/attend', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ expectedStatus: 'open', idempotencyKey: '77777777-7777-4777-8777-777777777777' }),
    });
    const res = await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/attend', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ expectedStatus: 'open', idempotencyKey: '88888888-8888-4888-8888-888888888888' }),
    });
    assert.equal(res.status, 409);
    assert.deepEqual(await res.json(), { error: 'conflict', status: 'in_progress' });
  });
});

describe('R4: acuse inmediato con syncStatus y 200/202 según ejecutabilidad', () => {
  test('202 con pending y operationId sin esperar a Tive', async () => {
    const { deps, sessions } = makeDeps();
    const app = new Hono().route('/api/incidents', createOperatorRoutes(deps));
    const res = await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/attend', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: tokenFor(sessions, 'u-mon', 'monitorista') },
      body: JSON.stringify({ expectedStatus: 'open', idempotencyKey: '88888888-8888-4888-8888-888888888888' }),
    });
    assert.equal(res.status, 202);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body['status'], 'in_progress');
    assert.equal(body['syncStatus'], 'pending');
    assert.ok(typeof body['operationId'] === 'string');
  });

  test('fallo local de escritura → 503 genérico', async () => {
    const { deps, sessions } = makeDeps();
    const failing = {
      ...deps,
      store: {
        ...deps.store,
        applyAttend: () => Promise.reject(new Error('SECRETO-caida-xyz')),
      } as OperatorActionStore,
    };
    const app = new Hono().route('/api/incidents', createOperatorRoutes(failing));
    const res = await app.request('/api/incidents/11111111-1111-4111-8111-111111111111/attend', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: tokenFor(sessions, 'u-mon', 'monitorista') },
      body: JSON.stringify({ expectedStatus: 'open', idempotencyKey: '99999999-9999-4999-8999-999999999999' }),
    });
    assert.equal(res.status, 503);
    assert.equal((await res.text()).includes('SECRETO-caida-xyz'), false);
  });
});
