import type { ReconciliationScope } from '../../reconciliation/domain/reconciliation-types.ts';

/** Motivo interno de propuesta (el puerto de #7 recibe `startup` o `silence`). */
export type GapMotive = 'startup' | 'webhook_silence' | 'device_gap';

/** Propuesta evaluada en un ciclo con su resultado de admisión. */
export interface GapProposal {
  readonly scope: ReconciliationScope;
  readonly motive: GapMotive;
  readonly result: 'accepted' | 'busy' | 'unavailable' | 'cooldown' | 'covered' | 'missing_context';
}

export type GapAlarmKind = 'global_silence' | 'device_gap';

/** Estado público del webhook para la cabecera (R9, R10). */
export type PublicWebhookStatus = 'online' | 'silent' | 'idle' | 'waiting' | 'unknown';

export interface PublicWebhookView {
  readonly status: PublicWebhookStatus;
  readonly lastWebhookAt: Date | null;
  readonly ageSeconds: number | null;
  readonly evaluatedAt: Date;
  readonly silenceThresholdSeconds: number;
}

/** Causas de supresión registradas sin proponer (R8, R11). */
export type GapSuppressionCause =
  | 'reception_error'
  | 'context_missing'
  | 'context_stale'
  | 'context_error'
  | 'probe_error';

/** Reloj de pared (UTC, edades) y monotónico (espaciado) inyectable (R12). */
export interface GapClock {
  wallNow(): Date;
  monotonicNow(): number;
}
