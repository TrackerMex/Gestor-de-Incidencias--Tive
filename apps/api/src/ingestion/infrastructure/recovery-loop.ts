import type { ReceiptStore } from '@/ingestion/domain/receipt-store.ts';
import type { SpoolStore } from '@/ingestion/domain/spool-store.ts';
import type { IngestionLogger } from '@/ingestion/domain/ingestion-log.ts';
import { recoverPendingOnce } from '@/ingestion/application/recover-pending.use-case.ts';

export interface RecoveryTimer {
  sleep(ms: number): Promise<void>;
}

export const realRecoveryTimer: RecoveryTimer = {
  sleep: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export interface RecoveryLoopDeps {
  readonly store: ReceiptStore;
  readonly spool: SpoolStore;
  readonly log: IngestionLogger;
  /** Milisegundos entre el fin de un ciclo y el inicio del siguiente (R7). */
  readonly intervalMs: number;
  readonly timer: RecoveryTimer;
  readonly shouldStop: () => boolean;
}

/**
 * Intenta recuperar al arrancar y después de cada intervalo contado desde el
 * fin del ciclo anterior. Un ciclo que lanza no detiene el bucle: se
 * registra y se sigue con el siguiente intervalo.
 */
export async function runRecoveryLoop(deps: RecoveryLoopDeps): Promise<void> {
  await recoverPendingOnce(deps).catch(() => {
    deps.log.log({ category: 'recovery_failed' });
  });
  while (!deps.shouldStop()) {
    await deps.timer.sleep(deps.intervalMs);
    if (deps.shouldStop()) break;
    await recoverPendingOnce(deps).catch(() => {
      deps.log.log({ category: 'recovery_failed' });
    });
  }
}
