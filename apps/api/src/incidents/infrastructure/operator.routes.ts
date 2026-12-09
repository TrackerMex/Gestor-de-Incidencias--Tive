import { Hono, type Context } from 'hono';
import type { AuthActor } from '@/auth/domain/auth-types.ts';
import { GetCurrentUser } from '@/auth/application/get-current-user.use-case.ts';
import type { OperatorActionStore } from '@/incidents/domain/operator-action-ports.ts';
import type { OperationsReader } from '@/incidents/application/operations-reader.ts';
import type { CatalogResolver } from '@/incidents/domain/operator-action-ports.ts';
import {
  InvalidOperatorInputError,
  OperatorConflictError,
  OperatorForbiddenError,
  OperatorNotFoundError,
} from '@/incidents/domain/operator-action-errors.ts';
import { AttendIncident } from '@/incidents/application/attend-incident.use-case.ts';
import { ResolveIncident } from '@/incidents/application/resolve-incident.use-case.ts';
import { AddObservation } from '@/incidents/application/add-observation.use-case.ts';
import { RequeueSync } from '@/incidents/application/requeue-sync.use-case.ts';
import { GetOperations } from '@/incidents/application/get-operations.use-case.ts';
import { requireAuth, requirePermission, type AuthContext } from '@/auth/infrastructure/auth.middleware.ts';
import type { SessionService, UserRepository } from '@/auth/domain/auth-ports.ts';

export interface OperatorRouteDeps {
  readonly store: OperatorActionStore;
  readonly operations: OperationsReader;
  readonly catalog: CatalogResolver;
  /** Sin sesiones/usuarios (auth deshabilitada) toda la API operativa responde 503. */
  readonly sessions?: SessionService | undefined;
  readonly users?: UserRepository | undefined;
}

type AppEnv = { Variables: AuthContext };

const okActor = async (
  c: Context<AppEnv>,
  users: UserRepository,
): Promise<{ actor: AuthActor; email: string } | null> => {
  const context = c.get('authActor');
  if (context === undefined) return null;
  try {
    const me = await new GetCurrentUser(users).execute(context.userId);
    return { actor: { userId: me.id, role: me.role }, email: me.email };
  } catch {
    return null;
  }
};

const readJson = async (c: Context<AppEnv>): Promise<({ idempotencyKey: string } & Record<string, unknown>) | null> => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return null;
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return null;
  const key = (body as Record<string, unknown>)['idempotencyKey'];
  if (typeof key !== 'string' || key === '') return null;
  return body as { idempotencyKey: string; [k: string]: unknown };
};

/**
 * Acciones humanas sobre incidencias (R1–R8, R13, R16): sesión + `tive:alert:write`
 * salvo reprogramación (solo `admin`). Sin red de Tive en el camino de respuesta.
 */
export function createOperatorRoutes(deps: OperatorRouteDeps): Hono<AppEnv> {
  const { sessions, users } = deps;
  if (sessions === undefined || users === undefined) {
    return createDisabledOperatorRoutes();
  }
  const app = new Hono<AppEnv>();
  const guard = { sessions, users };
  const authed = requireAuth(guard);
  const mayOperate = requirePermission('tive:alert:write');

  const attend = new AttendIncident(deps.store, () => new Date());
  const resolve = new ResolveIncident(deps.store, deps.catalog, () => new Date());
  const observe = new AddObservation(deps.store, () => new Date());
  const requeue = new RequeueSync(deps.store, () => new Date());
  const operations = new GetOperations(deps.operations);

  app.post('/:id/attend', authed, mayOperate, async (c) => {
    const me = await okActor(c, users);
    if (me === null) return c.json({ error: 'unauthorized' }, 401);
    const body = await readJson(c);
    if (body === null || typeof body['expectedStatus'] !== 'string') return c.json({ error: 'invalid_request' }, 400);
    try {
      const result = await attend.execute({
        incidentId: c.req.param('id'),
        actor: me.actor,
        idempotencyKey: body.idempotencyKey,
        expectedStatus: body['expectedStatus'],
      });
      return c.json(
        {
          operationId: result.receiptId,
          incidentId: c.req.param('id'),
          status: result.status,
          syncStatus: result.syncStatus,
          ...(result.syncReason === null ? {} : { syncReason: result.syncReason }),
        },
        result.syncStatus === 'pending' ? 202 : 200,
      );
    } catch (error) {
      return toError(c, error);
    }
  });

  app.post('/:id/resolve', authed, mayOperate, async (c) => {
    const me = await okActor(c, users);
    if (me === null) return c.json({ error: 'unauthorized' }, 401);
    const body = await readJson(c);
    if (body === null) return c.json({ error: 'invalid_request' }, 400);
    try {
      const result = await resolve.execute({
        incidentId: c.req.param('id'),
        actor: me.actor,
        idempotencyKey: body.idempotencyKey,
        expectedStatus: body['expectedStatus'] as string,
        outcome: body['outcome'] as string,
        closingNotes: body['closingNotes'] as string,
        protocol: body['protocol'],
      });
      return c.json(
        {
          operationId: result.receiptId,
          incidentId: c.req.param('id'),
          status: result.status,
          syncStatus: result.syncStatus,
          ...(result.syncReason === null ? {} : { syncReason: result.syncReason }),
        },
        result.syncStatus === 'pending' ? 202 : 200,
      );
    } catch (error) {
      return toError(c, error);
    }
  });

  app.post('/:id/observations', authed, mayOperate, async (c) => {
    const me = await okActor(c, users);
    if (me === null) return c.json({ error: 'unauthorized' }, 401);
    const body = await readJson(c);
    if (body === null) return c.json({ error: 'invalid_request' }, 400);
    try {
      const result = await observe.execute({
        incidentId: c.req.param('id'),
        actor: me.actor,
        idempotencyKey: body.idempotencyKey,
        text: body['text'] as string,
      });
      return c.json(
        {
          operationId: result.receiptId,
          eventId: result.eventId,
          text: body['text'],
          actor: { id: me.actor.userId, email: me.email, role: me.actor.role },
          occurredAt: result.occurredAt.toISOString(),
        },
        201,
      );
    } catch (error) {
      return toError(c, error);
    }
  });

  app.post('/:id/sync/requeue', authed, async (c) => {
    const me = await okActor(c, users);
    if (me === null) return c.json({ error: 'unauthorized' }, 401);
    if (me.actor.role !== 'admin') return c.json({ error: 'forbidden' }, 403);
    const body = await readJson(c);
    if (body === null) return c.json({ error: 'invalid_request' }, 400);
    try {
      const result = await requeue.execute({
        incidentId: c.req.param('id'),
        actor: me.actor,
        idempotencyKey: body.idempotencyKey,
        failedOperationId: body['failedOperationId'] as string,
      });
      return c.json(
        {
          operationId: result.receiptId,
          incidentId: c.req.param('id'),
          status: result.status,
          syncStatus: result.syncStatus,
        },
        202,
      );
    } catch (error) {
      return toError(c, error);
    }
  });

  app.get('/:id/operations', authed, mayOperate, async (c) => {
    const me = await okActor(c, users);
    if (me === null) return c.json({ error: 'unauthorized' }, 401);
    try {
      const view = await operations.execute({
        incidentId: c.req.param('id'),
        before: c.req.query('before'),
        limit: c.req.query('limit'),
      });
      return c.json(
        {
          incident: view.incident,
          attendedBy: view.attendedBy,
          sync: view.sync,
          events: view.events,
          nextCursor: view.nextCursor,
        },
        200,
      );
    } catch (error) {
      return toError(c, error);
    }
  });

  return app;
}

const toError = (c: Context<AppEnv>, error: unknown): Response => {
  if (error instanceof InvalidOperatorInputError) return c.json({ error: 'invalid_request' }, 400);
  if (error instanceof OperatorNotFoundError) return c.json({ error: 'not_found' }, 404);
  if (error instanceof OperatorConflictError) return c.json({ error: 'conflict', status: error.currentStatus }, 409);
  if (error instanceof OperatorForbiddenError) return c.json({ error: 'forbidden' }, 403);
  // Fallo local de escritura o infraestructura: 503 genérico sin detalles.
  return c.json({ error: 'unavailable' }, 503);
};

/** Stub 503 cuando AUTH_SESSION_SECRET falta (R8 de #9): sin auth no hay acciones. */
export function createDisabledOperatorRoutes(): Hono<AppEnv> {
  return new Hono<AppEnv>().all('/*', (c) => c.json({ error: 'auth_unavailable' }, 503));
}
