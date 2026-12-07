import type { ReceivedDelivery } from './received-delivery.ts';

export interface SpooledDelivery extends ReceivedDelivery {}

/** El respaldo en disco no confirma una escritura durable. Sin detalles internos. */
export class SpoolUnavailableError extends Error {
  override name = 'SpoolUnavailableError';
}

/** Puerto de respaldo: cola durable en disco (un archivo por recepción). */
export interface SpoolStore {
  save(delivery: ReceivedDelivery): Promise<void>;
  list(): Promise<{
    readonly deliveries: readonly SpooledDelivery[];
    readonly corrupt: readonly string[];
  }>;
  remove(receiptId: string): Promise<void>;
}
