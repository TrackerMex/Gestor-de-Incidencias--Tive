/** Tipos públicos de analítica (agregados del webhook, sin secretos). */

/** Periodos fijos de `GET /api/analytics` (límites en `America/Mexico_City`). */
export type AnalyticsPeriod = 'today' | '7d' | '30d';

/** Rango resuelto en UTC (límite superior exclusivo). */
export interface AnalyticsRange {
  readonly from: Date;
  readonly to: Date;
  readonly period: AnalyticsPeriod | 'custom';
}

export interface AnalyticsTypeCount {
  readonly alertType: string | null;
  readonly label: string;
  readonly count: number;
}

export interface AnalyticsSeverityCounts {
  readonly critica: number;
  readonly relevante: number;
  readonly ordinaria: number;
}

/** Cubo horario: instante UTC + etiqueta en `America/Mexico_City`. */
export interface AnalyticsHourBucket {
  readonly hour: string;
  readonly label: string;
  readonly count: number;
}

export interface AnalyticsDeviceCount {
  readonly deviceId: string;
  readonly alertType: string | null;
  readonly count: number;
  readonly lastOpenedAt: string;
}

export interface AnalyticsSummary {
  readonly period: AnalyticsPeriod | 'custom';
  readonly from: string;
  readonly to: string;
  readonly totalIncidents: number;
  readonly monitoredDeviceCount: number;
  readonly devicesWithIncidentsCount: number;
  readonly devicesWithoutIncidentsCount: number;
  /** `null` sin eventos humanos en el periodo: la UI muestra «sin datos». */
  readonly meanAttentionMinutes: number | null;
  /** `null` sin atendidas/resueltas ni vencidas sin atender: «sin datos». */
  readonly attentionRateWithinTarget: number | null;
  readonly repeatDeviceCount: number;
  readonly byType: readonly AnalyticsTypeCount[];
  readonly bySeverity: AnalyticsSeverityCounts;
  readonly hourly: readonly AnalyticsHourBucket[];
  readonly topDevices: readonly AnalyticsDeviceCount[];
  readonly repeatDevices: readonly AnalyticsDeviceCount[];
}
