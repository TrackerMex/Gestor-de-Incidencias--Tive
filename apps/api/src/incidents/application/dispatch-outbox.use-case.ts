import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import { TiveApiError, TiveAuthError, TiveRateLimitError } from '@/tive-api/domain/tive-errors.ts';
import type { OutboxStore } from '@/incidents/domain/operator-action-ports.ts';

export interface DispatchOutboxDeps {
  readonly store: OutboxStore;
  readonly tive: TiveApiClient;
  readonly now: () => Date;
  readonly workerId: string;
  readonly claimTtlMs: number;
  readonly maxAttempts: number;
  readonly backoffsMs: readonly [number, number, number, number];
}

export type DispatchResult = 'synced' | 'retrying' | 'failed' | 'superseded' | 'idle';

/**
 * Un ciclo de despacho del outbox (R9–R11): reclama un trabajo vencido,
 * comprueba que siga siendo el objetivo vigente, ejecuta el PUT con el
 * cliente compartido de #5 y persiste el resultado con backoff durable.
 * Los errores se clasifican y sanean; nunca viajan cuerpos ni secretos.
 */
export class DispatchOutboxJob {
  private readonly deps: DispatchOutboxDeps;

  constructor(deps: DispatchOutboxDeps) {
    this.deps = deps;
  }

  async execute(): Promise<DispatchResult> {
    const { store, now, workerId, claimTtlMs, maxAttempts } = this.deps;
    await store.failStuckExhausted(now(), maxAttempts);
    const job = await store.claimNext(now(), workerId, claimTtlMs, maxAttempts);
    if (job === null) return 'idle';
    const vigente = await store.getLatestTransition(job.incidentId);
    if (vigente === null || vigente.jobId !== job.id) {
      await store.supersedeJob(job.id, now());
      return 'superseded';
    }
    try {
      await this.deps.tive.updateAlertStatus(job.shipmentId, job.alertId, job.targetStatus);
    } catch (error) {
      const classified = classify(error);
      if (classified.definitive || job.attempts >= maxAttempts) {
        await store.finalize(job.id, { kind: 'failed', errorCode: classified.code }, now());
        return 'failed';
      }
      const waitMs = this.deps.backoffsMs[
        Math.min(Math.max(job.attempts - 1, 0), this.deps.backoffsMs.length - 1)
      ] as number;
      await store.finalize(
        job.id,
        { kind: 'retry', nextAttemptAt: new Date(now().getTime() + waitMs), errorCode: classified.code },
        now(),
      );
      return 'retrying';
    }
    await store.finalize(job.id, { kind: 'synced' }, now());
    return 'synced';
  }
}

const classify = (error: unknown): { definitive: boolean; code: string } => {
  if (error instanceof TiveAuthError) return { definitive: true, code: 'auth' };
  if (error instanceof TiveRateLimitError) return { definitive: false, code: 'http_429' };
  if (error instanceof TiveApiError) {
    const status = error.status;
    if (status === undefined) {
      return { definitive: false, code: isTimeout(error) ? 'timeout' : 'network' };
    }
    if (status >= 500) return { definitive: false, code: `http_${status}` };
    return { definitive: status !== 429, code: `http_${status}` };
  }
  if (isTimeout(error)) return { definitive: false, code: 'timeout' };
  return { definitive: false, code: 'network' };
};

const isTimeout = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) return false;
  const name = (error as { name?: unknown }).name;
  if (name === 'TimeoutError') return true;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' && /timed? ?out/i.test(message);
};
