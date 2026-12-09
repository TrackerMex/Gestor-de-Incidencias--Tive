import type { ReconciliationTrigger } from '@/reconciliation/domain/reconciliation-ports.ts';

export interface ReconciliationTimer {
  sleep(ms: number): Promise<void>;
}

export interface ReconciliationLoopDeps {
  readonly trigger: ReconciliationTrigger;
  readonly timer: ReconciliationTimer;
  readonly intervalMs: number;
  readonly shouldStop: () => boolean;
}

/**
 * Bucle automático de conciliación (R6): espera el intervalo antes de cada
 * ronda (sin ronda inmediata al arrancar; la temprana la dispara #8 vía
 * `ReconciliationTrigger`), dispara con alcance total y motivo `scheduled`,
 * y omite el ciclo si hay una ronda en curso (`busy`). Un disparo que falla
 * no detiene el bucle; la parada no inicia rondas nuevas.
 */
export async function runReconciliationLoop(deps: ReconciliationLoopDeps): Promise<void> {
  while (!deps.shouldStop()) {
    await deps.timer.sleep(deps.intervalMs);
    if (deps.shouldStop()) break;
    try {
      await deps.trigger.requestRun({ scope: { kind: 'full' }, reason: 'scheduled' });
    } catch {
      // Se reintenta en el siguiente intervalo sin tumbar el bucle.
    }
  }
}
