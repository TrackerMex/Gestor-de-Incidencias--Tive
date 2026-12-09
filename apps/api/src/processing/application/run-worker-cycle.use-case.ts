import type { RawEventQueue } from '@/processing/domain/event-queue.ts';
import type { ReadingStore } from '@/processing/domain/reading-store.ts';
import type { AlertStore } from '@/processing/domain/alert-store.ts';
import type { IncidentLifecycle } from '@/incidents/domain/incident-lifecycle.ts';
import { claimBatch } from './claim-batch.use-case.ts';
import { processEvent } from './process-event.use-case.ts';

export interface RunWorkerCycleDeps {
  readonly queue: RawEventQueue;
  readonly readings: ReadingStore;
  readonly alerts: AlertStore;
  readonly incidents: IncidentLifecycle;
  readonly maxAttempts: number;
  readonly batchSize: number;
}

export interface WorkerCycleReport {
  readonly claimed: number;
  readonly done: number;
  readonly errored: number;
}

/** Un ciclo: reclama hasta `batchSize` en FIFO y procesa cada fila (R8, R11). */
export async function runWorkerCycle(deps: RunWorkerCycleDeps): Promise<WorkerCycleReport> {
  const claimed = await claimBatch(deps.queue, deps.batchSize);
  let done = 0;
  let errored = 0;
  for (const event of claimed) {
    try {
      const outcome = await processEvent(deps, event);
      if (outcome === 'done') done += 1;
      if (outcome === 'error') errored += 1;
    } catch {
      errored += 1;
    }
  }
  return { claimed: claimed.length, done, errored };
}
