import type {
  ActiveShipmentContextReader,
  ReconciliationTrigger,
} from '@/reconciliation/domain/reconciliation-ports.ts';
import type { GapAlarmKind, GapMotive, GapProposal, GapSuppressionCause, PublicWebhookView } from './gap-types.ts';

import type { GapClock } from './gap-types.ts';

export type { ActiveShipmentContextReader, GapClock, ReconciliationTrigger };

/** Métricas y causas con etiquetas cerradas, sin IDs ni payloads (R11). */
export interface GapMetrics {
  countProposal(motive: GapMotive, scope: 'full' | 'shipment', result: GapProposal['result']): void;
  setReceptionAgeMs(ageMs: number | null): void;
  setActiveShipments(count: number | null): void;
  setEligibleDevices(count: number): void;
  alarm(kind: GapAlarmKind): void;
  cause(kind: GapSuppressionCause): void;
}

/** Lectura de la última recepción confirmada del webhook (R2). */
export interface WebhookReceptionReader {
  /** Mayor `received_at` original con `source = 'webhook'`; rechaza ante fallo. */
  getLastWebhookAt(): Promise<Date | null>;
}

/** Medición válida más reciente por par (R5). */
export interface ReadingProbe {
  /**
   * Mayor `entry_time` normalizado con `device_id`, `shipment_id` coincidentes
   * y `entry_time` posterior a `since` hasta `now`; `null` si no hay ninguna.
   */
  getLatestEntryTime(deviceId: string, shipmentId: string, since: Date, now: Date): Promise<Date | null>;
}

/** Evaluación del detector con decisiones, causas y vista pública (R3–R11). */
export interface GapEvaluation {
  readonly evaluatedAt: Date;
  readonly receptionAt: Date | null;
  readonly receptionAgeMs: number | null;
  readonly activeShipments: number | null;
  readonly eligibleDevices: number;
  readonly alarms: readonly GapAlarmKind[];
  readonly proposals: readonly GapProposal[];
  readonly causes: readonly GapSuppressionCause[];
  readonly publicStatus: PublicWebhookView;
}
