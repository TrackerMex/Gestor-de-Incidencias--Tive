export type IncidentStatus = 'open' | 'in_progress' | 'resolved';

export type AlertSeverity = 'critica' | 'relevante' | 'ordinaria';

export interface IncidentSummary {
  id: string;
  status: IncidentStatus;
  openedAt: string;
  closedAt: string | null;
  alertType: string | null;
  deviceId: string;
  shipmentId: string | null;
  alertId: string | null;
  severity: AlertSeverity | null;
  protocolSteps: string[];
  responseTargetMinutes: number | null;
  catalogPending: boolean;
  /** Regla única de simulación (#13): `true` solo si `raw.IsSimulation === true`. */
  simulation: boolean;
}

export interface AlertPhase {
  alertType: string | null;
  isClosed: boolean;
  occurredAt: string | null;
}

export interface IncidentDetail extends IncidentSummary {
  alerts: AlertPhase[];
}

export type ArrivalOrigin = 'webhook' | 'api' | 'unknown';

/** Alta de incidencia en orden de creación confirmada (`GET /api/dashboard/incident-arrivals`). */
export interface IncidentArrival {
  /** Posición de creación confirmada, como decimal exacto (corte de intervalo en R3). */
  seq: string;
  incidentId: string;
  deviceId: string;
  alertType: string | null;
  alertTypeLabel: string | null;
  severity: AlertSeverity | null;
  simulation: boolean;
  origin: ArrivalOrigin;
}

export interface ArrivalPage {
  items: IncidentArrival[];
  nextCursor: string;
  hasMore: boolean;
}

export interface TelemetryPoint {
  entryTime: string;
  temperatureCelsius: number | null;
  humidityPercent: number | null;
  lightLux: number | null;
  batteryPercent: number | null;
}

export interface Telemetry {
  from: string;
  to: string;
  points: TelemetryPoint[];
  truncated: boolean;
  location: { entryTime: string; latitude: number; longitude: number; address: string | null } | null;
}

/** Etiqueta de lista (H1): abierta con condición cerrada sigue en abiertas. */
export function statusLabel(summary: Pick<IncidentSummary, 'status' | 'closedAt'>): string {
  if (summary.status === 'open') return summary.closedAt === null ? 'Abierta' : 'Abierta · condición cerrada';
  if (summary.status === 'in_progress') return 'En progreso';
  return 'Resuelta';
}

export const SEVERITY_LABELS: Record<AlertSeverity, string> = {
  critica: 'Crítica',
  relevante: 'Relevante',
  ordinaria: 'Ordinaria',
};

/** Distintivo de severidad del catálogo (R8 de #12). */
export function severityLabel(severity: AlertSeverity | null): string | null {
  return severity === null ? null : (SEVERITY_LABELS[severity] ?? null);
}

export interface AlertCatalogEntry {
  id: string;
  alertType: string;
  alertTypeId: number | null;
  label: string;
  severity: AlertSeverity;
  protocolSteps: string[];
  responseTargetMinutes: number;
  isDefaultPending: boolean;
  updatedAt: string;
}

/** Estado público del webhook (`GET /api/dashboard/webhook-status`, R9 de #8). */
export type WebhookStatusState = 'online' | 'silent' | 'idle' | 'waiting' | 'unknown';

export interface WebhookStatusView {
  readonly status: WebhookStatusState;
  readonly lastWebhookAt: string | null;
  readonly ageSeconds: number | null;
  readonly evaluatedAt: string;
  readonly silenceThresholdSeconds: number;
}
