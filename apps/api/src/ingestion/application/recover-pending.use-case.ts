import type { ReceiptStore } from '@/ingestion/domain/receipt-store.ts';
import type { SpoolStore } from '@/ingestion/domain/spool-store.ts';
import type { IngestionLogger } from '@/ingestion/domain/ingestion-log.ts';

export interface RecoverPendingDeps {
  readonly store: ReceiptStore;
  readonly spool: SpoolStore;
  readonly log: IngestionLogger;
}

export interface RecoveryReport {
  readonly recovered: number;
  readonly kept: number;
  readonly corrupt: number;
}

/**
 * Reintenta cada respaldo pendiente con el puerto primario (R7): conserva
 * `receipt_id` y `received_at`, escribe `source = 'webhook'` (lo hace el
 * adaptador) y retira el archivo solo tras confirmar la fila o que ya
 * existe (`duplicate`, R8). Los ilegibles se conservan y se registran.
 */
export async function recoverPendingOnce(deps: RecoverPendingDeps): Promise<RecoveryReport> {
  let listed;
  try {
    listed = await deps.spool.list();
  } catch {
    deps.log.log({ category: 'recovery_failed' });
    return { recovered: 0, kept: 0, corrupt: 0 };
  }
  let recovered = 0;
  let kept = 0;
  for (const delivery of listed.deliveries) {
    try {
      await deps.store.save(delivery);
      await deps.spool.remove(delivery.receiptId);
      deps.log.log({ receipt_id: delivery.receiptId, category: 'recovered' });
      recovered += 1;
    } catch {
      deps.log.log({ receipt_id: delivery.receiptId, category: 'recovery_failed' });
      kept += 1;
    }
  }
  for (const _name of listed.corrupt) {
    deps.log.log({ category: 'spool_corrupt' });
  }
  return { recovered, kept, corrupt: listed.corrupt.length };
}
