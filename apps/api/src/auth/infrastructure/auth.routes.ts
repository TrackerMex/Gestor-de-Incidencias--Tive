import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import type { AuthUser } from '@/auth/domain/auth-types.ts';
import {
  DuplicateEmailError,
  InvalidCredentialsError,
  InvalidInputError,
  UserNotFoundError,
} from '@/auth/domain/auth-errors.ts';
import type { AuditLogger, PasswordHasher, SessionService, UserRepository } from '@/auth/domain/auth-ports.ts';
import { Login } from '@/auth/application/login.use-case.ts';
import { GetCurrentUser } from '@/auth/application/get-current-user.use-case.ts';
import { ListUsers } from '@/auth/application/list-users.use-case.ts';
import { CreateUser } from '@/auth/application/create-user.use-case.ts';
import { ChangeUserRole } from '@/auth/application/change-user-role.use-case.ts';
import { requireAuth, requirePermission, SESSION_COOKIE, type AuthContext } from './auth.middleware.ts';

export interface AuthRouteDeps {
  readonly users: UserRepository;
  readonly passwords: PasswordHasher;
  readonly sessions: SessionService;
  readonly audit: AuditLogger;
  readonly cookieSecure: boolean;
}

type AppEnv = { Variables: AuthContext };

const toUserJson = (user: AuthUser): Record<string, unknown> => ({
  id: user.id,
  email: user.email,
  role: user.role,
});

/**
 * Sub-aplicación `/api/auth/*` (R2–R7). Los errores internos se traducen a
 * respuestas genéricas sin secretos, firmas ni trazas (R9).
 */
export function createAuthRoutes(deps: AuthRouteDeps): Hono<AppEnv> {
  const login = new Login(deps.users, deps.passwords, deps.sessions);
  const app = new Hono<AppEnv>();

  app.post('/login', async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_request' }, 400);
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return c.json({ error: 'invalid_request' }, 400);
    }
    const { email, password } = body as Record<string, unknown>;
    try {
      const result = await login.execute({ email: email as string, password: password as string });
      setCookie(c, SESSION_COOKIE, result.token, {
        httpOnly: true,
        sameSite: 'Lax',
        path: '/',
        maxAge: result.maxAgeSeconds,
        ...(deps.cookieSecure ? { secure: true } : {}),
      });
      return c.json(toUserJson(result.user), 200);
    } catch (error) {
      if (error instanceof InvalidCredentialsError) return c.json({ error: 'invalid_credentials' }, 401);
      if (error instanceof InvalidInputError) return c.json({ error: 'invalid_request' }, 400);
      return c.json({ error: 'internal_error' }, 500);
    }
  });

  app.post('/logout', (c) => {
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.body(null, 204);
  });

  app.get('/me', requireAuth({ sessions: deps.sessions, users: deps.users }), async (c) => {
    const actor = c.get('authActor');
    if (actor === undefined) return c.json({ error: 'unauthorized' }, 401);
    try {
      const user = await new GetCurrentUser(deps.users).execute(actor.userId);
      return c.json(toUserJson(user), 200);
    } catch {
      return c.json({ error: 'unauthorized' }, 401);
    }
  });

  const manage = requirePermission('users:manage');

  app.get('/users', requireAuth({ sessions: deps.sessions, users: deps.users }), manage, async (c) => {
    try {
      const users = await new ListUsers(deps.users).execute();
      return c.json(users.map(toUserJson), 200);
    } catch {
      return c.json({ error: 'internal_error' }, 500);
    }
  });

  app.post('/users', requireAuth({ sessions: deps.sessions, users: deps.users }), manage, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_request' }, 400);
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return c.json({ error: 'invalid_request' }, 400);
    }
    const actor = c.get('authActor');
    if (actor === undefined) return c.json({ error: 'unauthorized' }, 401);
    const { email, password, role } = body as Record<string, unknown>;
    try {
      const created = await new CreateUser(deps.users, deps.passwords, deps.audit).execute(
        { email: email as string, password: password as string, role: role as 'admin' | 'monitorista' },
        actor.userId,
      );
      return c.json(toUserJson(created), 201);
    } catch (error) {
      if (error instanceof DuplicateEmailError) return c.json({ error: 'email_taken' }, 409);
      if (error instanceof InvalidInputError) return c.json({ error: 'invalid_request' }, 400);
      return c.json({ error: 'internal_error' }, 500);
    }
  });

  app.patch('/users/:id/role', requireAuth({ sessions: deps.sessions, users: deps.users }), manage, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_request' }, 400);
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return c.json({ error: 'invalid_request' }, 400);
    }
    const actor = c.get('authActor');
    if (actor === undefined) return c.json({ error: 'unauthorized' }, 401);
    const { role } = body as Record<string, unknown>;
    try {
      const updated = await new ChangeUserRole(deps.users, deps.audit).execute(
        { userId: c.req.param('id'), role: role as 'admin' | 'monitorista' },
        actor.userId,
      );
      return c.json(toUserJson(updated), 200);
    } catch (error) {
      if (error instanceof UserNotFoundError) return c.json({ error: 'user_not_found' }, 404);
      if (error instanceof InvalidInputError) return c.json({ error: 'invalid_request' }, 400);
      return c.json({ error: 'internal_error' }, 500);
    }
  });

  return app;
}

/** Respuesta 503 cuando AUTH_SESSION_SECRET falta (R8): el tablero sigue en pie. */
export function createDisabledAuthRoutes(): Hono {
  return new Hono().all('/*', (c) => c.json({ error: 'auth_unavailable' }, 503));
}
