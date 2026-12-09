import type { RawEvent } from '@/processing/domain/worker-event.ts';
import type { RawEventQueue } from '@/processing/domain/event-queue.ts';
import type { ReadingStore } from '@/processing/domain/reading-store.ts';
import type { AlertStore } from '@/processing/domain/alert-store.ts';
import type { IncidentLifecycle } from '@/incidents/domain/incident-lifecycle.ts';
import { WorkerError } from '@/processing/domain/worker-error.ts';
import { classifyEvent } from '@/processing/domain/classification.ts';
import { normalizeAlert, normalizeReading } from '@/processing/domain/normalize.ts';

export interface ProcessEventDeps {
  readonly queue: RawEventQueue;
  readonly readings: ReadingStore;
  readonly alerts: AlertStore;
  readonly incidents: IncidentLifecycle;
  readonly maxAttempts: number;
}

export type ProcessOutcome = 'done' | 'pending' | 'error';

/**
 * Procesa una fila reclamada: clasifica, normaliza, hace upsert y abre o
 * cierra la incidencia (R2–R4, R6, R7), y la marca según el resultado (R8).
 * Los fallos permanentes van directos a `error`; los transitorios reintentan
 * hasta `maxAttempts`. Nunca lanza por el contenido del evento.
 */
export async function processEvent(deps: ProcessEventDeps, raw: RawEvent): Promise<ProcessOutcome> {
  const attempts = raw.attempts + 1;
  try {
    const kind = classifyEvent(raw.payload);
    if (kind === 'unknown-shape') {
      await deps.queue.markError(raw.id, attempts, 'unknown-shape');
      return 'error';
    }
    if (kind === 'reading') {
      const normalized = normalizeReading(raw);
      await deps.readings.upsert(normalized);
    } else {
      const normalized = normalizeAlert(raw);
      await deps.alerts.upsert(normalized);
      const identity = {
        alertId: normalized.alertId,
        deviceId: normalized.deviceId,
        shipmentId: normalized.shipmentId,
        occurredAt: normalized.occurredAt,
        source: normalized.source,
      };
      if (normalized.isClosed) {
        await deps.incidents.closeFromAlert({ ...identity, occurredAt: identity.occurredAt ?? raw.receivedAt });
      } else {
        await deps.incidents.openFromAlert({ ...identity, occurredAt: identity.occurredAt ?? raw.receivedAt });
      }
    }
    await deps.queue.markDone(raw.id);
    return 'done';
  } catch (error) {
    if (error instanceof WorkerError) {
      await deps.queue.markError(raw.id, attempts, error.reason);
      return 'error';
    }
    if (attempts >= deps.maxAttempts) {
      await deps.queue.markError(raw.id, attempts, 'unexpected');
      return 'error';
    }
    await deps.queue.markPending(raw.id, attempts);
    return 'pending';
  }
}
