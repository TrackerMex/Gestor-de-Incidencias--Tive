import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import type { AuthActor, Permission } from '@/auth/domain/auth-types.ts';
import type { SessionService, UserRepository } from '@/auth/domain/auth-ports.ts';
import { hasPermission } from '@/auth/application/permissions.ts';

export const SESSION_COOKIE = 'tive_session';

export interface AuthContext {
  authActor?: AuthActor;
}

export interface RequireAuthDeps {
  sessions: SessionService;
  users: UserRepository;
}

/**
 * Exige sesión válida: verifica la firma y expiración de la cookie y relee
 * el usuario en `users` por `sub` en cada petición (rol vigente; 401 si ya
 * no existe). Ante fallo de infraestructura responde 503 genérico.
 */
export function requireAuth(deps: RequireAuthDeps): MiddlewareHandler<{ Variables: AuthContext }> {
  return async (c, next) => {
    let token: string | undefined;
    try {
      token = getCookie(c, SESSION_COOKIE);
    } catch {
      token = undefined;
    }
    if (token === undefined || token === '') {
      return c.json({ error: 'unauthorized' }, 401);
    }
    let claims: { sub: string; role: string } | null;
    try {
      claims = deps.sessions.verify(token);
    } catch {
      return c.json({ error: 'unauthorized' }, 401);
    }
    if (claims === null) {
      return c.json({ error: 'unauthorized' }, 401);
    }
    let stored;
    try {
      stored = await deps.users.findById(claims.sub);
    } catch {
      return c.json({ error: 'auth_unavailable' }, 503);
    }
    if (stored === null) {
      return c.json({ error: 'unauthorized' }, 401);
    }
    c.set('authActor', { userId: stored.id, role: stored.role });
    await next();
  };
}

/**
 * Exige el permiso indicado según la matriz de roles (H2).
 * Sin actor (ruta sin `requireAuth` previo) responde 401; sin permiso, 403.
 */
export function requirePermission(permission: Permission): MiddlewareHandler<{ Variables: AuthContext }> {
  return async (c, next) => {
    const actor = c.get('authActor');
    if (actor === undefined) {
      return c.json({ error: 'unauthorized' }, 401);
    }
    if (!hasPermission(actor.role, permission)) {
      return c.json({ error: 'forbidden' }, 403);
    }
    await next();
  };
}
