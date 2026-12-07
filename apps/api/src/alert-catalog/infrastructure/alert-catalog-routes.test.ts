import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import type { StoredUser, UserRepository, PasswordHasher, AuditLogger } from '../../auth/domain/auth-ports.ts';
import { HmacSessionService } from '../../auth/infrastructure/hmac-session-service.ts';
import type { AlertCatalogEntry, AlertCatalogRepository } from '../domain/alert-catalog-ports.ts';
import { createAlertCatalogRoutes, type AlertCatalogRouteDeps } from './alert-catalog.routes.ts';

const SECRET = 'test-catalog-secret-que-supera-32-chars!!';

const entry = (overrides: Partial<AlertCatalogEntry> = {}): AlertCatalogEntry => ({
  id: '00000000-0000-4000-8000-000000000001',
  alertType: 'temperature',
  alertTypeId: null,
  label: 'Temperatura',
  severity: 'critica' as const,
  protocolSteps: ['Paso 1'],
  responseTargetMinutes: 5,
  isDefaultPending: false,
  updatedAt: new Date('2026-12-07T12:00:00.000Z'),
  ...overrides,
});

interface FakeDb {
  entries: AlertCatalogEntry[];
  logs: Array<Record<string, unknown>>;
  users: StoredUser[];
}

const user = (id: string, email: string, role: 'admin' | 'monitorista'): StoredUser => ({
  id,
  email,
  passwordHash: 'hashed:x',
  role,
  createdAt: new Date('2026-12-07T12:00:00.000Z'),
  lastLoginAt: null,
});

const makeDeps = (): { deps: AlertCatalogRouteDeps; db: FakeDb; sessions: HmacSessionService } => {
  const db: FakeDb = {
    entries: [entry()],
    logs: [],
    users: [user('u-admin', 'admin@example.com', 'admin'), user('u-mon', 'mon@example.com', 'monitorista')],
  };
  const sessions = new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 });
  const deps: AlertCatalogRouteDeps = {
    catalog: {
      list: () => Promise.resolve([...db.entries].sort((a, b) => (a.alertType < b.alertType ? -1 : 1))),
      findByAlertType: (alertType: string) => Promise.resolve(db.entries.find((e) => e.alertType === alertType) ?? null),
      findByAlertTypes: (types: string[]) => Promise.resolve(db.entries.filter((e) => types.includes(e.alertType))),
      create: (input) => {
        const created = entry({
          id: `id-${db.entries.length + 1}`,
          alertType: input.alertType,
          alertTypeId: input.alertTypeId ?? null,
          label: input.label,
          severity: input.severity,
          protocolSteps: [...input.protocolSteps],
          responseTargetMinutes: input.responseTargetMinutes,
          isDefaultPending: input.isDefaultPending,
        });
        db.entries.push(created);
        return Promise.resolve(created);
      },
      update: (alertType: string, input) => {
        const found = db.entries.find((e) => e.alertType === alertType);
        if (found === undefined) {
          const created = entry({
            id: `id-${db.entries.length + 1}`,
            alertType,
            label: input.label,
            severity: input.severity,
            protocolSteps: [...input.protocolSteps],
            responseTargetMinutes: input.responseTargetMinutes,
            isDefaultPending: input.isDefaultPending,
          });
          db.entries.push(created);
          return Promise.resolve(created);
        }
        const updated: AlertCatalogEntry = { ...found, ...input, protocolSteps: [...input.protocolSteps] };
        db.entries.splice(db.entries.indexOf(found), 1, updated);
        return Promise.resolve(updated);
      },
      ensureDefaultPending: () => Promise.resolve(),
    } satisfies AlertCatalogRepository,
    audit: {
      log: (logEntry) => {
        db.logs.push({ ...(logEntry as unknown as Record<string, unknown>) });
        return Promise.resolve();
      },
    } satisfies AuditLogger,
    sessions,
    users: {
      findByEmail: (email: string) => Promise.resolve(db.users.find((u) => u.email.toLowerCase() === email) ?? null),
      findById: (id: string) => Promise.resolve(db.users.find((u) => u.id === id) ?? null),
      list: () => Promise.resolve([...db.users]),
      create: () => Promise.reject(new Error('no usado')),
      updateRole: () => Promise.resolve(null),
      touchLastLogin: () => Promise.resolve(),
    } satisfies UserRepository,
  };
  return { deps, db, sessions };
};

const cookieFor = (sessions: HmacSessionService, userId: 'u-admin' | 'u-mon'): string => {
  const role = userId === 'u-admin' ? 'admin' : 'monitorista';
  return `tive_session=${sessions.issue({ id: userId, role }).token}`;
};

/** R5: lectura pública sin sesión; R6: escritura solo admin con 401/403/400/409. */
describe('R5: GET /api/alert-catalog es público y sin secretos', () => {
  test('200 anónimo con el contrato y sin users ni password_hash', async () => {
    const { deps } = makeDeps();
    const app = new Hono().route('/', createAlertCatalogRoutes(deps));
    const res = await app.request('/catalog');
    assert.equal(res.status, 200);
    const body = (await res.json()) as Array<Record<string, unknown>>;
    assert.equal(body.length, 1);
    assert.deepEqual(Object.keys(body[0] as Record<string, unknown>).sort(), [
      'alertType',
      'alertTypeId',
      'id',
      'isDefaultPending',
      'label',
      'protocolSteps',
      'responseTargetMinutes',
      'severity',
      'updatedAt',
    ]);
    const raw = JSON.stringify(body);
    assert.ok(!raw.includes('password') && !raw.includes('users'));
  });
});

describe('R6: POST crea (201, 409 si existe) y PUT edita o crea (200)', () => {
  const payload = { label: 'Humedad', severity: 'relevante', protocolSteps: ['a', 'b'], responseTargetMinutes: 10 };

  test('admin crea una entrada nueva → 201', async () => {
    const { deps, sessions, db } = makeDeps();
    const app = new Hono().route('/', createAlertCatalogRoutes(deps));
    const res = await app.request('/catalog', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieFor(sessions, 'u-admin') },
      body: JSON.stringify({ alertType: 'humidity', ...payload }),
    });
    assert.equal(res.status, 201);
    assert.equal(((await res.json()) as Record<string, unknown>)['alertType'], 'humidity');
    assert.equal(db.logs.filter((l) => l['action'] === 'alert_catalog:create').length, 1);
  });

  test('POST existente → 409; inválido → 400', async () => {
    const { deps, sessions } = makeDeps();
    const app = new Hono().route('/', createAlertCatalogRoutes(deps));
    const dup = await app.request('/catalog', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieFor(sessions, 'u-admin') },
      body: JSON.stringify({ alertType: 'temperature', ...payload }),
    });
    assert.equal(dup.status, 409);
    for (const body of [
      { alertType: 'x', ...payload, severity: 'grave' },
      { alertType: 'x', ...payload, protocolSteps: [] },
      { alertType: 'x', ...payload, protocolSteps: ['  '] },
      { alertType: 'x', ...payload, responseTargetMinutes: 0 },
      { alertType: 'x', ...payload, label: '' },
      { alertType: '', ...payload },
    ]) {
      const bad = await app.request('/catalog', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieFor(sessions, 'u-admin') },
        body: JSON.stringify(body),
      });
      assert.equal(bad.status, 400, JSON.stringify(body));
    }
  });

  test('PUT actualiza (200) y también crea si falta (200)', async () => {
    const { deps, sessions } = makeDeps();
    const app = new Hono().route('/', createAlertCatalogRoutes(deps));
    const updated = await app.request('/catalog/temperature', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: cookieFor(sessions, 'u-admin') },
      body: JSON.stringify(payload),
    });
    assert.equal(updated.status, 200);
    assert.equal(((await updated.json()) as Record<string, unknown>)['severity'], 'relevante');
    const created = await app.request('/catalog/geofence', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: cookieFor(sessions, 'u-admin') },
      body: JSON.stringify(payload),
    });
    assert.equal(created.status, 200);
  });

  test('anónimo → 401 y monitorista → 403 sin modificar', async () => {
    const { deps, sessions, db } = makeDeps();
    const app = new Hono().route('/', createAlertCatalogRoutes(deps));
    const before = db.entries.length;
    const anon = await app.request('/catalog', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ alertType: 'x', ...payload }),
    });
    assert.equal(anon.status, 401);
    const denied = await app.request('/catalog/temperature', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: cookieFor(sessions, 'u-mon') },
      body: JSON.stringify(payload),
    });
    assert.equal(denied.status, 403);
    assert.equal(db.entries.length, before);
    assert.equal(db.logs.length, 0);
  });
});
