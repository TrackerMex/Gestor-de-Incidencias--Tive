import type { NormalizedAlert } from './normalize.ts';

/** Puerto de alertas: upsert idempotente por (`alert_id`, `is_closed`) (R4). */
export interface AlertStore {
  upsert(alert: NormalizedAlert): Promise<'inserted' | 'duplicate'>;
}
