import { getCookie } from 'hono/cookie';
import { SESSION_COOKIE } from './auth/infrastructure/auth.middleware.ts';
import { createSupervisionRoutes } from './tive-supervision/infrastructure/supervision.routes.ts';
import type { AuditReader } from './tive-api/domain/audit-contract.ts';
import { Hono } from 'hono';
import { createAuditLogRoutes, type AuditLogRouteDeps } from './auth/infrastructure/audit-log.routes.ts';
import { createTiveLiveRoutes, type TiveLiveRouteDeps } from './incidents/infrastructure/tive-live.routes.ts';
import type { CheckHealth } from './health/application/check-health.use-case.ts';
import { healthRoutes } from './health/infrastructure/health.routes.ts';
import { ingestionRoutes, type IngestionRouteDeps } from './ingestion/infrastructure/ingestion.routes.ts';
import { createAuthRoutes, type AuthRouteDeps } from './auth/infrastructure/auth.routes.ts';
import {
  createAlertCatalogRoutes,
  type AlertCatalogRouteDeps,
} from './alert-catalog/infrastructure/alert-catalog.routes.ts';
import { createDashboardRoutes, type DashboardRouteDeps } from './dashboard/infrastructure/dashboard.routes.ts';
import {
  createDisabledOperatorRoutes,
  createOperatorRoutes,
  type OperatorRouteDeps,
} from './incidents/infrastructure/operator.routes.ts';
import {
  createDisabledIncidentExportRoutes,
  createIncidentExportRoutes,
  type IncidentExportRouteDeps,
} from './incidents/infrastructure/incident-export.routes.ts';
import {
  createDisabledReconciliationRoutes,
  createReconciliationRoutes,
  type ReconciliationRouteDeps,
} from './reconciliation/infrastructure/reconciliation.routes.ts';
import {
  createDisabledWebhookStatusRoutes,
  createWebhookStatusRoutes,
  type WebhookStatusRouteDeps,
} from './gap-detection/infrastructure/webhook-status.routes.ts';
import {
  createAnalyticsRoutes,
  createDisabledAnalyticsRoutes,
  type AnalyticsRouteDeps,
} from './analytics/infrastructure/analytics.routes.ts';

export interface AppDependencies {
  readonly supervision?: AuditReader | undefined;
  readonly checkHealth: CheckHealth;
  readonly auditLog?: AuditLogRouteDeps | undefined;
  readonly tiveLive?: TiveLiveRouteDeps | undefined;
  /** Con secreto ausente o vacío la ruta responde 503 (R3 de #3). */
  readonly ingestion: IngestionRouteDeps;
  /** Ausente cuando AUTH_SESSION_SECRET falta: `/api/auth/*` responde 503 (R8). */
  readonly auth?: AuthRouteDeps | undefined;
  /** Rutas públicas de lectura del tablero (#11). Sin lector responden 503. */
  readonly dashboard?: DashboardRouteDeps | undefined;
  /** Catálogo de severidad (#12): lectura pública; escritura solo admin. */
  readonly alertCatalog?: AlertCatalogRouteDeps | undefined;
  /** Acciones humanas (#10): sin deps responden 503. */
  readonly operators?: OperatorRouteDeps | undefined;
  /** Exportación `.xlsx` (#14): sin deps responde 503 sin exportar nada. */
  readonly incidentExport?: IncidentExportRouteDeps | undefined;
  /** Conciliación (#7): sin auth responde 503; sin Tive `POST /run` responde 503. */
  readonly reconciliation?: ReconciliationRouteDeps | undefined;
  /** Estado público del webhook (#8): sin detector responde 503. */
  readonly gap?: WebhookStatusRouteDeps | undefined;
  /** Analítica pública agregada (#15): sin repositorio responde 503. */
  readonly analytics?: AnalyticsRouteDeps | undefined;
}

/** Construye la app HTTP con los casos de uso ya cableados (sin red ni base). */
export function createApp(deps: AppDependencies): Hono {
  const supervision = createSupervisionRoutes(deps.auth, deps.supervision);
  const app = new Hono()
    .use('/api/auth/logout', async (c, next) => {
      const token = getCookie(c, SESSION_COOKIE);
      await next();
      if (token && c.req.method === 'POST' && c.res.ok) supervision.clearSession(token);
    })
    .route('/health', healthRoutes(deps.checkHealth))
    .route('/webhooks/tive', ingestionRoutes(deps.ingestion))
    .route('/api/admin/audit-log', createAuditLogRoutes(deps.auditLog))
    .route('/api/admin/tive-supervision', supervision)
    .route('/api/incidents', createTiveLiveRoutes(deps.tiveLive));
  const withAuth =
    deps.auth === undefined
      ? app.route(
          '/api/auth',
          new Hono().all('/*', (c) => c.json({ error: 'auth_unavailable' }, 503)),
        )
      : app.route('/api/auth', createAuthRoutes(deps.auth));
  if (deps.dashboard === undefined) {
    const withDashStub = withAuth.route(
      '/api/dashboard',
      new Hono().all('/*', (c) => c.json({ code: 'unavailable' }, 503)),
    );
    return withDashStub.route(
      '/api/analytics',
      deps.analytics === undefined ? createDisabledAnalyticsRoutes() : createAnalyticsRoutes(deps.analytics),
    );
  }
  const withDashboard = withAuth.route('/api/dashboard', createDashboardRoutes(deps.dashboard));
  const withAnalytics = withDashboard.route(
    '/api/analytics',
    deps.analytics === undefined ? createDisabledAnalyticsRoutes() : createAnalyticsRoutes(deps.analytics),
  );
  const withWebhookStatus =
    deps.gap === undefined
      ? withAnalytics.route('/api/dashboard/webhook-status', createDisabledWebhookStatusRoutes())
      : withAnalytics.route('/api/dashboard/webhook-status', createWebhookStatusRoutes(deps.gap));
  if (deps.alertCatalog === undefined) {
    return withWebhookStatus.route(
      '/api/alert-catalog',
      new Hono().all('/*', (c) => c.json({ error: 'auth_unavailable' }, 503)),
    );
  }
  const withCatalog = withWebhookStatus.route('/api/alert-catalog', createAlertCatalogRoutes(deps.alertCatalog));
  const withReconciliation =
    deps.reconciliation === undefined
      ? withCatalog.route('/api/reconciliation', createDisabledReconciliationRoutes())
      : withCatalog.route('/api/reconciliation', createReconciliationRoutes(deps.reconciliation));
  if (deps.operators === undefined) {
    return withReconciliation.route('/api/incidents', createDisabledOperatorRoutes());
  }
  const withOperators = withReconciliation.route('/api/incidents', createOperatorRoutes(deps.operators));
  if (deps.incidentExport === undefined) {
    return withOperators.route('/api/incidents', createDisabledIncidentExportRoutes());
  }
  return withOperators.route('/api/incidents', createIncidentExportRoutes(deps.incidentExport));
}
