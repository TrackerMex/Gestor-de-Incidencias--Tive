import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { TiveClock } from './tive-transport.ts';
import { TiveRateLimiter } from './tive-rate-limiter.ts';

const makeClock = (start = 1_000_000): TiveClock & { sleeps: number[]; advance(ms: number): void } => {
  let now = start;
  const sleeps: number[] = [];
  return {
    now: () => now,
    sleep: (ms: number) => {
      sleeps.push(ms);
      return Promise.resolve();
    },
    sleeps,
    advance: (ms: number) => {
      now += ms;
    },
  };
};

describe('R7: límite preventivo de 100 req/min por método + plantilla + cuenta', () => {
  test('100 peticiones pasan sin espera; la 101 espera a que expire la más antigua', async () => {
    let now = 1_000_000;
    const sleeps: number[] = [];
    const clock: TiveClock = {
      now: () => now,
      sleep: (ms: number) => {
        sleeps.push(ms);
        now += ms;
        return Promise.resolve();
      },
    };
    const limiter = new TiveRateLimiter(clock);
    for (let i = 0; i < 100; i += 1) {
      await limiter.waitForSlot('GET /Shipments/{id}/trackerData#123');
    }
    assert.deepEqual(sleeps, []);
    await limiter.waitForSlot('GET /Shipments/{id}/trackerData#123');
    assert.deepEqual(sleeps, [60_000]);
  });

  test('claves distintas no comparten cuota y la ventana desliza', async () => {
    const clock = makeClock();
    const limiter = new TiveRateLimiter(clock);
    for (let i = 0; i < 100; i += 1) {
      await limiter.waitForSlot('GET /Shipments#123');
    }
    await limiter.waitForSlot('GET /Shipments#456');
    assert.deepEqual(clock.sleeps, []);
    clock.advance(60_001);
    await limiter.waitForSlot('GET /Shipments#123');
    assert.deepEqual(clock.sleeps, []);
  });
});
