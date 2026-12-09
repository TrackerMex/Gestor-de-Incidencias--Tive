import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { runOutboxLoop } from './outbox-consumer.ts';
import type { DispatchResult } from '@/incidents/application/dispatch-outbox.use-case.ts';

/** R11: el bucle despacha por ciclos con parada ordenada. */
describe('R11: runOutboxLoop despacha y respeta la parada', () => {
  test('ejecuta un despacho por ciclo y no inicia trabajo al cerrar', async () => {
    const calls: string[] = [];
    const sleeps: number[] = [];
    let stopped = false;
    let cycles = 0;
    await runOutboxLoop({
      dispatch: async () => {
        cycles += 1;
        calls.push(`dispatch-${cycles}`);
        if (cycles >= 2) stopped = true;
        return 'idle' as DispatchResult;
      },
      timer: {
        sleep: (ms: number) => {
          sleeps.push(ms);
          return Promise.resolve();
        },
      },
      intervalMs: 5000,
      shouldStop: () => stopped,
    });
    assert.deepEqual(calls, ['dispatch-1', 'dispatch-2']);
    assert.deepEqual(sleeps, [5000, 5000]);
  });

  test('un ciclo que falla no detiene el bucle', async () => {
    let calls = 0;
    let stopped = false;
    await runOutboxLoop({
      dispatch: async () => {
        calls += 1;
        if (calls === 1) throw new Error('caída transitoria');
        stopped = true;
        return 'idle' as DispatchResult;
      },
      timer: { sleep: () => Promise.resolve() },
      intervalMs: 10,
      shouldStop: () => stopped,
    });
    assert.equal(calls, 2);
  });
});
