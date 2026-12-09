import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { ReceiptStore } from '@/ingestion/domain/receipt-store.ts';
import type { SpoolStore } from '@/ingestion/domain/spool-store.ts';
import type { IngestionLogger } from '@/ingestion/domain/ingestion-log.ts';
import { runRecoveryLoop } from './recovery-loop.ts';

describe('R7: el ciclo intenta al arrancar y tras cada intervalo', () => {
  test('intento inicial y siguiente tras el intervalo configurado', async () => {
    let cycles = 0;
    const sleeps: number[] = [];
    await runRecoveryLoop({
      store: { save: () => Promise.resolve('stored' as const) } satisfies ReceiptStore,
      spool: {
        save: () => Promise.resolve(),
        list: () => {
          cycles += 1;
          return Promise.resolve({ deliveries: [], corrupt: [] });
        },
        remove: () => Promise.resolve(),
      } satisfies SpoolStore,
      log: { log: () => {} } satisfies IngestionLogger,
      intervalMs: 5000,
      timer: {
        sleep: (ms: number) => {
          sleeps.push(ms);
          return new Promise<void>((resolve) => setTimeout(resolve, 5));
        },
      },
      shouldStop: () => cycles >= 2,
    });
    assert.equal(cycles, 2);
    assert.deepEqual(sleeps, [5000]);
  });
});
