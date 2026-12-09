import { auditPagePath, type AuditLogPage } from './audit-log-view.ts';
import { retryAfterSeconds, type TiveLiveView } from './tive-live-view.ts';
import type { AlertCatalogEntry, IncidentDetail, IncidentSummary, Telemetry } from './types.ts';
import type { ArrivalPage, WebhookStatusView } from './types.ts';

export type DashboardErrorCode = 'invalid_request' | 'not_found' | 'unavailable';

export class ApiError extends Error {
  readonly code: DashboardErrorCode | 'http';
  readonly status: number;
  readonly body: unknown;

  constructor(code: DashboardErrorCode | 'http', status: number, body: unknown = null) {
    super(code);
    this.code = code;
    this.status = status;
    this.body = body;
  }
}

export interface SessionHandlers {
  onUnauthorized(path: string): void;
  onForbidden(path: string): void;
}

let handlers: SessionHandlers = {
  onUnauthorized: () => {},
  onForbidden: () => {},
};

export function setSessionHandlers(next: SessionHandlers): void {
  handlers = next;
}

/** `fetch` del tablero con guardias 401/403 (deuda R11 de #9). */
export async function apiFetch(path: string, init?: RequestInit, opts?: { notify?: boolean }): Promise<Response> {
  const res = await fetch(path, { ...init, credentials: 'same-origin' });
  if (opts?.notify === false) return res;
  if (res.status === 401) handlers.onUnauthorized(path);
  else if (res.status === 403) handlers.onForbidden(path);
  return res;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(path, init);
  if (!res.ok) {
    let code: DashboardErrorCode | 'http' = 'http';
    let body: unknown = null;
    try {
      body = (await res.json()) as { code?: DashboardErrorCode };
      const maybe = (body as { code?: DashboardErrorCode }).code;
      if (maybe === 'invalid_request' || maybe === 'not_found' || maybe === 'unavailable') {
        code = maybe;
      }
    } catch {
      // Cuerpo no JSON: se conserva el estado HTTP.
    }
    throw new ApiError(code, res.status, body);
  }
  return (await res.json()) as T;
}

/** Respuesta de una acción confirmada localmente (R4 de #10). */
export interface ActionReceipt {
  operationId: string;
  incidentId: string;
  status: string;
  syncStatus: string;
  syncReason?: string | null;
}

function errorCodeFor(status: number, body: unknown): DashboardErrorCode | 'http' {
  if (status === 400) return 'invalid_request';
  if (status === 404) return 'not_found';
  if (status === 503) return 'unavailable';
  const code = (body as { error?: unknown } | null)?.error;
  if (code === 'invalid_request' || code === 'not_found' || code === 'unavailable') return code;
  return 'http';
}

async function postAction(path: string, payload: Record<string, unknown>): Promise<ActionReceipt> {
  const res = await apiFetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Sin cuerpo JSON.
  }
  if (!res.ok) throw new ApiError(errorCodeFor(res.status, body), res.status, body);
  return body as ActionReceipt;
}

export interface OperationsActor {
  id: string;
  email: string;
  role: 'admin' | 'monitorista';
}

export interface OperationsEvent {
  id: string;
  kind: string;
  occurredAt: string;
  actor: OperationsActor | null;
  detail: unknown;
}

export interface OperationsSync {
  operationId: string | null;
  targetStatus: 1 | 2 | null;
  state: 'pending' | 'retrying' | 'synced' | 'failed' | 'not_applicable' | 'blocked' | 'read_only';
  nextAttemptAt: string | null;
  reasonCode: string | null;
  failedJobId: string | null;
}

export interface OperationsView {
  incident: { id: string; status: string };
  attendedBy: OperationsActor | null;
  sync: OperationsSync | null;
  events: OperationsEvent[];
  nextCursor: string | null;
}

/** Detalle operativo con sesión (R1/R12 de #10). */
export const getOperations = (id: string): Promise<OperationsView> =>
  fetchJson<OperationsView>(`/api/incidents/${id}/operations`);

export const postAttend = (
  id: string,
  input: { expectedStatus: string; idempotencyKey: string },
): Promise<ActionReceipt> => postAction(`/api/incidents/${id}/attend`, { ...input });

export interface ResolveInput {
  expectedStatus: string;
  outcome: string;
  closingNotes: string;
  protocol: { steps: Array<{ id: string; checked: boolean }> } | null;
  idempotencyKey: string;
}

export const postResolve = (id: string, input: ResolveInput): Promise<ActionReceipt> =>
  postAction(`/api/incidents/${id}/resolve`, { ...input });

export interface ObservationReceipt {
  operationId: string;
  eventId: string;
  text: string;
  actor: OperationsActor;
  occurredAt: string;
}

export const postObservation = async (
  id: string,
  input: { text: string; idempotencyKey: string },
): Promise<ObservationReceipt> => {
  const res = await apiFetch(`/api/incidents/${id}/observations`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Sin cuerpo JSON.
  }
  if (!res.ok) throw new ApiError(errorCodeFor(res.status, body), res.status, body);
  return body as ObservationReceipt;
};

export const postRequeue = (
  id: string,
  input: { failedOperationId: string; idempotencyKey: string },
): Promise<ActionReceipt> => postAction(`/api/incidents/${id}/sync/requeue`, { ...input });

export interface IncidentPage {
  items: IncidentSummary[];
  nextCursor: string | null;
}

export const getIncidents = (params: URLSearchParams, signal?: AbortSignal): Promise<IncidentPage> =>
  fetchJson<IncidentPage>(
    `/api/dashboard/incidents?${params.toString()}`,
    signal === undefined ? undefined : { signal },
  );

export interface DashboardKpis {
  openCount: number;
  criticalCount: number;
  criticalUnattendedCount: number;
  relevantCount: number;
  ordinaryCount: number;
  oldestUnattended: {
    id: string;
    openedAt: string;
    elapsedMinutes: number;
    targetMinutes: number | null;
    overTarget: boolean;
  } | null;
  resolvedInShiftCount: number;
}

/** KPIs coherentes con los filtros activos (R2 de #14). */
export const getKpis = (params: URLSearchParams, signal?: AbortSignal): Promise<DashboardKpis> =>
  fetchJson<DashboardKpis>(`/api/dashboard/kpis?${params.toString()}`, signal === undefined ? undefined : { signal });

/** Descarga del `.xlsx` con los filtros activos (R8 de #14). */
export async function downloadExport(params: URLSearchParams): Promise<{ truncated: boolean }> {
  const res = await apiFetch(`/api/incidents/export?${params.toString()}`);
  if (!res.ok) {
    let code = 'http';
    try {
      const body = (await res.clone().json()) as { error?: unknown };
      if (typeof body.error === 'string') code = body.error;
    } catch {
      // Sin cuerpo JSON.
    }
    throw new ApiError(code as DashboardErrorCode | 'http', res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'incidencias.xlsx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { truncated: res.headers.get('x-export-truncated') === 'true' };
}

/** Altas incrementales para avisos audibles (R2 de #13). */
export const getIncidentArrivals = async (after: string | null): Promise<ArrivalPage> => {
  const params = new URLSearchParams();
  if (after !== null) params.set('after', after);
  const query = params.toString();
  return fetchJson<ArrivalPage>(`/api/dashboard/incident-arrivals${query === '' ? '' : `?${query}`}`);
};

export const getIncident = (id: string, signal?: AbortSignal): Promise<IncidentDetail> =>
  fetchJson<IncidentDetail>(`/api/dashboard/incidents/${id}`, signal === undefined ? undefined : { signal });

export const getTelemetry = (id: string, signal?: AbortSignal): Promise<Telemetry> =>
  fetchJson<Telemetry>(`/api/dashboard/incidents/${id}/telemetry`, signal === undefined ? undefined : { signal });

export interface SessionUser {
  id: string;
  email: string;
  role: 'admin' | 'monitorista';
}

export async function getMe(): Promise<SessionUser | null> {
  const res = await apiFetch('/api/auth/me', undefined, { notify: false });
  if (!res.ok) return null;
  return (await res.json()) as SessionUser;
}

export async function postLogin(email: string, password: string): Promise<SessionUser> {
  const res = await apiFetch('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new ApiError('http', res.status);
  return (await res.json()) as SessionUser;
}

export async function postLogout(): Promise<void> {
  await apiFetch('/api/auth/logout', { method: 'POST' });
}

export async function getAdminUsers(): Promise<unknown[]> {
  return fetchJson<unknown[]>('/api/auth/users');
}

export async function getCatalog(): Promise<AlertCatalogEntry[]> {
  return fetchJson<AlertCatalogEntry[]>('/api/alert-catalog');
}

export interface UpdateCatalogInput {
  label: string;
  severity: string;
  protocolSteps: string[];
  responseTargetMinutes: number;
}

export async function updateCatalogEntry(alertType: string, input: UpdateCatalogInput): Promise<AlertCatalogEntry> {
  return fetchJson<AlertCatalogEntry>(`/api/alert-catalog/${encodeURIComponent(alertType)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export interface ReconciliationErrorView {
  shipmentId: string;
  code: string;
}

export interface ReconciliationLastRunView {
  runId: string;
  reason: string;
  status: string;
  startedAt: string;
  finishedAt: string;
  shipmentsProcessed: number;
  shipmentsFailed: number;
  readingsRecovered: number;
  alertsRecovered: number;
  incidentsAffected: number;
  parkedShipments: string[];
  errors: ReconciliationErrorView[];
  discrepancies: string[];
}

export interface ReconciliationStatusView {
  running: boolean;
  lastRun: ReconciliationLastRunView | null;
}

/** Estado de la conciliación (R8 de #7): solo admin. */
export const getReconciliationStatus = (): Promise<ReconciliationStatusView> =>
  fetchJson<ReconciliationStatusView>('/api/reconciliation/status');

export interface ReconciliationRunReceipt {
  accepted: boolean;
  runId: string;
  startedAt: string;
}

/** Disparo manual (R8 de #7): `202` aceptado, `409` si hay ronda en curso. */
export async function postReconciliationRun(): Promise<ReconciliationRunReceipt> {
  const res = await apiFetch('/api/reconciliation/run', { method: 'POST' });
  if (!res.ok) throw new ApiError('http', res.status);
  return (await res.json()) as ReconciliationRunReceipt;
}

/** Estado público del webhook para la cabecera (R9 de #8): sin sesión. */
export const getWebhookStatus = (): Promise<WebhookStatusView> =>
  fetchJson<WebhookStatusView>('/api/dashboard/webhook-status');

/** Analítica pública agregada (`GET /api/analytics`, #15). */
export interface AnalyticsTypeCount {
  alertType: string | null;
  label: string;
  count: number;
}

export interface AnalyticsHourBucket {
  hour: string;
  label: string;
  count: number;
}

export interface AnalyticsDeviceCount {
  deviceId: string;
  alertType: string | null;
  count: number;
  lastOpenedAt: string;
}

export interface AnalyticsSummary {
  period: 'today' | '7d' | '30d' | 'custom';
  from: string;
  to: string;
  totalIncidents: number;
  monitoredDeviceCount: number;
  devicesWithIncidentsCount: number;
  devicesWithoutIncidentsCount: number;
  meanAttentionMinutes: number | null;
  attentionRateWithinTarget: number | null;
  repeatDeviceCount: number;
  byType: AnalyticsTypeCount[];
  bySeverity: { critica: number; relevante: number; ordinaria: number };
  hourly: AnalyticsHourBucket[];
  topDevices: AnalyticsDeviceCount[];
  repeatDevices: AnalyticsDeviceCount[];
}

/** Resumen agregado del periodo (público, sin sesión). */
export const getAnalytics = (params: URLSearchParams): Promise<AnalyticsSummary> =>
  fetchJson<AnalyticsSummary>(`/api/analytics?${params.toString()}`);

export async function getAuditLog(query: string, cursor: string | null, signal?: AbortSignal): Promise<AuditLogPage> {
  return fetchJson<AuditLogPage>(auditPagePath(query, cursor), signal === undefined ? undefined : { signal });
}

export class TiveLiveRequestError extends Error {
  readonly code: string;
  readonly retrySeconds: number | undefined;

  constructor(code: string, retrySeconds?: number) {
    super(code);
    this.code = code;
    this.retrySeconds = retrySeconds;
  }
}

export async function getTiveLive(incidentId: string, signal?: AbortSignal): Promise<TiveLiveView> {
  const res = await apiFetch(
    `/api/incidents/${encodeURIComponent(incidentId)}/tive-live`,
    signal === undefined ? undefined : { signal },
  );
  if (res.ok) return (await res.json()) as TiveLiveView;
  if (res.status === 429) {
    throw new TiveLiveRequestError('tive_rate_limited', retryAfterSeconds(res.headers.get('Retry-After')));
  }
  const body: unknown = await res.json().catch(() => null);
  const code = (body as { error?: unknown } | null)?.error;
  throw new TiveLiveRequestError(typeof code === 'string' ? code : 'tive_unavailable');
}
