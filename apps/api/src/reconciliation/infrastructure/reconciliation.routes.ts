import { Hono, type Context } from 'hono';
import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { AuditLogger, SessionService, UserRepository } from '@/auth/domain/auth-ports.ts';
import { GetReconciliationStatus } from '@/reconciliation/application/get-reconciliation-status.use-case.ts';
import type { ReconciliationStatusStore, ReconciliationTrigger } from '@/reconciliation/domain/reconciliation-ports.ts';
import { requireAuth, requirePermission, type AuthContext } from '@/auth/infrastructure/auth.middleware.ts';

/** Puerta con visibilidad de rondas en curso (para `GET /status`). */
export type RunningTrigger = ReconciliationTrigger & { isRunning(): boolean };

export interface ReconciliationRouteDeps {
  /** Ausente sin Tive: `POST /run` responde 503 pero `GET /status` sigue disponible. */
  readonly trigger?: RunningTrigger | undefined;
  readonly status: ReconciliationStatusStore;
  readonly audit: AuditLogger;
  readonly sessions: SessionService;
  readonly users: UserRepository;
}

type AppEnv = { Variables: AuthContext };

const actorOf = (c: Context<AppEnv>): AuthActor | null => {
  const actor = c.get('authActor');
  if (actor === undefined) return null;
  return actor;
};

/** Rutas de conciliación manual y estado (R7): solo `admin` con `tive:sync:run`. */
export function createReconciliationRoutes(deps: ReconciliationRouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const guard = { sessions: deps.sessions, users: deps.users };
  const authed = requireAuth(guard);
  const mayRunSync = requirePermission('tive:sync:run');
  const getStatus = new GetReconciliationStatus(deps.status);

  app.post('/run', authed, mayRunSync, async (c) => {
    const me = actorOf(c);
    if (me === null) return c.json({ error: 'unauthorized' }, 401);
    if (deps.trigger === undefined) return c.json({ error: 'reconciliation_unavailable' }, 503);
    let result;
    try {
      result = await deps.trigger.requestRun({ scope: { kind: 'full' }, reason: 'manual' });
    } catch {
      return c.json({ error: 'unavailable' }, 503);
    }
    if (result.status === 'busy') return c.json({ error: 'round_in_progress' }, 409);
    if (result.status === 'unavailable') return c.json({ error: 'reconciliation_unavailable' }, 503);
    try {
      await deps.audit.log({
        actorUserId: me.userId,
        action: 'reconciliation:manual_run',
        targetId: null,
        detail: { runId: result.runId, reason: 'manual' },
      });
    } catch {
      return c.json({ error: 'unavailable' }, 503);
    }
    return c.json({ accepted: true, runId: result.runId, startedAt: result.startedAt.toISOString() }, 202);
  });

  app.get('/status', authed, mayRunSync, async (c) => {
    if (actorOf(c) === null) return c.json({ error: 'unauthorized' }, 401);
    try {
      const view = await getStatus.execute({ running: deps.trigger?.isRunning() ?? false });
      return c.json({ running: view.running, lastRun: view.lastRun }, 200);
    } catch {
      return c.json({ error: 'unavailable' }, 503);
    }
  });

  return app;
}

/** Stub 503 cuando falta `auth` (sin sesiones no hay acciones de conciliación). */
export function createDisabledReconciliationRoutes(): Hono<AppEnv> {
  return new Hono<AppEnv>().all('/*', (c) => c.json({ error: 'auth_unavailable' }, 503));
}
