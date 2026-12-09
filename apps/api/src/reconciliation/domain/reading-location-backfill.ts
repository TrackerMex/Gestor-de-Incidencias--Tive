import type { NormalizedReading } from '@/processing/domain/normalize.ts';

/**
 * Relleno de ubicaciones de las lecturas api ya guardadas (#24, R11–R13). Tipos y puertos, sin
 * implementación: el caso de uso pide a Tive el `trackerData` de cada envío con una ventana explícita
 * y solo completa filas existentes, nunca inserta.
 */

/** Tamaño de página de `trackerData` (máximo de Tive): base de las páginas estimadas del plan. */
export const BACKFILL_PAGE_SIZE = 50;

/** Margen de la ventana explícita alrededor de las lecturas pendientes de un envío. */
export const BACKFILL_WINDOW_MARGIN_MS = 60_000;

/** Envío con lecturas api sin ubicación y el rango que las cubre (`min` y `max` de `entry_time`). */
export interface LocationBackfillPlanItem {
  readonly shipmentId: string;
  readonly from: Date;
  readonly to: Date;
  readonly pendingRows: number;
}

export interface LocationBackfillPlan {
  /** Envíos con lecturas pendientes, del más antiguo al más reciente según `from`. */
  readonly items: readonly LocationBackfillPlanItem[];
  /** Lecturas api sin ubicación y sin `shipment_id`: no se pueden pedir a Tive y se omiten. */
  readonly readingsWithoutShipment: number;
}

/** Puerto de persistencia del relleno. */
export interface ReadingLocationBackfillStore {
  /** Lecturas api sin ubicación en el momento de la llamada, agrupadas por envío. */
  planPending(): Promise<LocationBackfillPlan>;
  /**
   * Completa en una única sentencia las filas api sin ubicación del envío que casan por
   * (`deviceId`, `entryTime`) con una lectura con ubicación. Nunca inserta. Devuelve las filas completadas.
   */
  fillLocations(shipmentId: string, readings: readonly NormalizedReading[]): Promise<number>;
}

/** Presupuesto de peticiones HTTP a Tive de una ejecución (token y reintentos incluidos). */
export interface TiveRequestBudget {
  used(): number;
  remaining(): number;
}

export type LocationBackfillStatus = 'ok' | 'partial' | 'budget_exhausted';

/** Resumen sin coordenadas, direcciones, nombres, IDs de Tive ni credenciales (R11). */
export interface LocationBackfillSummary {
  readonly status: LocationBackfillStatus;
  readonly shipmentsPlanned: number;
  readonly shipmentsProcessed: number;
  readonly shipmentsFailed: number;
  readonly rowsFilled: number;
  /** Filas pendientes de los envíos planificados que siguen sin ubicación al terminar. */
  readonly rowsStillMissing: number;
  readonly readingsWithoutShipment: number;
  readonly requests: number;
  /** Fallos por ruta parametrizada y código HTTP, p. ej. `GET /Shipments/{shipmentId}/trackerData 404`. */
  readonly failures: Readonly<Record<string, number>>;
}

/** Plan de `--dry-run`: solo recuentos, sin contactar con Tive ni escribir. */
export interface LocationBackfillDryRun {
  readonly shipments: number;
  readonly readings: number;
  readonly readingsWithoutShipment: number;
  /** `ceil(n / 50)` por envío, en el orden del plan. */
  readonly pagesPerShipment: readonly number[];
  readonly estimatedPages: number;
  /** Páginas estimadas más el token. */
  readonly estimatedRequests: number;
}

export const estimatedPages = (pendingRows: number): number => Math.ceil(pendingRows / BACKFILL_PAGE_SIZE);

export function dryRunOf(plan: LocationBackfillPlan): LocationBackfillDryRun {
  const pagesPerShipment = plan.items.map((item) => estimatedPages(item.pendingRows));
  const pages = pagesPerShipment.reduce((sum, value) => sum + value, 0);
  return {
    shipments: plan.items.length,
    readings: plan.items.reduce((sum, item) => sum + item.pendingRows, 0),
    readingsWithoutShipment: plan.readingsWithoutShipment,
    pagesPerShipment,
    estimatedPages: pages,
    estimatedRequests: pages === 0 ? 0 : pages + 1,
  };
}
