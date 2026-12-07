import type { RawEvent } from './worker-event.ts';

/** Puerto de la cola cruda: reclamar, marcar y recuperar pendientes (R1, R8, R10). */
export interface RawEventQueue {
  /** Reclama hasta `limit` filas `pending` en FIFO, marcándolas `processing`. */
  claimBatch(limit: number): Promise<RawEvent[]>;
  markDone(id: number): Promise<void>;
  markPending(id: number, attempts: number): Promise<void>;
  markError(id: number, attempts: number, reason: string): Promise<void>;
  /** Devuelve las filas `processing` a `pending`. Retorna cuántas movió. */
  resetStuck(): Promise<number>;
}
