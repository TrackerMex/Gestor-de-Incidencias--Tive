/** Tipos públicos del tablero (proyección local del webhook, R2–R5). Sin secretos. */
import type { AlertSeverity } from '../../alert-catalog/domain/alert-catalog-types.ts';

export type IncidentStatus = 'open' | 'in_progress' | 'resolved';

/** Filtro efectivo de lista: los tres estados o todos. */
export type IncidentFilter = IncidentStatus | 'all';

export interface IncidentSummary {
  readonly id: string;
  readonly status: IncidentStatus;
  readonly openedAt: string;
  readonly closedAt: string | null;
  readonly alertType: string | null;
  readonly deviceId: string;
  readonly shipmentId: string | null;
  readonly alertId: string | null;
  /** Severidad resuelta del catálogo (#12, R5); null sin alerta asociada. */
  readonly severity: AlertSeverity | null;
  readonly protocolSteps: readonly string[];
  readonly responseTargetMinutes: number | null;
  readonly catalogPending: boolean;
}

export interface AlertPhase {
  readonly alertType: string | null;
  readonly isClosed: boolean;
  readonly occurredAt: string | null;
}

export interface IncidentDetail extends IncidentSummary {
  readonly alerts: readonly AlertPhase[];
}

export interface TelemetryPoint {
  readonly entryTime: string;
  readonly temperatureCelsius: number | null;
  readonly humidityPercent: number | null;
  readonly lightLux: number | null;
  readonly batteryPercent: number | null;
}

export interface TelemetryLocation {
  readonly entryTime: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly address: string | null;
}

export interface Telemetry {
  readonly from: string;
  readonly to: string;
  readonly points: readonly TelemetryPoint[];
  readonly truncated: boolean;
  readonly location: TelemetryLocation | null;
}

/** Códigos de error del borde HTTP de lectura (R6): solo `code`. */
export type DashboardErrorCode = 'invalid_request' | 'not_found' | 'unavailable';
