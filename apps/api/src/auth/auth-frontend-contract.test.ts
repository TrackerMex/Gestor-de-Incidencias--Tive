import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import type { StoredUser, UserRepository, PasswordHasher, AuditLogger } from './domain/auth-ports.ts';
import { HmacSessionService } from './infrastructure/hmac-session-service.ts';
import { createAuthRoutes, type AuthRouteDeps } from './infrastructure/auth.routes.ts';

const SECRET = 'r11-contrato-backend-que-supera-32-chars!!';

const makeDeps = (seed: StoredUser[]): AuthRouteDeps => {
  const users: StoredUser[] = [...seed];
  const logs: unknown[] = [];
  return {
    users: {
      findByEmail: (email: string) => Promise.resolve(users.find((u) => u.email.toLowerCase() === email) ?? null),
      findById: (id: string) => Promise.resolve(users.find((u) => u.id === id) ?? null),
      list: () => Promise.resolve([...users]),
      create: (input) => {
        const created: StoredUser = {
          id: `u-${users.length + 1}`,
          email: input.email,
          passwordHash: input.passwordHash,
          role: input.role,
          createdAt: new Date('2026-12-07T10:00:00.000Z'),
          lastLoginAt: null,
        };
        users.push(created);
        return Promise.resolve(created);
      },
      updateRole: (id: string, role) => {
        const found = users.find((u) => u.id === id);
        if (found === undefined) return Promise.resolve(null);
        const updated: StoredUser = { ...found, role };
        users.splice(users.indexOf(found), 1, updated);
        return Promise.resolve(updated);
      },
      touchLastLogin: () => Promise.resolve(),
    } satisfies UserRepository,
    passwords: {
      hash: (plain: string) => Promise.resolve(`hashed:${plain}`),
      verify: async (plain: string, hash: string) => hash === `hashed:${plain}`,
    } satisfies PasswordHasher,
    sessions: new HmacSessionService({ secret: SECRET, ttlSeconds: 3600 }),
    audit: {
      log: (entry) => {
        logs.push(entry);
        return Promise.resolve();
      },
    } satisfies AuditLogger,
    cookieSecure: false,
  };
};

const seed = (): StoredUser[] => [
  {
    id: 'u-admin',
    email: 'admin@example.com',
    passwordHash: 'hashed:admin-12345678',
    role: 'admin',
    createdAt: new Date('2026-12-07T10:00:00.000Z'),
    lastLoginAt: null,
  },
];

/**
 * R11 (backend, #9): contrato HTTP que consumirá la SPA tras #11
 * (`POST /login` → `GET /me` → `POST /logout` → `GET /me` 401, y guardias
 * `401` sin sesión / `403` sin permiso). El test Playwright sobre `apps/web/`
 * queda diferido a #11 `web-dashboard` (no existe `apps/web/` en #9).
 */
describe('R11: contrato backend para la SPA (login, sesión y guardias 401/403)', () => {
  test('flujo SPA: login 200 → me 200 → logout 204 → me 401', async () => {
    const app = new Hono().route('/', createAuthRoutes(makeDeps(seed())));
    const login = await app.request('/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'admin-12345678' }),
    });
    assert.equal(login.status, 200);
    assert.deepEqual(await login.json(), { id: 'u-admin', email: 'admin@example.com', role: 'admin' });
    const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] as string;
    assert.ok(cookie.startsWith('tive_session='));

    const me = await app.request('/me', { headers: { cookie } });
    assert.equal(me.status, 200);

    const logout = await app.request('/logout', { method: 'POST', headers: { cookie } });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get('set-cookie') ?? '', /Max-Age=0/i);

    // Sin cookie la SPA debe redirigir al login (401).
    assert.equal((await app.request('/me')).status, 401);
  });

  test('guardias: sin sesión 401 y monitorista ante admin 403', async () => {
    const app = new Hono().route(
      '/',
      createAuthRoutes(
        makeDeps([
          ...seed(),
          {
            id: 'u-mon',
            email: 'mon@example.com',
            passwordHash: 'hashed:mon-12345678',
            role: 'monitorista',
            createdAt: new Date('2026-12-07T10:00:00.000Z'),
            lastLoginAt: null,
          },
        ]),
      ),
    );
    // Sin sesión la SPA redirige al login.
    assert.equal((await app.request('/users')).status, 401);
    const login = await app.request('/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'mon@example.com', password: 'mon-12345678' }),
    });
    const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] as string;
    // Con sesión pero sin permiso la SPA muestra aviso (403) sin ejecutar nada.
    const denied = await app.request('/users', { headers: { cookie } });
    assert.equal(denied.status, 403);
  });
});
