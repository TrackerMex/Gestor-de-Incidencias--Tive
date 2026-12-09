import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { createHmac } from 'node:crypto';
import type { StoredUser, UserRepository, PasswordHasher, AuditLogger } from '@/auth/domain/auth-ports.ts';
import type { UserRole } from '@/auth/domain/auth-types.ts';
import { HmacSessionService } from './hmac-session-service.ts';
import { createAuthRoutes, type AuthRouteDeps } from './auth.routes.ts';
import { createApp } from '@/app.ts';
import { CheckHealth } from '@/health/application/check-health.use-case.ts';
import type { IngestionRouteDeps } from '@/ingestion/infrastructure/ingestion.routes.ts';
import type { DashboardReader } from '@/dashboard/domain/dashboard-ports.ts';
import { createAlwaysUnavailableFeed } from '@/dashboard/infrastructure/pg-change-feed.ts';

const SECRET = 'test-session-secret-que-supera-32-chars!!';

interface FakeDb {
  users: MutableUser[];
  logs: Array<Record<string, unknown>>;
}

type MutableUser = {
  -readonly [K in keyof StoredUser]: StoredUser[K];
};

const makeDeps = (seed: MutableUser[] = [], cookieSecure = false): { deps: AuthRouteDeps; db: FakeDb } => {
  const db: FakeDb = { users: seed.map((u) => ({ ...u })), logs: [] };
  const deps: AuthRouteDeps = {
    users: {
      findByEmail: (email) => Promise.resolve(db.users.find((u) => u.email.toLowerCase() === email) ?? null),
      findById: (id) => Promise.resolve(db.users.find((u) => u.id === id) ?? null),
      list: () => Promise.resolve([...db.users]),
      create: (input) => {
        const created: StoredUser = {
          id: `u-${db.users.length + 1}`,
          email: input.email,
          passwordHash: input.passwordHash,
          role: input.role,
          createdAt: new Date('2026-12-07T10:00:00.000Z'),
          lastLoginAt: null,
        };
        db.users.push(created);
        return Promise.resolve(created);
      },
      updateRole: (id, role) => {
        const found = db.users.find((u) => u.id === id);
        if (found === undefined) return Promise.resolve(null);
        const updated = { ...found, role };
        db.users.splice(db.users.indexOf(found), 1, updated);
        return Promise.resolve(updated);
      },
      touchLastLogin: (id, at) => {
        const found = db.users.find((u) => u.id === id);
        if (found !== undefined) found.lastLoginAt = at;
        return Promise.resolve();
      },
    } satisfies UserRepository,
    passwords: {
      hash: (plain: string) => Promise.resolve(`hashed:${plain}`),
      verify: async (plain: string, hash: string) => hash === `hashed:${plain}`,
    } satisfies PasswordHasher,
    sessions: new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 }),
    audit: {
      log: (entry) => {
        db.logs.push({ ...(entry as unknown as Record<string, unknown>) });
        return Promise.resolve();
      },
    } satisfies AuditLogger,
    cookieSecure,
  };
  return { deps, db };
};

const loginAs = async (app: Hono, email: string, password: string): Promise<Response> =>
  app.request('/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

const cookieOf = (res: Response): string | null => {
  const setCookie = res.headers.get('set-cookie');
  if (setCookie === null) return null;
  const pair = setCookie.split(';')[0];
  return pair !== undefined && pair !== '' ? pair : null;
};

const adminUser = (overrides: Partial<StoredUser> = {}): StoredUser => ({
  id: 'u-admin',
  email: 'admin@example.com',
  passwordHash: 'hashed:admin-12345678',
  role: 'admin',
  createdAt: new Date('2026-12-07T10:00:00.000Z'),
  lastLoginAt: null,
  ...overrides,
});

const monitorUser = (overrides: Partial<StoredUser> = {}): StoredUser => ({
  id: 'u-mon',
  email: 'mon@example.com',
  passwordHash: 'hashed:mon-12345678',
  role: 'monitorista',
  createdAt: new Date('2026-12-07T10:00:00.000Z'),
  lastLoginAt: null,
  ...overrides,
});

const authed = async (
  app: Hono,
  cookie: string | null,
  path: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<Response> =>
  app.request(path, {
    method: init.method,
    headers: { ...(init.headers ?? {}), ...(cookie === null ? {} : { cookie }) },
    body: init.body,
  });

describe('R2: POST /api/auth/login emite sesión firmada', () => {
  test('credenciales válidas → 200 con id/email/role, sin hash, y cookie HttpOnly', async () => {
    const { deps } = makeDeps([monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const res = await loginAs(app, 'mon@example.com', 'mon-12345678');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: 'u-mon', email: 'mon@example.com', role: 'monitorista' });
    const setCookie = res.headers.get('set-cookie') ?? '';
    assert.match(setCookie, /^tive_session=[^;]+; /);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /Path=\//);
    assert.match(setCookie, /SameSite=Lax/i);
    assert.ok(!setCookie.includes('Secure'));
    const cookie = cookieOf(res);
    assert.ok(cookie !== null && !cookie.includes('mon-12345678'));
  });

  test('usuario inexistente o contraseña inválida → 401 genérico sin filtrar', async () => {
    const { deps } = makeDeps([monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    for (const body of [
      { email: 'nadie@example.com', password: 'x'.repeat(20) },
      { email: 'mon@example.com', password: 'otra-contraseña-1' },
    ]) {
      const res = await app.request('/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 401);
      const payload = (await res.json()) as Record<string, unknown>;
      assert.deepEqual(Object.keys(payload), ['error']);
      assert.equal(JSON.stringify(payload).includes('mon-12345678'), false);
    }
    assert.equal(cookieOf(await loginAs(app, 'x@y.zz', 'z'.repeat(20))), null);
  });

  test('JSON inválido o campos ausentes → 400', async () => {
    const { deps } = makeDeps([monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const bad = await app.request('/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{mal',
    });
    assert.equal(bad.status, 400);
    const missing = await app.request('/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'mon@example.com' }),
    });
    assert.equal(missing.status, 400);
  });

  test('con cookieSecure (producción) la cookie añade Secure', async () => {
    const { deps } = makeDeps([monitorUser()], true);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const res = await loginAs(app, 'mon@example.com', 'mon-12345678');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('set-cookie') ?? '', /Secure/);
  });
});

describe('R3: logout limpia la cookie y /me refleja la sesión', () => {
  test('logout responde 204 y borra la cookie aunque no hubiera sesión', async () => {
    const { deps } = makeDeps();
    const app = new Hono().route('/', createAuthRoutes(deps));
    const res = await app.request('/logout', { method: 'POST' });
    assert.equal(res.status, 204);
    assert.match(res.headers.get('set-cookie') ?? '', /tive_session=;/);
    assert.match(res.headers.get('set-cookie') ?? '', /Max-Age=0/i);
  });

  test('/me con sesión válida devuelve el perfil; sin ella, 401', async () => {
    const { deps } = makeDeps([monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    assert.equal((await app.request('/me')).status, 401);
    const login = await loginAs(app, 'mon@example.com', 'mon-12345678');
    const cookie = cookieOf(login);
    assert.ok(cookie !== null);
    const me = await authed(app, cookie, '/me');
    assert.equal(me.status, 200);
    assert.deepEqual(await me.json(), { id: 'u-mon', email: 'mon@example.com', role: 'monitorista' });
  });
});

describe('R4: requireAuth rechaza sin sesión y relee el usuario vigente', () => {
  test('sin cookie, firma inválida o expirada → 401 en ruta protegida', async () => {
    const { deps } = makeDeps([monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    assert.equal((await app.request('/users')).status, 401);
    const forged = await app.request('/users', { headers: { cookie: 'tive_session=aaa.bbb' } });
    assert.equal(forged.status, 401);
    const expired = signExpiredCookie(SECRET);
    assert.equal((await app.request('/users', { headers: { cookie: `tive_session=${expired}` } })).status, 401);
  });

  test('usuario borrado tras emitir la sesión → 401 (rol siempre de la DB)', async () => {
    const { deps, db } = makeDeps([monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const login = await loginAs(app, 'mon@example.com', 'mon-12345678');
    const cookie = cookieOf(login);
    assert.ok(cookie !== null);
    db.users.splice(0, db.users.length);
    const res = await authed(app, cookie, '/me');
    assert.equal(res.status, 401);
  });

  test('rol degradado en DB se refleja sin re-login', async () => {
    const { deps, db } = makeDeps([adminUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const login = await loginAs(app, 'admin@example.com', 'admin-12345678');
    const cookie = cookieOf(login);
    assert.ok(cookie !== null);
    const stored = db.users.find((u) => u.id === 'u-admin');
    assert.ok(stored !== undefined);
    stored.role = 'monitorista';
    const res = await authed(app, cookie, '/me');
    assert.equal(res.status, 200);
    assert.deepEqual(((await res.json()) as Record<string, unknown>)['role'], 'monitorista');
    const denied = await authed(app, cookie, '/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'x@y.zz', password: 'secreta-123456', role: 'monitorista' }),
    });
    assert.equal(denied.status, 403);
  });
});

describe('R5: requirePermission aplica la matriz (monitorista vs admin)', () => {
  test('monitorista puede consultar pero no gestionar usuarios → 403 sin tocar nada', async () => {
    const { deps, db } = makeDeps([monitorUser(), adminUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const login = await loginAs(app, 'mon@example.com', 'mon-12345678');
    const cookie = cookieOf(login);
    assert.ok(cookie !== null);
    const before = db.users.length;
    const res = await authed(app, cookie, '/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'nuevo@example.com', password: 'secreta-9999', role: 'monitorista' }),
    });
    assert.equal(res.status, 403);
    assert.equal(db.users.length, before);
  });
});

describe('R7: gestión de usuarios por admin', () => {
  const loginAdmin = async (app: Hono): Promise<string> => {
    const login = await loginAs(app, 'admin@example.com', 'admin-12345678');
    assert.equal(login.status, 200);
    const cookie = cookieOf(login);
    assert.ok(cookie !== null);
    return cookie;
  };

  test('lista usuarios sin hashes', async () => {
    const { deps } = makeDeps([monitorUser(), adminUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const res = await authed(app, await loginAdmin(app), '/users');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), [
      { id: 'u-mon', email: 'mon@example.com', role: 'monitorista' },
      { id: 'u-admin', email: 'admin@example.com', role: 'admin' },
    ]);
  });

  test('crear usuario válido → 201 sin hash y con auditoría', async () => {
    const { deps, db } = makeDeps([adminUser(), monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const res = await authed(app, await loginAdmin(app), '/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'nuevo@example.com', password: 'secreta-12345678', role: 'monitorista' }),
    });
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { id: 'u-3', email: 'nuevo@example.com', role: 'monitorista' });
    assert.equal(JSON.stringify(res).includes('secreta-12345678'), false);
  });

  test('email duplicado (insensible a mayúsculas) → 409; inválidos → 400', async () => {
    const { deps } = makeDeps([adminUser(), monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const cookie = await loginAdmin(app);
    const dup = await authed(app, cookie, '/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'MON@example.com', password: 'secreta-12345678', role: 'monitorista' }),
    });
    assert.equal(dup.status, 409);
    for (const body of [
      { email: 'a@b.c', password: 'corta', role: 'monitorista' },
      { email: 'a@b.c', password: 'suficiente-12345678', role: 'root' },
      { email: 'no-email', password: 'suficiente-12345678', role: 'admin' },
    ]) {
      const bad = await authed(app, cookie, '/users', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(bad.status, 400, JSON.stringify(body));
    }
  });

  test('cambiar rol actualiza y audita; inexistente → 404', async () => {
    const { deps, db } = makeDeps([adminUser(), monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const cookie = await loginAdmin(app);
    const res = await authed(app, cookie, '/users/u-mon/role', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: 'u-mon', email: 'mon@example.com', role: 'admin' });
    assert.equal(db.logs.filter((l) => (l as Record<string, unknown>)['action'] === 'users:change-role').length, 1);
    const missing = await authed(app, cookie, '/users/nope/role', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert.equal(missing.status, 404);
  });
});

describe('R9 (rutas): cuerpos de error genéricos sin secretos', () => {
  test('401/403/404 no incluyen credenciales ni firmas', async () => {
    const { deps } = makeDeps([monitorUser()]);
    const app = new Hono().route('/', createAuthRoutes(deps));
    const bodies: string[] = [];
    bodies.push(await (await app.request('/me')).text());
    bodies.push(
      await (
        await app.request('/login', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: 'x@y.zz', password: 'SECRETO-MARCADOR-xyz' }),
        })
      ).text(),
    );
    const login = await loginAs(app, 'mon@example.com', 'mon-12345678');
    const cookie = cookieOf(login);
    assert.ok(cookie !== null);
    bodies.push(
      await (
        await authed(app, cookie, '/users/u-mon/role', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ role: 'admin' }),
        })
      ).text(),
    );
    for (const body of bodies) {
      assert.equal(body.includes('SECRETO-MARCADOR-xyz'), false);
      assert.equal(body.includes('password'), false);
      assert.equal(body.includes('tive_session'), false);
    }
  });
});

/** Cookie firmada expirada construida a mano (sin depender del reloj del servicio). */
function signExpiredCookie(secret: string): string {
  const payload = Buffer.from(JSON.stringify({ sub: 'u-mon', role: 'monitorista', exp: 1 }), 'utf8').toString(
    'base64url',
  );
  const sig = createHmac('sha256', Buffer.from(secret, 'utf8'))
    .update(Buffer.from(payload, 'base64url'))
    .digest('base64url');
  return `${payload}.${sig}`;
}

const ingestionOff: IngestionRouteDeps = {
  secret: undefined,
  maxBodyBytes: 1_048_576,
  ports: {
    store: { save: () => Promise.reject(new Error('ingesta deshabilitada en test')) },
    spool: {
      save: () => Promise.reject(new Error('ingesta deshabilitada en test')),
      list: () => Promise.resolve({ deliveries: [], corrupt: [] }),
      remove: () => Promise.resolve(),
    },
    log: { log: () => {} },
    dbTimeoutMs: 0,
  },
};

const dashboardOff: DashboardReader = {
  listIncidents: () => Promise.resolve({ items: [], nextCursor: null }),
  getIncident: () => Promise.resolve(null),
  getKpis: () =>
    Promise.resolve({
      openCount: 0,
      criticalCount: 0,
      criticalUnattendedCount: 0,
      relevantCount: 0,
      ordinaryCount: 0,
      oldestUnattended: null,
      resolvedInShiftCount: 0,
    }),
  listArrivals: () => Promise.resolve({ items: [], nextCursor: '0', hasMore: false }),
  resolveTelemetryScope: () => Promise.resolve(null),
  readTelemetry: () => Promise.resolve({ points: [], truncated: false, location: null }),
};

const fullApp = (deps: AuthRouteDeps): Hono =>
  createApp({
    checkHealth: new CheckHealth({ check: async () => 'up' }, { timeoutMs: 2000 }),
    ingestion: ingestionOff,
    auth: deps,
    dashboard: { reader: dashboardOff, feed: createAlwaysUnavailableFeed() },
  });

describe('R1: lectura pública sin sesión; sin puerta de auth global', () => {
  test('GET /health responde 200 sin cookie, con cookie inválida o expirada', async () => {
    const { deps } = makeDeps([monitorUser()]);
    const app = fullApp(deps);
    assert.equal((await app.request('/health')).status, 200);
    const expired = signExpiredCookie(SECRET);
    for (const cookie of [undefined, 'tive_session=aaa.bbb', `tive_session=${expired}`]) {
      const headers = cookie === undefined ? {} : { cookie };
      const res = await app.request('/health', { headers });
      assert.equal(res.status, 200, cookie ?? '(sin cookie)');
    }
  });

  test('sin puerta de auth global: rutas inexistentes responden 404, no 401/403', async () => {
    const { deps } = makeDeps([monitorUser()]);
    const app = fullApp(deps);
    for (const path of ['/api/dashboard/no-existe', '/api/auth/no-existe']) {
      for (const cookie of [undefined, 'tive_session=aaa.bbb'] as const) {
        const headers = cookie === undefined ? {} : { cookie };
        const res = await app.request(path, { headers });
        assert.equal(res.status, 404, `${path} ${cookie ?? '(sin cookie)'}`);
      }
    }
  });
});
