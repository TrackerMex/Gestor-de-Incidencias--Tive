import type { AlertCatalogEntry, IncidentDetail, IncidentSummary, Telemetry } from './types.ts';

export type DashboardErrorCode = 'invalid_request' | 'not_found' | 'unavailable';

export class ApiError extends Error {
  readonly code: DashboardErrorCode | 'http';
  readonly status: number;

  constructor(code: DashboardErrorCode | 'http', status: number) {
    super(code);
    this.code = code;
    this.status = status;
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
    try {
      const body = (await res.json()) as { code?: DashboardErrorCode };
      if (body.code === 'invalid_request' || body.code === 'not_found' || body.code === 'unavailable') {
        code = body.code;
      }
    } catch {
      // Cuerpo no JSON: se conserva el estado HTTP.
    }
    throw new ApiError(code, res.status);
  }
  return (await res.json()) as T;
}

export interface IncidentPage {
  items: IncidentSummary[];
  nextCursor: string | null;
}

export const getIncidents = (params: URLSearchParams): Promise<IncidentPage> =>
  fetchJson<IncidentPage>(`/api/dashboard/incidents?${params.toString()}`);

export const getIncident = (id: string): Promise<IncidentDetail> =>
  fetchJson<IncidentDetail>(`/api/dashboard/incidents/${id}`);

export const getTelemetry = (id: string): Promise<Telemetry> =>
  fetchJson<Telemetry>(`/api/dashboard/incidents/${id}/telemetry`);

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
