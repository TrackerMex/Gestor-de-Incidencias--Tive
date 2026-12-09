import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { OperatorActionStore } from '@/incidents/domain/operator-action-ports.ts';
import type { ResolvedAlertCatalog } from '@/alert-catalog/domain/alert-catalog-types.ts';
import { ResolveIncident } from './resolve-incident.use-case.ts';
import { InvalidOperatorInputError } from '@/incidents/domain/operator-action-errors.ts';

const actor: AuthActor = { userId: 'u-1', role: 'monitorista' };

const resolvedOf = (steps: readonly string[] = ['Paso 1', 'Paso 2']): ResolvedAlertCatalog => ({
  alertType: 'temperature',
  label: 'Temperatura',
  severity: 'critica',
  protocolSteps: steps,
  responseTargetMinutes: 5,
  catalogPending: false,
});

const fakeStore = (onResolve: (input: unknown) => void): OperatorActionStore => ({
  getIncidentContext: () =>
    Promise.resolve({ id: 'i-1', status: 'open', shipmentId: 'S1', alertId: 'A1', alertType: 'temperature', raw: {} }),
  applyAttend: () => Promise.reject(new Error('no usado')),
  applyResolve: (input) => {
    onResolve(input);
    return Promise.resolve({
      receiptId: 'op-9',
      status: 'resolved',
      syncStatus: 'pending',
      syncReason: null,
      jobId: 'job-9',
      reused: false,
    });
  },
  addObservation: () => Promise.reject(new Error('no usado')),
  requeue: () => Promise.reject(new Error('no usado')),
});

/** R13: checklist del protocolo con referencia y estado por paso; incompleto permitido. */
describe('R13: el cierre guiado valida pasos contra el catálogo vigente', () => {
  test('pasos marcados y sin marcar se persisten con su referencia', async () => {
    let sent: unknown = null;
    const useCase = new ResolveIncident(
      fakeStore((input) => {
        sent = input;
      }),
      async () => resolvedOf(),
      () => new Date('2026-12-07T12:00:00.000Z'),
    );
    await useCase.execute({
      incidentId: '11111111-1111-4111-8111-111111111111',
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
      expectedStatus: 'open',
      outcome: 'resolved_with_contact',
      closingNotes: '  Contactado el responsable  ',
      protocol: { steps: [{ id: 'step-0', checked: true }] },
      actor,
    });
    const protocol = (
      sent as { protocol: { alertType: string; steps: Array<{ id: string; text: string; checked: boolean }> } }
    ).protocol;
    assert.equal(protocol.alertType, 'temperature');
    assert.deepEqual(protocol.steps, [
      { id: 'step-0', text: 'Paso 1', checked: true },
      { id: 'step-1', text: 'Paso 2', checked: false },
    ]);
  });

  test('paso desconocido devuelve 400 sin mutar', async () => {
    let mutated = false;
    const rejecting: OperatorActionStore = {
      ...fakeStore(() => {}),
      applyResolve: () => {
        mutated = true;
        return Promise.reject(new Error('no debe mutar'));
      },
    };
    const strict = new ResolveIncident(
      rejecting,
      async () => resolvedOf(),
      () => new Date('2026-12-07T12:00:00.000Z'),
    );
    await assert.rejects(
      strict.execute({
        incidentId: '11111111-1111-4111-8111-111111111111',
        idempotencyKey: '11111111-1111-4111-8111-111111111111',
        expectedStatus: 'open',
        outcome: 'false_alarm',
        closingNotes: 'notas',
        protocol: { steps: [{ id: 'step-99', checked: true }] },
        actor,
      }),
      InvalidOperatorInputError,
    );
    assert.equal(mutated, false);
  });

  test('sin alerta no hay protocolo y resuelve igual', async () => {
    let sent: unknown = null;
    const noAlert: OperatorActionStore = {
      getIncidentContext: () =>
        Promise.resolve({ id: 'i-1', status: 'open', shipmentId: null, alertId: null, alertType: null, raw: null }),
      applyAttend: () => Promise.reject(new Error('no usado')),
      applyResolve: (input) => {
        sent = input;
        return Promise.resolve({
          receiptId: 'op-9',
          status: 'resolved',
          syncStatus: 'not_applicable',
          syncReason: 'missing_ids',
          jobId: null,
          reused: false,
        });
      },
      addObservation: () => Promise.reject(new Error('no usado')),
      requeue: () => Promise.reject(new Error('no usado')),
    };
    const useCase = new ResolveIncident(
      noAlert,
      async () => {
        throw new Error('no debe consultar el catálogo sin alerta');
      },
      () => new Date('2026-12-07T12:00:00.000Z'),
    );
    const result = await useCase.execute({
      incidentId: '11111111-1111-4111-8111-111111111111',
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
      expectedStatus: 'open',
      outcome: 'escalated',
      closingNotes: 'notas',
      actor,
    });
    assert.equal(result.syncStatus, 'not_applicable');
    assert.deepEqual((sent as { protocol: unknown }).protocol, null);
  });
});
