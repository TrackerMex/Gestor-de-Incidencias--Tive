/** Tipos del dominio de conciliación (#7): ronda, disparo y resumen. Puros, sin IO. */

/** Alcance de una ronda: todos los envíos activos o uno puntual (pedido de #8). */
export type ReconciliationScope =
  | { readonly kind: 'full' }
  | { readonly kind: 'shipment'; readonly shipmentId: string };

/** Motivo del disparo: programada, manual, arranque tras caída o silencio (#8). */
export type ReconciliationReason = 'scheduled' | 'manual' | 'startup' | 'silence';

/** Entrada de la puerta compartida con #8. */
export interface ReconciliationTriggerInput {
  readonly scope: ReconciliationScope;
  readonly reason: ReconciliationReason;
}

/** Salida de la puerta (vinculante 2026-12-07): solo tres resultados. */
export type ReconciliationTriggerResult =
  | { readonly status: 'accepted'; readonly runId: string; readonly startedAt: Date }
  | { readonly status: 'busy' }
  | { readonly status: 'unavailable' };

/** Error parcial de un envío dentro de una ronda (códigos, nunca mensajes). */
export interface ReconciliationErrorItem {
  readonly shipmentId: string;
  readonly code: 'tive_unavailable' | 'tive_rejected' | 'store_failed' | 'unexpected';
}

/** Resumen de una ronda admitida (R5, R7). */
export interface ReconciliationRoundResult {
  readonly runId: string;
  readonly reason: ReconciliationReason;
  readonly status: 'ok' | 'partial' | 'failed';
  readonly startedAt: Date;
  readonly finishedAt: Date;
  readonly shipmentsProcessed: number;
  readonly shipmentsFailed: number;
  readonly readingsRecovered: number;
  readonly alertsRecovered: number;
  readonly incidentsAffected: number;
  readonly parkedShipments: string[];
  readonly errors: readonly ReconciliationErrorItem[];
  readonly discrepancies: readonly string[];
}

/** Última ronda para `GET /api/reconciliation/status` (R7, resumen en `sync_checkpoints`). */
export interface ReconciliationLastRun extends ReconciliationRoundResult {
  readonly kind: 'last_run';
}

/** Estado del checkpoint por envío (`sync_checkpoints`, R5). */
export interface ShipmentCheckpointState {
  readonly shipmentId: string;
  readonly cursorAt: Date;
  /** Fallos consecutivos; a cero ante cualquier éxito (vinculante 2026-12-07). */
  readonly consecutiveFailures: number;
  readonly parked: boolean;
  readonly parkedAt: Date | null;
  readonly lastAttemptAt: Date | null;
  /** Consulta final ya ejecutada: no se vuelve a consultar (R3). */
  readonly closed: boolean;
}

/** Dispositivo de un envío activo con su intervalo de reporte (R10). */
export interface ActiveShipmentDevice {
  readonly deviceId: string;
  /** Primera observación local confirmada del par; se conserva mientras siga confirmado. */
  readonly activeSince: Date;
  /** Minutos del `transmissionInterval`; `null` si falla, falta o es inválido. */
  readonly transmissionIntervalMinutes: number | null;
}

/** Envío activo de la instantánea para #8 (R10). */
export interface ActiveShipmentEntry {
  readonly shipmentId: string;
  readonly publicShipmentId: string | null;
  /** Inicio documentado del envío cuando se conoce; `null` en caso contrario. */
  readonly startedAt: Date | null;
  readonly devices: readonly ActiveShipmentDevice[];
  /** `true` si ni el listado ni el detalle confirmaron dispositivos. */
  readonly devicesUnknown: boolean;
}

/** Instantánea completa de envíos activos (`reconciliation_active_shipment_context`, R10). */
export interface ActiveShipmentSnapshot {
  readonly accountId: string;
  readonly observedAt: Date;
  readonly shipments: readonly ActiveShipmentEntry[];
}
