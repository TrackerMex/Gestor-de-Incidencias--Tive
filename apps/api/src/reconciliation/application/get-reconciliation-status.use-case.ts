import type { ReconciliationStatusStore } from '@/reconciliation/domain/reconciliation-ports.ts';
import type { ReconciliationLastRun } from '@/reconciliation/domain/reconciliation-types.ts';

export interface ReconciliationStatusView {
  readonly running: boolean;
  readonly lastRun: {
    readonly runId: string;
    readonly reason: string;
    readonly status: string;
    readonly startedAt: string;
    readonly finishedAt: string;
    readonly shipmentsProcessed: number;
    readonly shipmentsFailed: number;
    readonly readingsRecovered: number;
    readonly alertsRecovered: number;
    readonly incidentsAffected: number;
    readonly parkedShipments: readonly string[];
    readonly errors: ReadonlyArray<{ shipmentId: string; code: string }>;
    readonly discrepancies: readonly string[];
  } | null;
}

const viewOf = (run: ReconciliationLastRun): NonNullable<ReconciliationStatusView['lastRun']> => ({
  runId: run.runId,
  reason: run.reason,
  status: run.status,
  startedAt: run.startedAt.toISOString(),
  finishedAt: run.finishedAt.toISOString(),
  shipmentsProcessed: run.shipmentsProcessed,
  shipmentsFailed: run.shipmentsFailed,
  readingsRecovered: run.readingsRecovered,
  alertsRecovered: run.alertsRecovered,
  incidentsAffected: run.incidentsAffected,
  parkedShipments: [...run.parkedShipments],
  errors: run.errors.map((error) => ({ ...error })),
  discrepancies: [...run.discrepancies],
});

/** Estado operativo de la conciliación para `GET /api/reconciliation/status` (R7). */
export class GetReconciliationStatus {
  private readonly store: ReconciliationStatusStore;

  constructor(store: ReconciliationStatusStore) {
    this.store = store;
  }

  async execute(input: { running: boolean }): Promise<ReconciliationStatusView> {
    const lastRun = await this.store.getLastRun();
    return { running: input.running, lastRun: lastRun === null ? null : viewOf(lastRun) };
  }
}
