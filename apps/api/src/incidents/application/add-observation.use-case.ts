import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { ObserveCommand, OperatorActionStore } from '@/incidents/domain/operator-action-ports.ts';
import { InvalidOperatorInputError } from '@/incidents/domain/operator-action-errors.ts';
import { canonicalContent, trimmedText, validUuid } from '@/incidents/domain/transition-policy.ts';

export interface AddObservationInput {
  readonly incidentId: string;
  readonly actor: AuthActor;
  readonly idempotencyKey: string;
  readonly text: string;
}

/** Observación local con autor y hora (R5): nunca cambia el estado ni llama a Tive. */
export class AddObservation {
  private readonly store: OperatorActionStore;
  private readonly now: () => Date;

  constructor(store: OperatorActionStore, now: () => Date = () => new Date()) {
    this.store = store;
    this.now = now;
  }

  async execute(input: AddObservationInput): Promise<ReturnType<OperatorActionStore['addObservation']>> {
    const incidentId = validUuid(input.incidentId);
    const idempotencyKey = validUuid(input.idempotencyKey);
    if (incidentId === null || idempotencyKey === null) {
      throw new InvalidOperatorInputError('incidencia o clave inválidas');
    }
    const text = trimmedText(input.text);
    if (text === null) throw new InvalidOperatorInputError('el texto de la observación es obligatorio');
    const command: ObserveCommand = {
      incidentId,
      actor: input.actor,
      idempotencyKey,
      text,
      content: canonicalContent('observe', { text }),
      now: this.now(),
    };
    return this.store.addObservation(command);
  }
}
