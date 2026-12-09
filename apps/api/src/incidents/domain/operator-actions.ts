/** Estados humanos de la incidencia (los gestiona #10; `closed_at` sigue siendo del sensor). */
export type HumanStatus = 'open' | 'in_progress' | 'resolved';

/** Resultados de resolución de la maqueta (pantalla «Resolver incidencia»). */
export type ResolveOutcome = 'resolved_with_contact' | 'false_alarm' | 'escalated' | 'tracker_failure';

export const RESOLVE_OUTCOMES: readonly ResolveOutcome[] = [
  'resolved_with_contact',
  'false_alarm',
  'escalated',
  'tracker_failure',
];

/** Acciones humanas con recibo idempotente. */
export type OperatorAction = 'attend' | 'resolve' | 'observe' | 'requeue';

/** Estado de sincronización visible de la proyección operativa. */
export type SyncDisplayState =
  | 'pending'
  | 'retrying'
  | 'synced'
  | 'failed'
  | 'not_applicable'
  | 'blocked'
  | 'read_only';

/** Estado interno de un trabajo del outbox. */
export type OutboxJobState = 'pending' | 'retrying' | 'synced' | 'failed' | 'superseded';

/** Objetivo remoto de una transición (restringido a 1|2). */
export type TransitionTarget = 1 | 2;

/** Paso del protocolo con identificación estable dentro de la versión evaluada. */
export interface ProtocolStepState {
  readonly id: string;
  readonly checked: boolean;
}

/** Paso resuelto con su texto del catálogo vigente. */
export interface ResolvedProtocolStep extends ProtocolStepState {
  readonly text: string;
}

/** Protocolo evaluado para una resolución concreta (la versión la fija el store al persistir). */
export interface ResolvedProtocol {
  readonly alertType: string;
  readonly steps: readonly ResolvedProtocolStep[];
}
