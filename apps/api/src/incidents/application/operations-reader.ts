import type { HumanStatus } from '../domain/operator-actions.ts';

export interface OperationsActor {
  readonly id: string;
  readonly email: string;
  readonly role: 'admin' | 'monitorista';
}

export interface OperationsEvent {
  readonly id: string;
  readonly kind: string;
  readonly occurredAt: string;
  readonly actor: { id: string; email: string; role: 'admin' | 'monitorista' } | null;
  readonly detail: unknown;
}

export interface OperationsSync {
  readonly operationId: string | null;
  readonly targetStatus: 1 | 2 | null;
  readonly state: 'pending' | 'retrying' | 'synced' | 'failed' | 'not_applicable' | 'blocked';
  readonly nextAttemptAt: string | null;
  readonly reasonCode: string | null;
  readonly failedJobId: string | null;
}

export interface OperationsView {
  readonly incident: { id: string; status: HumanStatus };
  readonly attendedBy: { id: string; email: string; role: 'admin' | 'monitorista' } | null;
  readonly sync: OperationsSync | null;
  readonly events: OperationsEvent[];
  readonly nextCursor: string | null;
}

export interface OperationsReader {
  getOperations(
    incidentId: string,
    input: { before: { occurredAt: string; id: string } | null; limit: number },
  ): Promise<OperationsView | null>;
}
