import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { ReceivedDelivery } from '@/ingestion/domain/received-delivery.ts';
import { PrimaryUnavailableError, type ReceiptStore } from '@/ingestion/domain/receipt-store.ts';
import { SpoolUnavailableError, type SpoolStore } from '@/ingestion/domain/spool-store.ts';
import type { IngestionLogEntry } from '@/ingestion/domain/ingestion-log.ts';
import {
  BothDestinationsFailedError,
  saveReception,
  type SaveReceptionDeps,
} from './save-reception.use-case.ts';

const delivery = (overrides: Partial<ReceivedDelivery> = {}): ReceivedDelivery => ({
  receiptId: 'd1111111-1111-1111-1111-111111111111',
  receivedAt: new Date('2026-12-07T12:00:00Z'),
  rawBody: new TextEncoder().encode('{"a":1}'),
  ...overrides,
});

interface Fakes {
  readonly storeCalls: ReceivedDelivery[];
  readonly spoolCalls: ReceivedDelivery[];
  readonly logs: IngestionLogEntry[];
  readonly deps: SaveReceptionDeps;
  resolveStoreAs(value: 'stored' | 'duplicate'): void;
  rejectStore(): void;
  neverResolveStore(): void;
  rejectSpool(): void;
}

const makeFakes = (dbTimeoutMs = 50): Fakes => {
  const storeCalls: ReceivedDelivery[] = [];
  const spoolCalls: ReceivedDelivery[] = [];
  const logs: IngestionLogEntry[] = [];
  let storeBehavior: () => Promise<'stored' | 'duplicate'> = () => Promise.resolve('stored');
  let spoolBehavior: () => Promise<void> = () => Promise.resolve();
  const fakes: Fakes = {
    storeCalls,
    spoolCalls,
    logs,
    deps: {
      store: {
        save: (d: ReceivedDelivery) => {
          storeCalls.push(d);
          return storeBehavior();
        },
      } satisfies ReceiptStore,
      spool: {
        save: (d: ReceivedDelivery) => {
          spoolCalls.push(d);
          return spoolBehavior();
        },
        list: () => Promise.resolve({ deliveries: [], corrupt: [] }),
        remove: () => Promise.resolve(),
      } satisfies SpoolStore,
      log: { log: (entry: IngestionLogEntry) => void logs.push(entry) },
      dbTimeoutMs,
    },
    resolveStoreAs: (value) => {
      storeBehavior = () => Promise.resolve(value);
    },
    rejectStore: () => {
      storeBehavior = () => Promise.reject(new PrimaryUnavailableError('caído'));
    },
    neverResolveStore: () => {
      storeBehavior = () => new Promise(() => {});
    },
    rejectSpool: () => {
      spoolBehavior = () => Promise.reject(new SpoolUnavailableError('disco lleno'));
    },
  };
  return fakes;
};

describe('R4: el caso de uso confirma después de guardar en el primario', () => {
  test('primario confirma: devuelve stored y registra stored con 200', async () => {
    const fakes = makeFakes();
    const outcome = await saveReception(delivery(), fakes.deps);
    assert.equal(outcome, 'stored');
    assert.equal(fakes.storeCalls.length, 1);
    assert.equal(fakes.spoolCalls.length, 0);
    assert.deepEqual(fakes.logs, [
      { receipt_id: 'd1111111-1111-1111-1111-111111111111', category: 'stored', httpStatus: 200 },
    ]);
  });

  test('duplicado por ON CONFLICT también es stored (idempotente)', async () => {
    const fakes = makeFakes();
    fakes.resolveStoreAs('duplicate');
    assert.equal(await saveReception(delivery(), fakes.deps), 'stored');
    assert.equal(fakes.spoolCalls.length, 0);
  });
});

describe('R6: el caso de uso respalda en disco si el primario falla o agota el plazo', () => {
  test('primario caído: guarda en disco con los mismos datos y devuelve spooled', async () => {
    const fakes = makeFakes();
    fakes.rejectStore();
    const input = delivery();
    assert.equal(await saveReception(input, fakes.deps), 'spooled');
    assert.equal(fakes.spoolCalls.length, 1);
    assert.deepEqual(fakes.spoolCalls[0], input);
    assert.deepEqual(fakes.logs, [
      { receipt_id: input.receiptId, category: 'spooled', httpStatus: 200 },
    ]);
  });

  test('primario que nunca confirma: el plazo único deriva al respaldo', async () => {
    const fakes = makeFakes(20);
    fakes.neverResolveStore();
    const started = performance.now();
    assert.equal(await saveReception(delivery(), fakes.deps), 'spooled');
    assert.ok(performance.now() - started < 1000, 'el plazo debe ser corto y único');
  });
});

describe('R9: el caso de uso traduce el fallo de ambos destinos', () => {
  test('primario y respaldo fallan: lanza BothDestinationsFailedError y registra both_failed', async () => {
    const fakes = makeFakes();
    fakes.rejectStore();
    fakes.rejectSpool();
    await assert.rejects(saveReception(delivery(), fakes.deps), BothDestinationsFailedError);
    assert.deepEqual(fakes.logs, [
      {
        receipt_id: 'd1111111-1111-1111-1111-111111111111',
        category: 'both_failed',
        httpStatus: 500,
      },
    ]);
  });
});
