import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { runReconciliationLoop } from './reconciliation-loop.ts';
import type { ReconciliationTrigger } from '@/reconciliation/domain/reconciliation-ports.ts';
import type { ReconciliationTriggerInput } from '@/reconciliation/domain/reconciliation-types.ts';

/** R6: bucle automático cada intervalo, sin ronda inmediata al arrancar y con parada limpia. */
describe('R6: el bucle programa rondas scheduled sin ráfaga inicial', () => {
  test('espera el intervalo antes de la primera ronda y dispara scope full scheduled', async () => {
    const inputs: ReconciliationTriggerInput[] = [];
    const sleeps: number[] = [];
    let rounds = 0;
    let stopped = false;
    const trigger: ReconciliationTrigger = {
      requestRun: (input) => {
        inputs.push(input);
        rounds += 1;
        if (rounds >= 2) stopped = true;
        return Promise.resolve({ status: 'busy' });
      },
    };
    await runReconciliationLoop({
      trigger,
      timer: {
        sleep: (ms: number) => {
          sleeps.push(ms);
          return Promise.resolve();
        },
      },
      intervalMs: 900_000,
      shouldStop: () => stopped,
    });
    assert.deepEqual(sleeps, [900_000, 900_000]);
    assert.deepEqual(inputs, [
      { scope: { kind: 'full' }, reason: 'scheduled' },
      { scope: { kind: 'full' }, reason: 'scheduled' },
    ]);
  });

  test('la parada durante la espera no inicia rondas nuevas', async () => {
    let rounds = 0;
    let stopped = false;
    const trigger: ReconciliationTrigger = {
      requestRun: () => {
        rounds += 1;
        return Promise.resolve({ status: 'busy' });
      },
    };
    await runReconciliationLoop({
      trigger,
      timer: {
        sleep: () => {
          stopped = true;
          return Promise.resolve();
        },
      },
      intervalMs: 900_000,
      shouldStop: () => stopped,
    });
    assert.equal(rounds, 0);
  });

  test('un disparo que falla no detiene el bucle', async () => {
    let calls = 0;
    let stopped = false;
    const trigger: ReconciliationTrigger = {
      requestRun: () => {
        calls += 1;
        if (calls === 1) return Promise.reject(new Error('candado caído'));
        stopped = true;
        return Promise.resolve({ status: 'busy' });
      },
    };
    await runReconciliationLoop({
      trigger,
      timer: { sleep: () => Promise.resolve() },
      intervalMs: 1000,
      shouldStop: () => stopped,
    });
    assert.equal(calls, 2);
  });
});
