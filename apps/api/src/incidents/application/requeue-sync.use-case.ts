import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { OperatorActionStore, RequeueCommand } from '@/incidents/domain/operator-action-ports.ts';
import { InvalidOperatorInputError, OperatorForbiddenError } from '@/incidents/domain/operator-action-errors.ts';
import { canonicalContent, validUuid } from '@/incidents/domain/transition-policy.ts';

export interface RequeueSyncInput {
  readonly incidentId: string;
  readonly actor: AuthActor;
  readonly idempotencyKey: string;
  readonly failedOperationId: string;
}

/** Reprograma el último fallo definitivo vigente (R16): solo `admin` con rol vigente. */
export class RequeueSync {
  private readonly store: OperatorActionStore;
  private readonly now: () => Date;

  constructor(store: OperatorActionStore, now: () => Date = () => new Date()) {
    this.store = store;
    this.now = now;
  }

  async execute(input: RequeueSyncInput): Promise<ReturnType<OperatorActionStore['requeue']>> {
    if (input.actor.role !== 'admin') {
      throw new OperatorForbiddenError('solo un admin puede reprogramar');
    }
    const incidentId = validUuid(input.incidentId);
    const idempotencyKey = validUuid(input.idempotencyKey);
    const failedOperationId = validUuid(input.failedOperationId);
    if (incidentId === null || idempotencyKey === null || failedOperationId === null) {
      throw new InvalidOperatorInputError('incidencia, clave u operación inválidas');
    }
    const command: RequeueCommand = {
      incidentId,
      actor: input.actor,
      idempotencyKey,
      failedOperationId,
      content: canonicalContent('requeue', { failedOperationId }),
      now: this.now(),
    };
    return this.store.requeue(command);
  }
}
