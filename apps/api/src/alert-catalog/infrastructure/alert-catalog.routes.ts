import { Hono, type Context, type MiddlewareHandler } from 'hono';
import type { AlertCatalogEntry } from '@/alert-catalog/domain/alert-catalog-types.ts';
import { DuplicateCatalogEntryError, InvalidCatalogEntryError } from '@/alert-catalog/domain/alert-catalog-errors.ts';
import type { AlertCatalogRepository } from '@/alert-catalog/domain/alert-catalog-ports.ts';
import type { AuditLogger, SessionService, UserRepository } from '@/auth/domain/auth-ports.ts';
import { ListAlertCatalog } from '@/alert-catalog/application/list-alert-catalog.use-case.ts';
import { UpsertAlertCatalogEntry } from '@/alert-catalog/application/upsert-alert-catalog.use-case.ts';
import { requireAuth, requirePermission, type AuthContext } from '@/auth/infrastructure/auth.middleware.ts';

export interface AlertCatalogRouteDeps {
  readonly catalog: AlertCatalogRepository;
  readonly audit: AuditLogger;
  /** Sin sesiones/usuarios (falta AUTH_SESSION_SECRET) la escritura responde 503 (R8 de #9). */
  readonly sessions?: SessionService | undefined;
  readonly users?: UserRepository | undefined;
}

type AppEnv = { Variables: AuthContext };

const toCatalogJson = (entry: AlertCatalogEntry): Record<string, unknown> => ({
  id: entry.id,
  alertType: entry.alertType,
  alertTypeId: entry.alertTypeId,
  label: entry.label,
  severity: entry.severity,
  protocolSteps: [...entry.protocolSteps],
  responseTargetMinutes: entry.responseTargetMinutes,
  isDefaultPending: entry.isDefaultPending,
  updatedAt: entry.updatedAt.toISOString(),
});

const readJsonBody = async (c: { req: { json(): Promise<unknown> } }): Promise<Record<string, unknown> | null> => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return null;
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
};

/**
 * `GET /api/alert-catalog` público (R5); `POST/PUT` solo `admin`
 * (`catalog:manage`, R6) con auditoría en `audit_log` (R7).
 * Errores genéricos sin secretos ni hashes de credenciales (R10).
 */
export function createAlertCatalogRoutes(deps: AlertCatalogRouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const manage = requirePermission('catalog:manage');
  const unavailable: MiddlewareHandler<AppEnv> = async (c) => c.json({ error: 'auth_unavailable' }, 503);

  app.get('/', async (c) => {
    try {
      const entries = await new ListAlertCatalog(deps.catalog).execute();
      return c.json(entries.map(toCatalogJson), 200);
    } catch {
      return c.json({ error: 'internal_error' }, 500);
    }
  });

  const postHandler = async (c: Context<AppEnv>): Promise<Response> => {
    const body = await readJsonBody(c);
    if (body === null) return c.json({ error: 'invalid_request' }, 400);
    const actor = c.get('authActor');
    if (actor === undefined) return c.json({ error: 'unauthorized' }, 401);
    const rawType = body['alertType'];
    if (typeof rawType === 'string') {
      const existing = await deps.catalog.findByAlertType(rawType).catch(() => null);
      if (existing !== null) return c.json({ error: 'alert_type_taken' }, 409);
    }
    try {
      const result = await new UpsertAlertCatalogEntry(deps.catalog, deps.audit).execute(
        {
          alertType: body['alertType'] as string,
          label: body['label'] as string,
          severity: body['severity'] as string,
          protocolSteps: body['protocolSteps'] as string[],
          responseTargetMinutes: body['responseTargetMinutes'] as number,
        },
        actor.userId,
      );
      return c.json(toCatalogJson(result.entry), 201);
    } catch (error) {
      if (error instanceof DuplicateCatalogEntryError) return c.json({ error: 'alert_type_taken' }, 409);
      if (error instanceof InvalidCatalogEntryError) return c.json({ error: 'invalid_request' }, 400);
      return c.json({ error: 'internal_error' }, 500);
    }
  };

  const putHandler = async (c: Context<AppEnv>): Promise<Response> => {
    const body = await readJsonBody(c);
    if (body === null) return c.json({ error: 'invalid_request' }, 400);
    const actor = c.get('authActor');
    if (actor === undefined) return c.json({ error: 'unauthorized' }, 401);
    const pathAlertType = c.req.param('alertType');
    if (pathAlertType === undefined || pathAlertType === '') return c.json({ error: 'invalid_request' }, 400);
    try {
      const result = await new UpsertAlertCatalogEntry(deps.catalog, deps.audit).execute(
        {
          alertType: pathAlertType,
          label: body['label'] as string,
          severity: body['severity'] as string,
          protocolSteps: body['protocolSteps'] as string[],
          responseTargetMinutes: body['responseTargetMinutes'] as number,
        },
        actor.userId,
      );
      return c.json(toCatalogJson(result.entry), 200);
    } catch (error) {
      if (error instanceof DuplicateCatalogEntryError) return c.json({ error: 'alert_type_taken' }, 409);
      if (error instanceof InvalidCatalogEntryError) return c.json({ error: 'invalid_request' }, 400);
      return c.json({ error: 'internal_error' }, 500);
    }
  };

  if (deps.sessions === undefined || deps.users === undefined) {
    app.post('/', unavailable);
    app.put('/:alertType', unavailable);
    return app;
  }
  const guard = { sessions: deps.sessions, users: deps.users };
  app.post('/', requireAuth(guard), manage, postHandler);
  app.put('/:alertType', requireAuth(guard), manage, putHandler);
  return app;
}
