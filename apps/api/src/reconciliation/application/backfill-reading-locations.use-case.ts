import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import { TiveApiError } from '@/tive-api/domain/tive-errors.ts';
import type { NormalizedReading } from '@/processing/domain/normalize.ts';
import { mapTrackerReading } from '@/reconciliation/domain/reconciliation-rest-mapper.ts';
import {
  BACKFILL_WINDOW_MARGIN_MS,
  estimatedPages,
  type LocationBackfillStatus,
  type LocationBackfillSummary,
  type ReadingLocationBackfillStore,
  type TiveRequestBudget,
} from '@/reconciliation/domain/reading-location-backfill.ts';

/** Única ruta de Tive que consulta el relleno, parametrizada para el resumen. */
const TRACKER_ROUTE = 'GET /Shipments/{shipmentId}/trackerData';

const hasLocation = (reading: NormalizedReading): boolean =>
  (reading.latitude !== null && reading.longitude !== null) || reading.locationAddress !== null;

const failureKey = (error: unknown): string =>
  `${TRACKER_ROUTE} ${error instanceof TiveApiError && error.status !== undefined ? error.status : 'sin-estado'}`;

export interface BackfillReadingLocationsDeps {
  readonly tive: TiveApiClient;
  readonly store: ReadingLocationBackfillStore;
  readonly budget: TiveRequestBudget;
}

/**
 * Recupera desde Tive la ubicación de las lecturas api guardadas sin ella (#24, R11–R13). Por envío,
 * del más antiguo al más reciente, pide `trackerData` con la ventana explícita de sus lecturas
 * pendientes (±1 min) y completa sus filas en una sola escritura. Nunca inserta lecturas. Un envío
 * que falla queda intacto y el relleno sigue; sin presupuesto para el siguiente, para.
 */
export class BackfillReadingLocations {
  private readonly tive: TiveApiClient;
  private readonly store: ReadingLocationBackfillStore;
  private readonly budget: TiveRequestBudget;

  constructor(deps: BackfillReadingLocationsDeps) {
    this.tive = deps.tive;
    this.store = deps.store;
    this.budget = deps.budget;
  }

  async execute(): Promise<LocationBackfillSummary> {
    const plan = await this.store.planPending();
    const items = [...plan.items].sort(
      (a, b) => a.from.getTime() - b.from.getTime() || a.shipmentId.localeCompare(b.shipmentId),
    );
    let status: LocationBackfillStatus = 'ok';
    let processed = 0;
    let failed = 0;
    let filled = 0;
    const failures: Record<string, number> = {};
    for (const item of items) {
      if (this.budget.remaining() < estimatedPages(item.pendingRows)) {
        status = 'budget_exhausted';
        break;
      }
      let points;
      try {
        // `getPaged` reúne todas las páginas antes de devolver: si una falla, el envío no se escribe.
        points = await this.tive.getShipmentTrackerData(item.shipmentId, {
          start: new Date(item.from.getTime() - BACKFILL_WINDOW_MARGIN_MS),
          end: new Date(item.to.getTime() + BACKFILL_WINDOW_MARGIN_MS),
        });
      } catch (error) {
        if (this.budget.remaining() <= 0) {
          status = 'budget_exhausted';
          break;
        }
        failed += 1;
        const key = failureKey(error);
        failures[key] = (failures[key] ?? 0) + 1;
        continue;
      }
      const readings = points
        .map((point) => mapTrackerReading(point, item.shipmentId))
        .filter((reading): reading is NormalizedReading => reading !== null && hasLocation(reading));
      if (readings.length > 0) filled += await this.store.fillLocations(item.shipmentId, readings);
      processed += 1;
    }
    if (status === 'ok' && failed > 0) status = 'partial';
    const pending = items.reduce((sum, item) => sum + item.pendingRows, 0);
    return {
      status,
      shipmentsPlanned: items.length,
      shipmentsProcessed: processed,
      shipmentsFailed: failed,
      rowsFilled: filled,
      rowsStillMissing: Math.max(0, pending - filled),
      readingsWithoutShipment: plan.readingsWithoutShipment,
      requests: this.budget.used(),
      failures,
    };
  }
}
