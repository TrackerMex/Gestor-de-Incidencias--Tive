import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import { TiveApiError, TiveAuthError, TiveRateLimitError } from '@/tive-api/domain/tive-errors.ts';
import type { ClaimedOutboxJob, FinalizeOutcome, OutboxStore } from '@/incidents/domain/operator-action-ports.ts';
import { DispatchOutboxJob } from './dispatch-outbox.use-case.ts';

interface FakeJob extends ClaimedOutboxJob {
  state: string;
}

const baseJob: FakeJob = {
  id: 'job-1',
  receiptId: 'op-1',
  incidentId: 'i-1',
  shipmentId: 'S1',
  alertId: 'A1',
  targetStatus: 2,
  attempts: 0,
  state: 'pending',
};

const nowStub = (): Date => new Date('2026-12-07T12:00:00.000Z');

const tive = (behavior: (call: number) => Promise<void> | void, calls: string[]): TiveApiClient =>
  ({
    updateAlertStatus: async (shipmentId: string, alertId: string, status: 0 | 1 | 2) => {
      calls.push(`put:${shipmentId}/${alertId}/${status}`);
      await behavior(calls.length);
    },
  }) as unknown as TiveApiClient;

/** R9: el consumidor invoca el PUT exacto con el cliente compartido y confirma synced. */
describe('R9: DispatchOutboxJob entrega con el cliente de #5 y confirma synced', () => {
  test('PUT exacto al destino con el objetivo y synced al confirmar', async () => {
    const calls: string[] = [];
    const jobs: FakeJob[] = [{ ...baseJob }];
    const fake: OutboxStore = {
      claimNext: () => {
        const job = jobs.find((j) => j.state === 'pending');
        return Promise.resolve(job === undefined ? null : { ...job, attempts: job.attempts + 1 });
      },
      finalize: (jobId: string, outcome: FinalizeOutcome) => {
        calls.push(`finalize:${jobId}:${outcome.kind}`);
        const job = jobs.find((j) => j.id === jobId);
        if (job !== undefined && outcome.kind === 'synced') job.state = 'synced';
        return Promise.resolve();
      },
      markSupersededExcept: () => Promise.resolve(),
      supersedeJob: (id: string) => {
        calls.push(`supersede:${id}`);
        return Promise.resolve();
      },
      failStuckExhausted: () => Promise.resolve(null),
      getLatestTransition: () => Promise.resolve({ receiptId: 'op-1', jobId: 'job-1' }),
    };
    const result = await new DispatchOutboxJob({
      store: fake,
      tive: tive(() => {}, calls),
      now: nowStub,
      workerId: 'w-1',
      claimTtlMs: 300_000,
      maxAttempts: 5,
      backoffsMs: [30_000, 60_000, 120_000, 240_000],
    }).execute();
    assert.equal(result, 'synced');
    assert.deepEqual(calls, ['put:S1/A1/2', 'finalize:job-1:synced']);
  });
  test('sin trabajo elegible no llama a Tive', async () => {
    const calls: string[] = [];
    const fake: OutboxStore = {
      claimNext: () => Promise.resolve(null),
      finalize: () => {
        calls.push('finalize');
        return Promise.resolve();
      },
      markSupersededExcept: () => Promise.resolve(),
      supersedeJob: () => Promise.resolve(),
      failStuckExhausted: () => Promise.resolve(null),
      getLatestTransition: () => Promise.resolve(null),
    };
    const result = await new DispatchOutboxJob({
      store: fake,
      tive: tive(() => {}, calls),
      now: nowStub,
      workerId: 'w-1',
      claimTtlMs: 300_000,
      maxAttempts: 5,
      backoffsMs: [30_000, 60_000, 120_000, 240_000],
    }).execute();
    assert.equal(result, 'idle');
    assert.deepEqual(calls, []);
  });
});

describe('R10: reintentos durables con backoff y agotamiento', () => {
  const runOnce = async (
    failWith: (call: number) => Error,
    attempts: number,
  ): Promise<{ calls: string[]; result: string; nextAt: Date[]; codes: string[] }> => {
    const calls: string[] = [];
    const nextAt: Date[] = [];
    const codes: string[] = [];
    const jobs: FakeJob[] = [{ ...baseJob, attempts }];
    const fake: OutboxStore = {
      claimNext: () => Promise.resolve(jobs[0] === undefined ? null : { ...jobs[0], attempts: jobs[0].attempts + 1 }),
      finalize: (_jobId: string, outcome: FinalizeOutcome, now: Date) => {
        if (outcome.kind === 'retry') {
          nextAt.push(outcome.nextAttemptAt);
          codes.push(outcome.errorCode);
          (jobs[0] as FakeJob).state = 'retrying';
        } else {
          codes.push(outcome.kind === 'failed' ? outcome.errorCode : 'synced');
          (jobs[0] as FakeJob).state = outcome.kind;
        }
        void now;
        return Promise.resolve();
      },
      markSupersededExcept: () => Promise.resolve(),
      supersedeJob: () => Promise.resolve(),
      failStuckExhausted: () => Promise.resolve(null),
      getLatestTransition: () => Promise.resolve({ receiptId: 'op-1', jobId: 'job-1' }),
    };
    const result = await new DispatchOutboxJob({
      store: fake,
      tive: tive(() => {
        throw failWith(0);
      }, calls),
      now: nowStub,
      workerId: 'w-1',
      claimTtlMs: 300_000,
      maxAttempts: 5,
      backoffsMs: [30_000, 60_000, 120_000, 240_000],
    }).execute();
    return { calls, result, nextAt, codes };
  };

  test('fallo transitorio reintenta con espera creciente y estado retrying', async () => {
    const net = await runOnce(() => new TiveApiError('tive request failed: boom', 500), 0);
    assert.equal(net.result, 'retrying');
    assert.deepEqual(net.codes, ['http_500']);
    assert.equal(net.nextAt[0]?.getTime(), new Date('2026-12-07T12:00:30.000Z').getTime());
    const slow = await runOnce(() => new TiveApiError('tive request failed: slow', 503), 3);
    assert.equal(slow.result, 'retrying');
    assert.equal(slow.nextAt[0]?.getTime(), new Date('2026-12-07T12:04:00.000Z').getTime());
  });

  test('429 agotado reintenta; definitivo o presupuesto agotado falla', async () => {
    const limited = await runOnce(() => new TiveRateLimitError('tive request failed: limited', 429), 1);
    assert.equal(limited.result, 'retrying');
    assert.deepEqual(limited.codes, ['http_429']);
    const auth = await runOnce(() => new TiveAuthError('tive request failed: unauthorized', 401), 0);
    assert.equal(auth.result, 'failed');
    assert.deepEqual(auth.codes, ['auth']);
    const bad = await runOnce(() => new TiveApiError('tive request failed: bad', 404), 2);
    assert.equal(bad.result, 'failed');
    assert.deepEqual(bad.codes, ['http_404']);
    const exhausted = await runOnce(() => new TiveApiError('tive request failed: down', 500), 4);
    assert.equal(exhausted.result, 'failed');
    assert.deepEqual(exhausted.codes, ['http_500']);
  });

  test('el motivo saneado nunca incluye URL ni secretos', async () => {
    const leaked = await runOnce(() => new TiveApiError('tive request failed: SECRET-XYZ https://x', 500), 0);
    assert.equal(JSON.stringify(leaked.codes).includes('SECRET-XYZ'), false);
    assert.equal(JSON.stringify(leaked.codes).includes('https://'), false);
  });
});

describe('R11: objetivo vigente, serialización y recuperación', () => {
  test('trabajo de objetivo obsoleto se retira sin PUT', async () => {
    const calls: string[] = [];
    const fake: OutboxStore = {
      claimNext: () => Promise.resolve({ ...baseJob, id: 'job-old', attempts: baseJob.attempts + 1 }),
      finalize: () => Promise.resolve(),
      markSupersededExcept: () => Promise.resolve(),
      supersedeJob: (id: string) => {
        calls.push(`supersede:${id}`);
        return Promise.resolve();
      },
      failStuckExhausted: () => Promise.resolve(null),
      getLatestTransition: () => Promise.resolve({ receiptId: 'op-2', jobId: 'job-new' }),
    };
    const result = await new DispatchOutboxJob({
      store: fake,
      tive: tive(() => {}, calls),
      now: nowStub,
      workerId: 'w-1',
      claimTtlMs: 300_000,
      maxAttempts: 5,
      backoffsMs: [30_000, 60_000, 120_000, 240_000],
    }).execute();
    assert.equal(result, 'superseded');
    assert.deepEqual(calls, ['supersede:job-old']);
  });

  test('dos consumidores no ejecutan el mismo trabajo dos veces', async () => {
    const puts: string[] = [];
    let claimed = false;
    const fake: OutboxStore = {
      claimNext: () => {
        if (claimed) return Promise.resolve(null);
        claimed = true;
        return Promise.resolve({ ...baseJob, attempts: baseJob.attempts + 1 });
      },
      finalize: () => Promise.resolve(),
      markSupersededExcept: () => Promise.resolve(),
      supersedeJob: () => Promise.resolve(),
      failStuckExhausted: () => Promise.resolve(null),
      getLatestTransition: () => Promise.resolve({ receiptId: 'op-1', jobId: 'job-1' }),
    };
    const deps = {
      store: fake,
      tive: tive(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }, puts),
      now: nowStub,
      workerId: 'w-1',
      claimTtlMs: 300_000,
      maxAttempts: 5,
      backoffsMs: [30_000, 60_000, 120_000, 240_000] as const,
    };
    const [a, b] = await Promise.all([
      new DispatchOutboxJob(deps).execute(),
      new DispatchOutboxJob({ ...deps, workerId: 'w-2' }).execute(),
    ]);
    assert.deepEqual([a, b].sort(), ['idle', 'synced']);
    assert.equal(puts.filter((p) => p.startsWith('put:')).length, 1);
  });
});
