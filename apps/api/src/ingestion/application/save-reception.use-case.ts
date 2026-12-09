import type { ReceivedDelivery, SaveOutcome } from '@/ingestion/domain/received-delivery.ts';
import type { ReceiptStore } from '@/ingestion/domain/receipt-store.ts';
import type { SpoolStore } from '@/ingestion/domain/spool-store.ts';
import type { IngestionLogger } from '@/ingestion/domain/ingestion-log.ts';

/** Ambos destinos (Postgres y disco) dejaron la escritura sin confirmar. */
export class BothDestinationsFailedError extends Error {
  override name = 'BothDestinationsFailedError';
}

export interface SaveReceptionDeps {
  readonly store: ReceiptStore;
  readonly spool: SpoolStore;
  readonly log: IngestionLogger;
  /** Plazo único en ms que cubre espera de conexión y consulta (R6). */
  readonly dbTimeoutMs: number;
}

/** Corre `task` con un único plazo; si expira, rechaza sin dejar el timer vivo. */
const withTimeout = async <T>(task: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`plazo de ${ms} ms agotado`)), ms);
        timer.unref?.();
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
};

/**
 * Guarda una recepción: primero el primario con plazo único; si falla o no
 * confirma, respalda en disco; si tampoco confirma, lanza
 * `BothDestinationsFailedError`. Cualquier error del primario deriva al
 * respaldo (al menos una vez): la idempotencia la da `receipt_id` (R8).
 */
export async function saveReception(
  delivery: ReceivedDelivery,
  deps: SaveReceptionDeps,
): Promise<SaveOutcome> {
  try {
    await withTimeout(deps.store.save(delivery), deps.dbTimeoutMs);
    deps.log.log({ receipt_id: delivery.receiptId, category: 'stored', httpStatus: 200 });
    return 'stored';
  } catch {
    try {
      await deps.spool.save(delivery);
    } catch {
      deps.log.log({ receipt_id: delivery.receiptId, category: 'both_failed', httpStatus: 500 });
      throw new BothDestinationsFailedError('ningún destino confirmó la recepción');
    }
    deps.log.log({ receipt_id: delivery.receiptId, category: 'spooled', httpStatus: 200 });
    return 'spooled';
  }
}
