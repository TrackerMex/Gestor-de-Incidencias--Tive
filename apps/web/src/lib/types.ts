export type IncidentStatus = 'open' | 'in_progress' | 'resolved';

export interface IncidentSummary {
  id: string;
  status: IncidentStatus;
  openedAt: string;
  closedAt: string | null;
  alertType: string | null;
  deviceId: string;
  shipmentId: string | null;
  alertId: string | null;
}

export interface AlertPhase {
  alertType: string | null;
  isClosed: boolean;
  occurredAt: string | null;
}

export interface IncidentDetail extends IncidentSummary {
  alerts: AlertPhase[];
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
