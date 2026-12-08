import type { ArrivalPage, DashboardKpis, IncidentDetail, IncidentFilter, IncidentFilters, IncidentSummary, Telemetry } from './dashboard-types.ts';

export type { ArrivalPage, DashboardKpis };

export interface IncidentPage {
  readonly items: readonly IncidentSummary[];
  readonly nextCursor: string | null;
}

export interface TelemetryScope {
  readonly deviceId: string;
  readonly shipmentId: string | null;
  readonly closedAt: Date | null;
}

/** Lectura local de la proyección del webhook (R2–R5). Sin Tive ni sesión. */
export interface DashboardReader {
  listIncidents(input: {
    limit: number;
    cursor: { openedAt: string; id: string } | null;
    filters: IncidentFilters;
  }): Promise<IncidentPage>;
  /** KPIs agregados en SQL coherentes con los mismos filtros (R2). */
  getKpis(input: { filters: IncidentFilters; now: Date; shiftStart: Date }): Promise<DashboardKpis>;
  getIncident(id: string): Promise<IncidentDetail | null>;
  /** Altas posteriores a `after` (seq como decimal) en orden de creación; `null` = línea base. */
  listArrivals(after: string | null): Promise<ArrivalPage>;
  resolveTelemetryScope(id: string): Promise<TelemetryScope | null>;
  readTelemetry(input: {
    scope: TelemetryScope;
    from: Date;
    to: Date;
  }): Promise<Omit<Telemetry, 'from' | 'to'>>;
}

export interface ChangeListener {
  onInvalidate(): void;
  onClose(): void;
}

/** Canal de señales de cambios confirmados (R9). Lo implementa `infrastructure`. */
export interface ChangeFeed {
  readonly available: boolean;
  subscribe(listener: ChangeListener): () => void;
  close(): Promise<void>;
}
