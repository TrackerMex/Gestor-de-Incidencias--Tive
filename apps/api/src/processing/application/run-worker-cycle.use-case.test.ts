import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { RawEvent } from '@/processing/domain/worker-event.ts';
import type { RawEventQueue } from '@/processing/domain/event-queue.ts';
import type { ReadingStore } from '@/processing/domain/reading-store.ts';
import type { AlertStore } from '@/processing/domain/alert-store.ts';
import type { IncidentLifecycle } from '@/incidents/domain/incident-lifecycle.ts';
import { runWorkerCycle, type RunWorkerCycleDeps } from './run-worker-cycle.use-case.ts';

const raw = (id: number, payload: unknown, attempts = 0): RawEvent => ({
  id,
  receiptId: `r-${id}`,
  receivedAt: new Date('2026-12-01T10:00:00.000Z'),
  source: 'webhook',
  payload,
  attempts,
});

interface Harness {
  readonly limits: number[];
  readonly done: number[];
}

const makeDeps = (rows: RawEvent[][], failUpsertOnce = false): { deps: RunWorkerCycleDeps; harness: Harness } => {
  const harness: Harness = { limits: [], done: [] };
  let batch = 0;
  let failuresLeft = failUpsertOnce ? 1 : 0;
  const queue: RawEventQueue = {
    claimBatch: (limit: number) => {
      harness.limits.push(limit);
      const next = rows[batch] ?? [];
      batch += 1;
      return Promise.resolve(next);
    },
    markDone: (id: number) => {
      harness.done.push(id);
      return Promise.resolve();
    },
    markPending: () => Promise.resolve(),
    markError: () => Promise.resolve(),
    resetStuck: () => Promise.resolve(0),
  };
  const bomb = (): void => {
    if (failuresLeft > 0) {
      failuresLeft -= 1;
      throw new Error('boom inesperado');
    }
  };
  return {
    harness,
    deps: {
      queue,
      readings: { upsert: () => (bomb(), Promise.resolve('inserted' as const)) } as unknown as ReadingStore,
      alerts: { upsert: () => (bomb(), Promise.resolve('inserted' as const)) } as unknown as AlertStore,
      incidents: {
        openFromAlert: () => Promise.resolve(),
        closeFromAlert: () => Promise.resolve(),
      } satisfies IncidentLifecycle,
      maxAttempts: 5,
      batchSize: 100,
    },
  };
};

const reading = (id: number): RawEvent => raw(id, { DeviceId: `D-${id}`, EntryTimeEpoch: 1700000000000 + id });

describe('R11: el ciclo reclama hasta batchSize en FIFO y devuelve conteos', () => {
  test('pasa el tope al claim y cuenta done/errored', async () => {
    const { deps, harness } = makeDeps([[reading(1), reading(2)]]);
    const report = await runWorkerCycle({ ...deps, batchSize: 10 });
    assert.deepEqual(report, { claimed: 2, done: 2, errored: 0 });
    assert.deepEqual(harness.limits, [10]);
    assert.deepEqual(
      [...harness.done].sort((a, b) => a - b),
      [1, 2],
    );
  });

  test('un fallo inesperado del upsert cuenta como error sin abortar el ciclo', async () => {
    const { deps } = makeDeps([[reading(1), reading(2)]], true);
    const report = await runWorkerCycle({ ...deps, maxAttempts: 1 });
    assert.deepEqual(report, { claimed: 2, done: 1, errored: 1 });
  });
});
