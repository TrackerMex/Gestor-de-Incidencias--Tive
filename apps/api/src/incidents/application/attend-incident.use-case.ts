import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { HumanStatus } from '@/incidents/domain/operator-actions.ts';
import type { AttendCommand, OperatorActionStore } from '@/incidents/domain/operator-action-ports.ts';
import { InvalidOperatorInputError } from '@/incidents/domain/operator-action-errors.ts';
import { canonicalContent, validUuid } from '@/incidents/domain/transition-policy.ts';

export interface AttendIncidentInput {
  readonly incidentId: string;
  readonly actor: AuthActor;
  readonly idempotencyKey: string;
  readonly expectedStatus: string;
}

/** Atiende una incidencia `open` (R2). Valida la forma; el estado lo confirma el puerto. */
export class AttendIncident {
  private readonly store: OperatorActionStore;
  private readonly now: () => Date;

  constructor(store: OperatorActionStore, now: () => Date = () => new Date()) {
    this.store = store;
    this.now = now;
  }

  async execute(input: AttendIncidentInput): Promise<ReturnType<OperatorActionStore['applyAttend']>> {
    const incidentId = validUuid(input.incidentId);
    const idempotencyKey = validUuid(input.idempotencyKey);
    if (incidentId === null || idempotencyKey === null) {
      throw new InvalidOperatorInputError('incidencia o clave inválidas');
    }
    if (input.expectedStatus !== 'open') {
      throw new InvalidOperatorInputError('el estado esperado debe ser open');
    }
    const command: AttendCommand = {
      incidentId,
      actor: input.actor,
      idempotencyKey,
      expectedStatus: input.expectedStatus as HumanStatus,
      content: canonicalContent('attend', { expectedStatus: input.expectedStatus }),
      now: this.now(),
    };
    return this.store.applyAttend(command);
  }
}
