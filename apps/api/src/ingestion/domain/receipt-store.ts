import type { ReceivedDelivery } from './received-delivery.ts';

export type PrimaryResult = 'stored' | 'duplicate';

/** El destino primario no confirma (caída, plazo agotado o error). Sin detalles internos. */
export class PrimaryUnavailableError extends Error {
  override name = 'PrimaryUnavailableError';
}

/** Puerto primario: escribe en `tive_events_raw` (contrato de #2). */
export interface ReceiptStore {
  save(delivery: ReceivedDelivery): Promise<PrimaryResult>;
}
