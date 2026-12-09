import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { OperatorActionStore } from '@/incidents/domain/operator-action-ports.ts';
import { InvalidOperatorInputError } from '@/incidents/domain/operator-action-errors.ts';
import { AttendIncident } from './attend-incident.use-case.ts';
import { ResolveIncident } from './resolve-incident.use-case.ts';
import { AddObservation } from './add-observation.use-case.ts';
import { RequeueSync } from './requeue-sync.use-case.ts';
import { OperatorForbiddenError } from '@/incidents/domain/operator-action-errors.ts';

const actor = (
  userId: string,
  role: 'admin' | 'monitorista' = 'monitorista',
): AuthActor & { userId: string; role: 'admin' | 'monitorista' } => ({
  userId,
  role,
});

const calls: Array<{ method: string; input: unknown }> = [];

const store = (): OperatorActionStore => ({
  getIncidentContext: () => Promise.resolve(null),
  applyAttend: (input) => {
    calls.push({ method: 'applyAttend', input });
    return Promise.resolve({
      receiptId: 'op-1',
      status: 'in_progress',
      syncStatus: 'pending',
      syncReason: null,
      jobId: 'job-1',
      reused: false,
    });
  },
  applyResolve: (input) => {
    calls.push({ method: 'applyResolve', input });
    return Promise.resolve({
      receiptId: 'op-2',
      status: 'resolved',
      syncStatus: 'pending',
      syncReason: null,
      jobId: 'job-2',
      reused: false,
    });
  },
  addObservation: (input) => {
    calls.push({ method: 'addObservation', input });
    return Promise.resolve({ receiptId: 'op-3', eventId: '9', occurredAt: new Date('2026-12-07T12:00:00.000Z') });
  },
  requeue: (input) => {
    calls.push({ method: 'requeue', input });
    return Promise.resolve({
      receiptId: 'op-4',
      status: 'resolved',
      syncStatus: 'pending',
      syncReason: null,
      jobId: 'job-4',
      reused: false,
    });
  },
});

const fixedClock = (): (() => Date) => {
  const at = new Date('2026-12-07T12:00:00.000Z');
  return () => new Date(at);
};

/** R2/R3/R5/R6/R16: validación del borde antes de mutar. */
describe('R6: los comandos validan forma y actor antes de mutar', () => {
  test('attend exige UUID de incidencia, clave válida y estado esperado open', async () => {
    const useCase = new AttendIncident(store(), fixedClock());
    for (const input of [
      { incidentId: 'no-uuid', idempotencyKey: '11111111-1111-4111-8111-111111111111', expectedStatus: 'open' },
      { incidentId: '11111111-1111-4111-8111-111111111111', idempotencyKey: 'no-uuid', expectedStatus: 'open' },
      {
        incidentId: '11111111-1111-4111-8111-111111111111',
        idempotencyKey: '11111111-1111-4111-8111-111111111111',
        expectedStatus: 'resolved',
      },
    ]) {
      calls.length = 0;
      await assert.rejects(useCase.execute({ ...input, actor: actor('u-1') } as never), InvalidOperatorInputError);
      assert.equal(calls.length, 0);
    }
  });

  test('resolve exige resultado válido y notas no vacías', async () => {
    const useCase = new ResolveIncident(store(), async () => null as never, fixedClock());
    const base = {
      incidentId: '11111111-1111-4111-8111-111111111111',
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
      expectedStatus: 'open' as const,
      actor: actor('u-1'),
    };
    for (const extra of [
      { outcome: 'inventado', closingNotes: 'notas' },
      { outcome: 'false_alarm', closingNotes: '   ' },
      { outcome: 'false_alarm' },
    ]) {
      calls.length = 0;
      await assert.rejects(useCase.execute({ ...base, ...extra } as never), InvalidOperatorInputError);
      assert.equal(calls.length, 0);
    }
  });

  test('observation exige texto no vacío y no muta estado', async () => {
    const useCase = new AddObservation(store(), fixedClock());
    calls.length = 0;
    await assert.rejects(
      useCase.execute({
        incidentId: '11111111-1111-4111-8111-111111111111',
        idempotencyKey: '11111111-1111-4111-8111-111111111111',
        text: '  ',
        actor: actor('u-1'),
      }),
      InvalidOperatorInputError,
    );
    assert.equal(calls.length, 0);
  });
});

/** R16: solo un admin con rol vigente puede reprogramar (403 sin mutar). */
describe('R16: reprogramar exige admin vigente', () => {
  test('requeue exige admin vigente; monitorista recibe 403 sin mutar', async () => {
    const useCase = new RequeueSync(store(), fixedClock());
    calls.length = 0;
    await assert.rejects(
      useCase.execute({
        incidentId: '11111111-1111-4111-8111-111111111111',
        idempotencyKey: '11111111-1111-4111-8111-111111111111',
        failedOperationId: '22222222-2222-4222-8222-222222222222',
        actor: actor('u-mon', 'monitorista'),
      }),
      OperatorForbiddenError,
    );
    assert.equal(calls.length, 0);
  });
  test('requeue valida UUIDs de incidencia y operación', async () => {
    const useCase = new RequeueSync(store(), fixedClock());
    calls.length = 0;
    await assert.rejects(
      useCase.execute({
        incidentId: 'no-uuid',
        idempotencyKey: '11111111-1111-4111-8111-111111111111',
        failedOperationId: '22222222-2222-4222-8222-222222222222',
        actor: actor('u-admin', 'admin'),
      }),
      InvalidOperatorInputError,
    );
    assert.equal(calls.length, 0);
  });
});
