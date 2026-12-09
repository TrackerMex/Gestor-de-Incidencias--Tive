import type { DispatchResult } from '@/incidents/application/dispatch-outbox.use-case.ts';

export interface OutboxTimer {
  sleep(ms: number): Promise<void>;
}

export interface OutboxConsumerDeps {
  readonly dispatch: () => Promise<DispatchResult>;
  readonly timer: OutboxTimer;
  readonly intervalMs: number;
  readonly shouldStop: () => boolean;
}

/**
 * Bucle del consumidor del outbox: despacha un trabajo por ciclo y espera el
 * intervalo desde el fin del anterior. Un ciclo que falla no detiene el bucle;
 * la parada no inicia trabajos nuevos pero deja terminar el activo.
 */
export async function runOutboxLoop(deps: OutboxConsumerDeps): Promise<void> {
  while (!deps.shouldStop()) {
    try {
      await deps.dispatch();
    } catch {
      // Se reintenta en el siguiente intervalo sin tumbar el bucle.
    }
    await deps.timer.sleep(deps.intervalMs);
    if (deps.shouldStop()) break;
  }
}
