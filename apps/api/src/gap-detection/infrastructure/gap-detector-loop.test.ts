import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { runGapLoop } from './gap-detector-loop.ts';

interface ManualTimer {
  sleep(ms: number): Promise<void>;
  pending(): number;
  advance(): void;
}

const manualTimer = (): ManualTimer => {
  const waiters: Array<() => void> = [];
  return {
    pending: () => waiters.length,
    sleep: () =>
      new Promise<void>((resolve) => {
        waiters.push(resolve);
      }),
    advance: () => {
      waiters.splice(0).forEach((resolve) => resolve());
    },
  };
};

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

/** R12: evaluación inmediata al arrancar, ciclos no superpuestos y parada limpia. */
describe('R12: el bucle evalúa al arrancar sin solapar ni esperar tiempo real', () => {
  test('primera evaluación inmediata y espera entre ciclos', async () => {
    const timer = manualTimer();
    const calls: string[] = [];
    let stopped = false;
    let cycles = 0;
    const done = runGapLoop({
      detector: {
        evaluate: () => {
          cycles += 1;
          calls.push(`evaluate-${cycles}`);
          if (cycles >= 2) stopped = true;
          return Promise.resolve({} as never);
        },
      },
      timer,
      intervalMs: 30_000,
      shouldStop: () => stopped,
    });
    await tick();
    assert.deepEqual(calls, ['evaluate-1']);
    timer.advance();
    await tick();
    timer.advance();
    await done;
    assert.deepEqual(calls, ['evaluate-1', 'evaluate-2']);
  });

  test('una evaluación lenta no se solapa con la siguiente', async () => {
    const timer = manualTimer();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const starts: string[] = [];
    let concurrent = 0;
    let maxConcurrent = 0;
    let stopped = false;
    let finished = false;
    const done = runGapLoop({
      detector: {
        evaluate: async () => {
          starts.push(`start-${starts.length + 1}`);
          concurrent += 1;
          maxConcurrent = Math.max(maxConcurrent, concurrent);
          if (starts.length === 1) {
            timer.advance();
            timer.advance();
            await gate;
          } else {
            stopped = true;
          }
          concurrent -= 1;
          return {} as never;
        },
      },
      timer,
      intervalMs: 30_000,
      shouldStop: () => stopped,
    });
    void done.then(() => {
      finished = true;
    });
    await tick();
    await tick();
    assert.deepEqual(starts, ['start-1']);
    release();
    for (let i = 0; i < 20 && !finished; i += 1) {
      timer.advance();
      await tick();
    }
    await done;
    assert.deepEqual(starts, ['start-1', 'start-2']);
    assert.equal(maxConcurrent, 1);
  });

  test('una evaluación que falla no detiene el bucle y parar no inicia otra', async () => {
    const timer = manualTimer();
    let calls = 0;
    let stopped = false;
    const done = runGapLoop({
      detector: {
        evaluate: () => {
          calls += 1;
          if (calls === 1) return Promise.reject(new Error('lectura caída'));
          stopped = true;
          return Promise.resolve({} as never);
        },
      },
      timer,
      intervalMs: 30_000,
      shouldStop: () => stopped,
    });
    await tick();
    timer.advance();
    await tick();
    timer.advance();
    await done;
    assert.equal(calls, 2);
  });
});
