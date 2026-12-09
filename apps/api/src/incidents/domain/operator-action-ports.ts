import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type {
  HumanStatus,
  OutboxJobState,
  ResolvedProtocol,
  SyncDisplayState,
  TransitionTarget,
} from './operator-actions.ts';

export type { HumanStatus };

/** Contexto mínimo de la incidencia para resolver destino y protocolo. */
export interface IncidentOperatorContext {
  readonly id: string;
  readonly status: string;
  readonly shipmentId: string | null;
  readonly alertId: string | null;
  readonly alertType: string | null;
  readonly raw: unknown;
}

export interface TransitionResult {
  readonly receiptId: string;
  readonly status: HumanStatus;
  readonly syncStatus: SyncDisplayState;
  readonly syncReason: string | null;
  readonly jobId: string | null;
  readonly reused: boolean;
}

export interface ObservationResult {
  readonly receiptId: string;
  readonly eventId: string;
  readonly occurredAt: Date;
}

export interface AttendCommand {
  readonly incidentId: string;
  readonly actor: AuthActor;
  readonly idempotencyKey: string;
  readonly expectedStatus: HumanStatus;
  readonly content: Record<string, unknown>;
  readonly now: Date;
}

export interface ResolveCommand extends AttendCommand {
  readonly outcome: string;
  readonly closingNotes: string;
  readonly protocol: ResolvedProtocol | null;
}

export interface ObserveCommand {
  readonly incidentId: string;
  readonly actor: AuthActor;
  readonly idempotencyKey: string;
  readonly text: string;
  readonly content: Record<string, unknown>;
  readonly now: Date;
}

export interface RequeueCommand {
  readonly incidentId: string;
  readonly actor: AuthActor;
  readonly idempotencyKey: string;
  readonly failedOperationId: string;
  readonly content: Record<string, unknown>;
  readonly now: Date;
}

/** Unidad de trabajo transaccional de acciones humanas (la implementa `infrastructure`). */
export interface OperatorActionStore {
  getIncidentContext(incidentId: string): Promise<IncidentOperatorContext | null>;
  applyAttend(input: AttendCommand): Promise<TransitionResult>;
  applyResolve(input: ResolveCommand): Promise<TransitionResult>;
  addObservation(input: ObserveCommand): Promise<ObservationResult>;
  requeue(input: RequeueCommand): Promise<TransitionResult>;
}

export interface ClaimedOutboxJob {
  readonly id: string;
  readonly receiptId: string;
  readonly incidentId: string;
  readonly shipmentId: string;
  readonly alertId: string;
  readonly targetStatus: TransitionTarget;
  readonly attempts: number;
}

export type FinalizeOutcome =
  | { readonly kind: 'synced' }
  | { readonly kind: 'retry'; readonly nextAttemptAt: Date; readonly errorCode: string }
  | { readonly kind: 'failed'; readonly errorCode: string };

/** Outbox durable hacia Tive (R9–R11). `attempts` cuenta ejecuciones iniciadas. */
export interface OutboxStore {
  /**
   * Reclama el trabajo vencido más antiguo e incrementa su contador de forma
   * atómica. Solo reclama con `attempts < maxAttempts` y sin reclamación vigente.
   */
  claimNext(now: Date, workerId: string, claimTtlMs: number, maxAttempts: number): Promise<ClaimedOutboxJob | null>;
  finalize(jobId: string, outcome: FinalizeOutcome, now: Date): Promise<void>;
  markSupersededExcept(incidentId: string, jobId: string): Promise<void>;
  supersedeJob(jobId: string, now: Date): Promise<void>;
  failStuckExhausted(now: Date, maxAttempts: number): Promise<string | null>;
  getLatestTransition(
    incidentId: string,
  ): Promise<{ readonly receiptId: string; readonly jobId: string | null } | null>;
}

/** Resuelve el catálogo para un tipo de alerta (puerto de #12 ligado en composición). */
export type CatalogResolver = (
  alertType: string,
  raw: unknown,
) => Promise<{
  readonly severity: string | null;
  readonly protocolSteps: readonly string[];
  readonly responseTargetMinutes: number | null;
  readonly catalogPending: boolean;
}>;
