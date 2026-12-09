import { describe, test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createWebBeep } from './web-beep.ts';
import type { SoundPattern } from './sound-patterns.ts';

/** R8: patrones Web Audio por familia con nodos liberados. */
describe('R8: createWebBeep reproduce la secuencia del patrón', () => {
  const realWindow = (globalThis as Record<string, unknown>).window;
  let oscillators: Array<{ frequency: { value: number }; stopped: boolean }>;
  let timers: Array<() => void>;
  let state: string;

  beforeEach(() => {
    oscillators = [];
    timers = [];
    state = 'running';
    const fakeOsc = () => {
      const osc = {
        frequency: { value: 0 },
        stopped: false,
        connect: () => {},
        start: () => {},
        stop: function (this: { stopped: boolean }): void {
          this.stopped = true;
        },
        onended: null as (() => void) | null,
      };
      oscillators.push(osc);
      return osc;
    };
    const param = () => ({ setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} });
    const fakeCtx = {
      get currentTime() {
        return 0;
      },
      destination: {},
      resume: async (): Promise<void> => {
        state = 'running';
      },
      createOscillator: fakeOsc,
      createGain: () => ({ gain: param(), connect: () => {} }),
    };
    Object.defineProperty(fakeCtx, 'state', { get: () => state });
    function FakeAudioContext(this: unknown): void {
      return fakeCtx as unknown as void;
    }
    (globalThis as Record<string, unknown>).window = {
      AudioContext: FakeAudioContext,
      setTimeout: (fn: () => void) => {
        timers.push(fn);
        return timers.length;
      },
      clearTimeout: () => {},
    };
  });

  afterEach(() => {
    (globalThis as Record<string, unknown>).window = realWindow;
  });

  const pattern: SoundPattern = {
    name: 'temperature',
    steps: [
      { freq: 660, ms: 120, gapMs: 40 },
      { freq: 880, ms: 160 },
    ],
  };

  test('emite los tonos en orden y termina con ended', async () => {
    const { adapter } = createWebBeep();
    const play = adapter.play(pattern);
    for (const timer of [...timers]) timer();
    assert.deepEqual(
      oscillators.map((o) => o.frequency.value),
      [660, 880],
    );
    assert.deepEqual(await play.finished, { status: 'ended', autoplay: false });
    assert.ok(oscillators.every((o) => o.stopped));
  });

  test('cancelar detiene todo como failed sin autoplay', async () => {
    const { adapter } = createWebBeep();
    const play = adapter.play(pattern);
    play.cancel();
    assert.deepEqual(await play.finished, { status: 'failed', autoplay: false });
    assert.ok(oscillators.every((o) => o.stopped));
  });

  test('contexto suspendido falla con autoplay para reactivar', async () => {
    state = 'suspended';
    const { adapter } = createWebBeep();
    assert.deepEqual(await adapter.play(pattern).finished, { status: 'failed', autoplay: true });
  });
});
