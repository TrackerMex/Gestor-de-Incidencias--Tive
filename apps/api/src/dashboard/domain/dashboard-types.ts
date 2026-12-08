/** Tipos públicos del tablero (proyección local del webhook, R2–R5). Sin secretos. */
import type { AlertSeverity } from '../../alert-catalog/domain/alert-catalog-types.ts';

export type IncidentStatus = 'open' | 'in_progress' | 'resolved';

/** Filtro efectivo de lista: los tres estados o todos. */
export type IncidentFilter = IncidentStatus | 'all';

/** Vistas guardadas del tablero (chips): simulaciones y mías requieren reglas propias. */
export type IncidentView = 'all' | 'critical' | 'unattended' | 'mine' | 'simulations';

/** Filtros combinables de la lista, con rangos ya en UTC. */
export interface IncidentFilters {
  readonly status: IncidentFilter;
  readonly alertType: string | null;
  readonly severity: AlertSeverity | null;
  readonly deviceId: string | null;
  readonly shipmentId: string | null;
  readonly from: Date | null;
  readonly to: Date | null;
  readonly q: string | null;
  readonly view: IncidentView;
  readonly actorUserId: string | null;
}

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
  /** Regla única de simulación (#13): `true` solo si `raw.IsSimulation === true`. */
  readonly simulation: boolean;
}

export interface AlertPhase {
  readonly alertType: string | null;
  readonly isClosed: boolean;
  readonly occurredAt: string | null;
}

export interface IncidentDetail extends IncidentSummary {
  readonly alerts: readonly AlertPhase[];
}

/** Procedencia de la creación para #13 (R14): primer `opened`/`closed` con `detail.source`. */
export type ArrivalOrigin = 'webhook' | 'api' | 'unknown';

/** Alta de incidencia en orden de creación confirmada (R2 de #13). */
export interface IncidentArrival {
  /** Posición de creación confirmada, como decimal exacto (corte de intervalo en R3). */
  readonly seq: string;
  readonly incidentId: string;
  readonly deviceId: string;
  readonly alertType: string | null;
  readonly alertTypeLabel: string | null;
  readonly severity: AlertSeverity | null;
  readonly simulation: boolean;
  readonly origin: ArrivalOrigin;
}

export interface ArrivalPage {
  readonly items: readonly IncidentArrival[];
  readonly nextCursor: string | null;
  readonly hasMore: boolean;
}

export interface OldestUnattended {
  readonly id: string;
  readonly openedAt: string;
  readonly elapsedMinutes: number;
  readonly targetMinutes: number | null;
  readonly overTarget: boolean;
}

/** KPIs de la maqueta coherentes con los filtros activos (R2). */
export interface DashboardKpis {
  /** Abiertas por personas: `status IN ('open', 'in_progress')`. */
  readonly openCount: number;
  readonly criticalCount: number;
  readonly criticalUnattendedCount: number;
  readonly relevantCount: number;
  readonly ordinaryCount: number;
  readonly oldestUnattended: OldestUnattended | null;
  readonly resolvedInShiftCount: number;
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
