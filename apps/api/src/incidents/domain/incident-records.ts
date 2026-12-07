/** Lectura mínima de una incidencia para aplicar transiciones (R6, R7). */
export interface IncidentRecord {
  readonly id: string;
  readonly status: string;
  readonly openedAt: Date;
  readonly closedAt: Date | null;
}

export type IncidentEventKind = 'opened' | 'closed';

/** Puerto de persistencia de incidencias (lo implementa la infraestructura). */
export interface IncidentRecords {
  findByAlertId(alertId: string): Promise<IncidentRecord | null>;
  create(input: { alertId: string; deviceId: string; shipmentId: string | null; openedAt: Date }): Promise<string>;
  hasEvent(incidentId: string, kind: IncidentEventKind): Promise<boolean>;
  addEvent(input: { incidentId: string; kind: IncidentEventKind; occurredAt: Date; detail: unknown }): Promise<void>;
  correctOpenedAt(incidentId: string, openedAt: Date): Promise<void>;
  setClosedAt(incidentId: string, closedAt: Date): Promise<void>;
}
