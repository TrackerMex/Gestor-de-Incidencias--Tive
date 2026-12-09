import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { RawEvent } from '@/processing/domain/worker-event.ts';
import type { RawEventQueue } from '@/processing/domain/event-queue.ts';
import type { ReadingStore } from '@/processing/domain/reading-store.ts';
import type { AlertStore } from '@/processing/domain/alert-store.ts';
import type { IncidentLifecycle } from '@/incidents/domain/incident-lifecycle.ts';
import { runWorkerLoop, type WorkerLoopDeps } from './worker-loop.ts';

const raw = (id: number): RawEvent => ({
  id,
  receiptId: `r-${id}`,
  receivedAt: new Date('2026-12-01T10:00:00.000Z'),
  source: 'webhook',
  payload: { DeviceId: `D-${id}`, EntryTimeEpoch: 1700000000000 },
  attempts: 0,
});

interface Harness {
  resets: number;
  claims: number[];
  sleeps: number[];
}

const makeDeps = (rows: RawEvent[][], failFirstClaim = false): { harness: Harness; deps: WorkerLoopDeps } => {
  const harness: Harness = { resets: 0, claims: [], sleeps: [] };
  let batch = 0;
  let calls = 0;
  const queue: RawEventQueue = {
    claimBatch: (limit: number) => {
      calls += 1;
      if (failFirstClaim && calls === 1) return Promise.reject(new Error('db caída'));
      harness.claims.push(limit);
      const next = rows[batch] ?? [];
      batch += 1;
      return Promise.resolve(next);
    },
    markDone: () => Promise.resolve(),
    markPending: () => Promise.resolve(),
    markError: () => Promise.resolve(),
    resetStuck: () => {
      harness.resets += 1;
      return Promise.resolve(0);
    },
  };
  const store = { upsert: () => Promise.resolve('inserted' as const) };
  return {
    harness,
    deps: {
      queue,
      readings: store as unknown as ReadingStore,
      alerts: store as unknown as AlertStore,
      incidents: {
        openFromAlert: () => Promise.resolve(),
        closeFromAlert: () => Promise.resolve(),
      } satisfies IncidentLifecycle,
      maxAttempts: 5,
      batchSize: 100,
      intervalMs: 50,
      timer: {
        sleep: (ms: number) => {
          harness.sleeps.push(ms);
          return new Promise<void>((resolve) => setTimeout(resolve, 5));
        },
      },
      shouldStop: () => harness.sleeps.length >= 2,
    },
  };
};

describe('R11: el bucle ejecuta ciclos al arrancar y cada intervalo hasta parar', () => {
  test('resetea pendientes, ejecuta el primer ciclo al arrancar y luego cada intervalo', async () => {
    const { harness, deps } = makeDeps([[raw(1), raw(2)], [raw(3)], []]);
    await runWorkerLoop(deps);
    assert.equal(harness.resets, 1);
    assert.deepEqual(harness.claims, [100, 100]);
    assert.deepEqual(harness.sleeps, [50, 50]);
  });

  test('si ya debe parar, solo resetea pendientes y no procesa nada', async () => {
    const { harness, deps } = makeDeps([[raw(1)]]);
    await runWorkerLoop({ ...deps, shouldStop: () => true });
    assert.equal(harness.resets, 1);
    assert.deepEqual(harness.claims, []);
  });

  test('un fallo del ciclo no detiene el bucle', async () => {
    const { harness, deps } = makeDeps([[], []], true);
    await runWorkerLoop(deps);
    assert.equal(harness.resets, 1);
    assert.deepEqual(harness.claims, [100]);
    assert.deepEqual(harness.sleeps, [50, 50]);
  });
});
