import { Hono } from 'hono';
import {
  requireAuth,
  requirePermission,
  type AuthContext,
  type RequireAuthDeps,
} from '@/auth/infrastructure/auth.middleware.ts';
import { TiveLiveError, type GetTiveLive } from '@/incidents/application/get-tive-live.use-case.ts';

export interface TiveLiveRouteDeps extends RequireAuthDeps {
  readonly lookup: Pick<GetTiveLive, 'execute'>;
}

const statuses = {
  incident_not_found: 404,
  incident_unavailable: 503,
  tive_link_missing: 409,
  tive_not_configured: 503,
  tive_access_unavailable: 503,
  tive_rate_limited: 429,
  tive_timeout: 504,
  tive_unavailable: 502,
} as const;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const path = '/:id/tive-live';

export function createTiveLiveRoutes(deps?: TiveLiveRouteDeps): Hono<{ Variables: AuthContext }> {
  const app = new Hono<{ Variables: AuthContext }>();
  app.use(path, async (c, next) => {
    c.header('Cache-Control', 'no-store');
    await next();
  });
  if (deps === undefined) {
    return app.get(path, (c) => c.json({ error: 'auth_unavailable' }, 503));
  }
  return app.get(path, requireAuth(deps), requirePermission('tive:read'), async (c) => {
    const actor = c.get('authActor')!;
    const id = c.req.param('id');
    if (!uuid.test(id) || new URL(c.req.url).search !== '') return c.json({ error: 'invalid_request' }, 400);
    try {
      return c.json(await deps.lookup.execute(id, actor.userId, c.req.raw.signal));
    } catch (error) {
      if (!(error instanceof TiveLiveError)) return c.json({ error: 'tive_unavailable' }, 502);
      if (error.retryAfterSeconds !== undefined) c.header('Retry-After', String(error.retryAfterSeconds));
      return c.json({ error: error.code }, statuses[error.code]);
    }
  });
}
