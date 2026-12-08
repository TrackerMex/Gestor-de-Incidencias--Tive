import { Hono, type Context } from 'hono';
import type { AuthActor } from '../../auth/domain/auth-types.ts';
import type { AuditLogger } from '../../auth/domain/auth-ports.ts';
import type { SessionService, UserRepository } from '../../auth/domain/auth-ports.ts';
import { requireAuth, requirePermission, type AuthContext } from '../../auth/infrastructure/auth.middleware.ts';
import { GetCurrentUser } from '../../auth/application/get-current-user.use-case.ts';
import { DashboardUnauthorizedError, InvalidDashboardInputError } from '../../dashboard/domain/dashboard-errors.ts';
import { parseIncidentFilters } from '../../dashboard/application/parse-incident-filters.ts';
import { ExportIncidents } from '../application/export-incidents.use-case.ts';
import type { ExportWorkbookWriter, IncidentExportReader } from '../domain/incident-export.ts';

export interface IncidentExportRouteDeps {
  readonly reader: IncidentExportReader;
  readonly workbook: ExportWorkbookWriter;
  readonly audit: AuditLogger;
  readonly maxRows: number;
  readonly sessions: SessionService;
  readonly users: UserRepository;
}

type AppEnv = { Variables: AuthContext };

/**
 * Exportación `.xlsx` de lo filtrado (R4–R6): exige sesión + `incidents:export`.
 * Monta en `/api/incidents` como `GET /export` (fuera de `/api/dashboard/*`, pública).
 */
export function createIncidentExportRoutes(deps: IncidentExportRouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const authed = requireAuth({ sessions: deps.sessions, users: deps.users });
  const mayExport = requirePermission('incidents:export');
  const exporter = new ExportIncidents({ reader: deps.reader, workbook: deps.workbook, audit: deps.audit });

  app.get('/export', authed, mayExport, async (c: Context<AppEnv>) => {
    const context = c.get('authActor');
    if (context === undefined) return c.json({ error: 'unauthorized' }, 401);
    let actor: AuthActor;
    try {
      const me = await new GetCurrentUser(deps.users).execute(context.userId);
      actor = { userId: me.id, role: me.role };
    } catch {
      return c.json({ error: 'unauthorized' }, 401);
    }
    try {
      const filters = parseIncidentFilters({
        status: c.req.query('status'),
        alertType: c.req.query('alertType'),
        severity: c.req.query('severity'),
        deviceId: c.req.query('deviceId'),
        shipmentId: c.req.query('shipmentId'),
        from: c.req.query('from'),
        to: c.req.query('to'),
        q: c.req.query('q'),
        view: c.req.query('view'),
        actorUserId: actor.userId,
      });
      const result = await exporter.execute({ filters, actor, maxRows: deps.maxRows });
      const headers: Record<string, string> = {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="incidencias.xlsx"',
        'Cache-Control': 'no-store',
      };
      if (result.truncated) headers['X-Export-Truncated'] = 'true';
      const body = result.buffer as unknown as ArrayBuffer;
      return new Response(body, { status: 200, headers });
    } catch (error) {
      if (error instanceof InvalidDashboardInputError) return c.json({ error: 'invalid_request' }, 400);
      if (error instanceof DashboardUnauthorizedError) return c.json({ error: 'unauthorized' }, 401);
      return c.json({ error: 'unavailable' }, 503);
    }
  });

  return app;
}

/** Stub 503 cuando falta lector, auditoría, config o auth (sin exportar nada). */
export function createDisabledIncidentExportRoutes(): Hono<AppEnv> {
  return new Hono<AppEnv>().all('/*', (c) => c.json({ error: 'auth_unavailable' }, 503));
}
