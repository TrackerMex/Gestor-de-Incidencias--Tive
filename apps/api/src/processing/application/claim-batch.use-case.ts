import type { RawEvent } from '@/processing/domain/worker-event.ts';
import type { RawEventQueue } from '@/processing/domain/event-queue.ts';

/** Reclama un lote pendiente en FIFO (R1). El tope lo pone quien llama. */
export async function claimBatch(queue: RawEventQueue, limit: number): Promise<RawEvent[]> {
  return queue.claimBatch(limit);
}
