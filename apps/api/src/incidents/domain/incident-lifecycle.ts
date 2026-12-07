/** Puerto del ciclo de vida de incidencias: lo consume `processing`, lo implementa `incidents/application` (R6, R7). */
export interface AlertLifecycleIdentity {
  readonly alertId: string;
  readonly deviceId: string;
  readonly shipmentId: string | null;
  readonly occurredAt: Date;
  readonly source: string;
}

export interface IncidentLifecycle {
  openFromAlert(alert: AlertLifecycleIdentity): Promise<void>;
  closeFromAlert(alert: AlertLifecycleIdentity): Promise<void>;
}
