import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { RawEvent } from '@/processing/domain/worker-event.ts';
import type { RawEventQueue } from '@/processing/domain/event-queue.ts';
import type { ReadingStore } from '@/processing/domain/reading-store.ts';
import type { AlertStore } from '@/processing/domain/alert-store.ts';
import type { IncidentLifecycle } from '@/incidents/domain/incident-lifecycle.ts';
import { processEvent, type ProcessEventDeps } from './process-event.use-case.ts';

const raw = (payload: unknown, attempts = 0): RawEvent => ({
  id: 1,
  receiptId: '11111111-2222-3333-4444-555555555555',
  receivedAt: new Date('2026-12-07T12:00:00.000Z'),
  source: 'webhook',
  payload,
  attempts,
});

interface Calls {
  readonly markedDone: number[];
  readonly markedPending: Array<{ id: number; attempts: number }>;
  readonly markedError: Array<{ id: number; attempts: number; reason: string }>;
  upsertedReadings: number;
  upsertedAlerts: number;
  opened: number;
  closed: number;
}

const makeDeps = (
  overrides: {
    failStore?: boolean;
    failTimes?: number;
    maxAttempts?: number;
  } = {},
): { deps: ProcessEventDeps; calls: Calls } => {
  const calls: Calls = {
    markedDone: [],
    markedPending: [],
    markedError: [],
    upsertedReadings: 0,
    upsertedAlerts: 0,
    opened: 0,
    closed: 0,
  };
  let failuresLeft = overrides.failTimes ?? (overrides.failStore === true ? Number.MAX_SAFE_INTEGER : 0);
  const maybeFail = (): void => {
    if (failuresLeft > 0) {
      failuresLeft -= 1;
      throw new Error('boom inesperado');
    }
  };
  const deps: ProcessEventDeps = {
    queue: {
      claimBatch: () => Promise.resolve([]),
      markDone: (id: number) => {
        calls.markedDone.push(id);
        return Promise.resolve();
      },
      markPending: (id: number, attempts: number) => {
        calls.markedPending.push({ id, attempts });
        return Promise.resolve();
      },
      markError: (id: number, attempts: number, reason: string) => {
        calls.markedError.push({ id, attempts, reason });
        return Promise.resolve();
      },
      resetStuck: () => Promise.resolve(0),
    } satisfies RawEventQueue,
    readings: {
      upsert: () => {
        maybeFail();
        calls.upsertedReadings += 1;
        return Promise.resolve('inserted' as const);
      },
    } satisfies ReadingStore,
    alerts: {
      upsert: () => {
        maybeFail();
        calls.upsertedAlerts += 1;
        return Promise.resolve('inserted' as const);
      },
    } satisfies AlertStore,
    incidents: {
      openFromAlert: () => {
        calls.opened += 1;
        return Promise.resolve();
      },
      closeFromAlert: () => {
        calls.closed += 1;
        return Promise.resolve();
      },
    } satisfies IncidentLifecycle,
    maxAttempts: overrides.maxAttempts ?? 5,
  };
  return { deps, calls };
};

describe('R8: el worker marca done o reintenta con tope', () => {
  test('éxito de lectura marca done sin tocar alertas ni incidencias', async () => {
    const { deps, calls } = makeDeps();
    const outcome = await processEvent(deps, raw({ DeviceId: 'D-1', EntryTimeEpoch: 1700000000000 }));
    assert.equal(outcome, 'done');
    assert.deepEqual(calls.markedDone, [1]);
    assert.equal(calls.upsertedReadings, 1);
    assert.equal(calls.upsertedAlerts, 0);
    assert.equal(calls.opened + calls.closed, 0);
  });

  test('éxito de alerta abre incidencia y marca done', async () => {
    const { deps, calls } = makeDeps();
    const outcome = await processEvent(
      deps,
      raw({ Alert: { AlertId: 'a1', IsClosed: false, DeviceId: 'D-1' }, RealDate: '2026-12-01T10:00:00Z' }),
    );
    assert.equal(outcome, 'done');
    assert.equal(calls.upsertedAlerts, 1);
    assert.equal(calls.opened, 1);
    assert.deepEqual(calls.markedDone, [1]);
  });

  test('forma desconocida va directa a error con código, sin escribir nada', async () => {
    const { deps, calls } = makeDeps();
    const outcome = await processEvent(deps, raw({ Cosa: 1 }));
    assert.equal(outcome, 'error');
    assert.deepEqual(calls.markedError, [{ id: 1, attempts: 1, reason: 'unknown-shape' }]);
    assert.equal(calls.upsertedReadings + calls.upsertedAlerts, 0);
  });

  test('fallo transitorio reintenta con attempts+1 y al tope aparca con unexpected', async () => {
    const first = makeDeps({ failStore: true, maxAttempts: 5 });
    assert.equal(await processEvent(first.deps, raw({ DeviceId: 'D-1', EntryTimeEpoch: 1 }, 0)), 'pending');
    assert.deepEqual(first.calls.markedPending, [{ id: 1, attempts: 1 }]);

    const last = makeDeps({ failStore: true, maxAttempts: 5 });
    assert.equal(await processEvent(last.deps, raw({ DeviceId: 'D-1', EntryTimeEpoch: 1 }, 4)), 'error');
    assert.deepEqual(last.calls.markedError, [{ id: 1, attempts: 5, reason: 'unexpected' }]);
  });

  test('payload sin forma válida va directo a error con unknown-shape', async () => {
    const { deps, calls } = makeDeps();
    const outcome = await processEvent(deps, raw({ EntryTimeEpoch: 1 }));
    assert.equal(outcome, 'error');
    assert.deepEqual(calls.markedError, [{ id: 1, attempts: 1, reason: 'unknown-shape' }]);
  });

  test('el veneno no lanza: el ciclo puede seguir con la siguiente fila', async () => {
    const { deps } = makeDeps();
    await assert.doesNotReject(processEvent(deps, raw({ Cosa: 1 })));
    await assert.doesNotReject(processEvent(deps, raw({ DeviceId: 'D-1', EntryTimeEpoch: 1 })));
  });
});
