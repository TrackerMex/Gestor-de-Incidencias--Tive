import { Hono } from 'hono';
import type { AuditLogReader } from '@/auth/domain/audit-log.ts';
import { InvalidAuditQuery, listAuditLog } from '@/auth/application/list-audit-log.use-case.ts';
import { requireAuth, requirePermission, type AuthContext, type RequireAuthDeps } from './auth.middleware.ts';

export interface AuditLogRouteDeps extends RequireAuthDeps {
  readonly reader: AuditLogReader;
}

export function createAuditLogRoutes(deps?: AuditLogRouteDeps): Hono<{ Variables: AuthContext }> {
  const app = new Hono<{ Variables: AuthContext }>();
  app.use('/', async (c, next) => {
    c.header('Cache-Control', 'no-store');
    await next();
  });
  if (deps === undefined) {
    return app.get('/', (c) => c.json({ error: 'auth_unavailable' }, 503));
  }
  return app.get('/', requireAuth(deps), requirePermission('audit:read'), async (c) => {
    try {
      return c.json(await listAuditLog(deps.reader, c.req.query()));
    } catch (error) {
      if (error instanceof InvalidAuditQuery) return c.json({ error: 'invalid_request' }, 400);
      return c.json({ error: 'audit_unavailable' }, 503);
    }
  });
}
