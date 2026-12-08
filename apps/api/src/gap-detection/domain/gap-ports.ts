import type { ActiveShipmentSnapshot } from '../../reconciliation/domain/reconciliation-types.ts';

/** Motivo interno de propuesta (el puerto de #7 recibe `startup` o `silence`). */
export type GapMotive = 'startup' | 'webhook_silence' | 'device_gap';

/** Lectura de la última recepción confirmada del webhook (R2). */
export interface WebhookReceptionReader {
  /** Mayor `received_at` original con `source = 'webhook'`; rechaza ante fallo. */
  getLastWebhookAt(): Promise<Date | null>;
}

/** Medición válida más reciente por par (R5). */
export interface ReadingProbe {
  /**
   * Mayor `entry_time` normalizado con `device_id`, `shipment_id` coincidentes
   * y `entry_time` entre `since` y `now`; `null` si no hay ninguna.
   */
  getLatestEntryTime(deviceId: string, shipmentId: string, since: Date, now: Date): Promise<Date | null>;
}
