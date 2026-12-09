import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { ReceivedDelivery } from '@/ingestion/domain/received-delivery.ts';
import type { ReceiptStore } from '@/ingestion/domain/receipt-store.ts';
import type { SpoolStore } from '@/ingestion/domain/spool-store.ts';
import type { IngestionLogEntry } from '@/ingestion/domain/ingestion-log.ts';
import { recoverPendingOnce } from './recover-pending.use-case.ts';

const delivery = (receiptId: string): ReceivedDelivery => ({
  receiptId,
  receivedAt: new Date('2026-12-07T12:00:00Z'),
  rawBody: new TextEncoder().encode('{"a":1}'),
});

interface Fakes {
  readonly removed: string[];
  readonly logs: IngestionLogEntry[];
  readonly saved: ReceivedDelivery[];
}

const makeFakes = (opts: {
  deliveries?: ReceivedDelivery[];
  corrupt?: string[];
  failStore?: boolean;
  failList?: boolean;
}): { fakes: Fakes; deps: Parameters<typeof recoverPendingOnce>[0] } => {
  const fakes: Fakes = { removed: [], logs: [], saved: [] };
  const deps = {
    store: {
      save: (d: ReceivedDelivery) => {
        fakes.saved.push(d);
        if (opts.failStore === true) return Promise.reject(new Error('db down'));
        return Promise.resolve('stored' as const);
      },
    } satisfies ReceiptStore,
    spool: {
      save: () => Promise.resolve(),
      list: () => {
        if (opts.failList === true) return Promise.reject(new Error('disk down'));
        return Promise.resolve({
          deliveries: opts.deliveries ?? [],
          corrupt: opts.corrupt ?? [],
        });
      },
      remove: (receiptId: string) => {
        fakes.removed.push(receiptId);
        return Promise.resolve();
      },
    } satisfies SpoolStore,
    log: { log: (entry: IngestionLogEntry) => void fakes.logs.push(entry) },
  };
  return { fakes, deps };
};

describe('R7: recuperar pendientes conserva receipt_id y retira tras confirmar', () => {
  test('recupera, escribe source webhook y retira el respaldo', async () => {
    const { fakes, deps } = makeFakes({ deliveries: [delivery('r-1')] });
    const report = await recoverPendingOnce(deps);
    assert.deepEqual(report, { recovered: 1, kept: 0, corrupt: 0 });
    assert.deepEqual(fakes.removed, ['r-1']);
    assert.deepEqual(fakes.logs, [{ receipt_id: 'r-1', category: 'recovered' }]);
  });

  test('si el primario falla, el respaldo se conserva y se registra', async () => {
    const { fakes, deps } = makeFakes({ deliveries: [delivery('r-2')], failStore: true });
    const report = await recoverPendingOnce(deps);
    assert.deepEqual(report, { recovered: 0, kept: 1, corrupt: 0 });
    assert.deepEqual(fakes.removed, []);
    assert.deepEqual(fakes.logs, [{ receipt_id: 'r-2', category: 'recovery_failed' }]);
  });

  test('un duplicado ya confirmado también retira el respaldo', async () => {
    const { fakes, deps } = makeFakes({ deliveries: [delivery('r-3')] });
    deps.store.save = (d: ReceivedDelivery) => {
      fakes.saved.push(d);
      return Promise.resolve('duplicate' as const);
    };
    const report = await recoverPendingOnce(deps);
    assert.deepEqual(report, { recovered: 1, kept: 0, corrupt: 0 });
    assert.deepEqual(fakes.removed, ['r-3']);
  });

  test('ilegibles: se conservan, se registran y no bloquean a los válidos', async () => {
    const { fakes, deps } = makeFakes({ deliveries: [delivery('r-4')], corrupt: ['rot.json'] });
    const report = await recoverPendingOnce(deps);
    assert.deepEqual(report, { recovered: 1, kept: 0, corrupt: 1 });
    assert.deepEqual(fakes.removed, ['r-4']);
    assert.deepEqual(fakes.logs, [
      { receipt_id: 'r-4', category: 'recovered' },
      { category: 'spool_corrupt' },
    ]);
  });
});
