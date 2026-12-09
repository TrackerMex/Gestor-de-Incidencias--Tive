import type { RawEventQueue } from '@/processing/domain/event-queue.ts';
import type { ReadingStore } from '@/processing/domain/reading-store.ts';
import type { AlertStore } from '@/processing/domain/alert-store.ts';
import type { IncidentLifecycle } from '@/incidents/domain/incident-lifecycle.ts';
import { runWorkerCycle, type RunWorkerCycleDeps } from '@/processing/application/run-worker-cycle.use-case.ts';

export interface WorkerTimer {
  sleep(ms: number): Promise<void>;
}

export const realWorkerTimer: WorkerTimer = {
  sleep: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export interface WorkerLoopDeps extends Omit<RunWorkerCycleDeps, 'batchSize'> {
  readonly batchSize: number;
  readonly intervalMs: number;
  readonly timer: WorkerTimer;
  readonly shouldStop: () => boolean;
}

/**
 * Bucle del worker (R11): recupera pendientes al arrancar y ejecuta un ciclo
 * al arrancar y después de cada intervalo contado desde el fin del anterior.
 * Un ciclo que falla no detiene el bucle; la parada espera el ciclo activo.
 */
export async function runWorkerLoop(deps: WorkerLoopDeps): Promise<void> {
  try {
    await deps.queue.resetStuck();
  } catch {
    // Sigue al primer ciclo: si la base falla, el ciclo lo intentará de nuevo.
  }
  while (!deps.shouldStop()) {
    try {
      await runWorkerCycle(deps);
    } catch {
      // No aborta el bucle: se reintenta en el siguiente intervalo.
    }
    await deps.timer.sleep(deps.intervalMs);
    if (deps.shouldStop()) break;
  }
}
