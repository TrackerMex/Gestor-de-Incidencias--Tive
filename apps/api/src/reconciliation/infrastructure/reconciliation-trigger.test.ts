import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import type { ReconciliationLock, ReconciliationRoundRunner } from '@/reconciliation/domain/reconciliation-ports.ts';
import { ReconciliationTriggerService } from './reconciliation-trigger.ts';

const fakeTive = {} as TiveApiClient;

const makeLock = (initiallyHeld: boolean): ReconciliationLock & { calls: string[] } => {
  let held = initiallyHeld;
  const calls: string[] = [];
  return {
    calls,
    tryAcquire: () => {
      calls.push('tryAcquire');
      if (held) return Promise.resolve(false);
      held = true;
      return Promise.resolve(true);
    },
    release: () => {
      calls.push('release');
      held = false;
      return Promise.resolve();
    },
  };
};

const makeRunner = (): ReconciliationRoundRunner & { runs: number } => {
  const runner = {
    runs: 0,
    run: () => {
      runner.runs += 1;
      return Promise.resolve({
        runId: 'run-1',
        reason: 'manual' as const,
        status: 'ok' as const,
        startedAt: new Date('2026-12-08T00:00:00.000Z'),
        finishedAt: new Date('2026-12-08T00:01:00.000Z'),
        shipmentsProcessed: 0,
        shipmentsFailed: 0,
        readingsRecovered: 0,
        alertsRecovered: 0,
        incidentsAffected: 0,
        parkedShipments: [],
        errors: [],
        discrepancies: [],
      });
    },
  };
  return runner;
};

/** R1: la puerta `ReconciliationTrigger` devuelve `accepted`, `busy` o `unavailable`. */
describe('R1: el trigger admite, rechaza por ocupación o por indisponibilidad', () => {
  test('candado libre → accepted con runId y la ronda corre en segundo plano', async () => {
    const lock = makeLock(false);
    const runner = makeRunner();
    const trigger = new ReconciliationTriggerService({
      enabled: true,
      tive: fakeTive,
      lock,
      rounds: runner,
      now: () => new Date('2026-12-08T00:00:00.000Z'),
      newId: () => 'run-1',
    });
    const result = await trigger.requestRun({ scope: { kind: 'full' }, reason: 'manual' });
    assert.equal(result.status, 'accepted');
    if (result.status === 'accepted') {
      assert.equal(result.runId, 'run-1');
      assert.deepEqual(result.startedAt, new Date('2026-12-08T00:00:00.000Z'));
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(runner.runs, 1);
    assert.deepEqual(lock.calls, ['tryAcquire', 'release']);
  });

  test('candado ocupado → busy sin llamar a Tive ni guardar nada', async () => {
    const lock = makeLock(true);
    const runner = makeRunner();
    const trigger = new ReconciliationTriggerService({ enabled: true, tive: fakeTive, lock, rounds: runner });
    const result = await trigger.requestRun({ scope: { kind: 'full' }, reason: 'scheduled' });
    assert.deepEqual(result, { status: 'busy' });
    assert.equal(runner.runs, 0);
    assert.deepEqual(lock.calls, ['tryAcquire']);
  });

  test('desactivado o sin Tive → unavailable sin tocar el candado', async () => {
    for (const deps of [
      { enabled: false, tive: fakeTive },
      { enabled: true, tive: null },
    ]) {
      const lock = makeLock(false);
      const runner = makeRunner();
      const trigger = new ReconciliationTriggerService({ ...deps, lock, rounds: runner });
      const result = await trigger.requestRun({ scope: { kind: 'full' }, reason: 'scheduled' });
      assert.deepEqual(result, { status: 'unavailable' });
      assert.equal(runner.runs, 0);
      assert.deepEqual(lock.calls, []);
    }
  });

  test('un fallo del candado se propaga sin lanzar la ronda', async () => {
    const runner = makeRunner();
    const lock: ReconciliationLock = {
      tryAcquire: () => Promise.reject(new Error('db caída')),
      release: () => Promise.resolve(),
    };
    const trigger = new ReconciliationTriggerService({ enabled: true, tive: fakeTive, lock, rounds: runner });
    await assert.rejects(trigger.requestRun({ scope: { kind: 'full' }, reason: 'scheduled' }), /db caída/);
    assert.equal(runner.runs, 0);
  });
});
