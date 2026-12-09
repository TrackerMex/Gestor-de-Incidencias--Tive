import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import type { TrackerDataParams, TrackerDataPoint } from '@/tive-api/domain/tive-types.ts';
import { TiveApiError, TiveRateLimitError } from '@/tive-api/domain/tive-errors.ts';
import type { NormalizedReading } from '@/processing/domain/normalize.ts';
import type {
  LocationBackfillPlanItem,
  ReadingLocationBackfillStore,
  TiveRequestBudget,
} from '@/reconciliation/domain/reading-location-backfill.ts';
import { dryRunOf } from '@/reconciliation/domain/reading-location-backfill.ts';
import { BackfillReadingLocations } from './backfill-reading-locations.use-case.ts';

const item = (shipmentId: string, from: string, to: string, pendingRows: number): LocationBackfillPlanItem => ({
  shipmentId,
  from: new Date(from),
  to: new Date(to),
  pendingRows,
});

const located = (deviceId: string, entryTime: string): TrackerDataPoint => ({
  deviceId,
  entryTime,
  latitude: 19.4,
  longitude: -99.1,
  locationAddress: 'Calle 1',
  locationMethod: 'gps',
  raw: { deviceId, measurementTime: entryTime },
});

interface Recorded {
  readonly calls: Array<{ shipmentId: string; params: TrackerDataParams | undefined }>;
  readonly fills: Array<{ shipmentId: string; readings: readonly NormalizedReading[] }>;
}

/** Puerto de Tive que solo sirve `trackerData`; cada llamada gasta del presupuesto en memoria. */
const harness = (
  items: readonly LocationBackfillPlanItem[],
  tracker: Record<string, TrackerDataPoint[] | Error>,
  limit = 100,
  readingsWithoutShipment = 0,
): { recorded: Recorded; tive: TiveApiClient; store: ReadingLocationBackfillStore; budget: TiveRequestBudget } => {
  const recorded: Recorded = { calls: [], fills: [] };
  let used = 0;
  const budget: TiveRequestBudget = { used: () => used, remaining: () => Math.max(0, limit - used) };
  const boom = (): Promise<never> => Promise.reject(new Error('el relleno solo pide trackerData'));
  const tive: TiveApiClient = {
    listAccounts: boom,
    listShipments: boom,
    getShipment: boom,
    getShipmentStatus: boom,
    getShipmentTrackerData: (shipmentId, params) => {
      recorded.calls.push({ shipmentId, params });
      used += 1;
      const data = tracker[shipmentId];
      if (data instanceof Error) return Promise.reject(data);
      return Promise.resolve(data ?? []);
    },
    getShipmentAlerts: boom,
    listDevices: boom,
    getDevice: boom,
    getDeviceStatus: boom,
    getDeviceAlerts: boom,
    updateAlertStatus: boom,
  };
  const store: ReadingLocationBackfillStore = {
    planPending: () => Promise.resolve({ items, readingsWithoutShipment }),
    fillLocations: (shipmentId, readings) => {
      recorded.fills.push({ shipmentId, readings });
      return Promise.resolve(readings.length);
    },
  };
  return { recorded, tive, store, budget };
};

describe('R11 (#24): relleno con ventana explícita, solo completando filas', () => {
  test('ventana ±1 min por envío, del más antiguo al más reciente, y solo lecturas con ubicación', async () => {
    const h = harness(
      [
        item('S-NUEVO', '2026-12-05T10:00:00Z', '2026-12-05T12:00:00Z', 3),
        item('S-VIEJO', '2026-12-02T19:29:00Z', '2026-12-03T01:00:00Z', 2),
      ],
      {
        'S-VIEJO': [
          { deviceId: 'D1', entryTime: '2026-12-02T19:29:00Z', temperatureCelsius: 4 },
          located('D1', '2026-12-03T01:00:00Z'),
        ],
        'S-NUEVO': [located('D2', '2026-12-05T10:00:00Z'), located('D2', '2026-12-05T11:00:00Z')],
      },
      100,
      4,
    );
    const summary = await new BackfillReadingLocations(h).execute();
    assert.deepEqual(
      h.recorded.calls.map(({ shipmentId, params }) => [
        shipmentId,
        params?.start?.toISOString(),
        params?.end?.toISOString(),
      ]),
      [
        ['S-VIEJO', '2026-12-02T19:28:00.000Z', '2026-12-03T01:01:00.000Z'],
        ['S-NUEVO', '2026-12-05T09:59:00.000Z', '2026-12-05T12:01:00.000Z'],
      ],
    );
    assert.deepEqual(
      h.recorded.fills.map(({ shipmentId, readings }) => [shipmentId, readings.length]),
      [
        ['S-VIEJO', 1],
        ['S-NUEVO', 2],
      ],
    );
    const filled = h.recorded.fills[0]?.readings[0];
    assert.equal(filled?.source, 'api');
    assert.equal(filled.shipmentId, 'S-VIEJO');
    assert.equal(filled.locationAddress, 'Calle 1');
    assert.deepEqual(filled.raw, { deviceId: 'D1', measurementTime: '2026-12-03T01:00:00Z' });
    assert.deepEqual(summary, {
      status: 'ok',
      shipmentsPlanned: 2,
      shipmentsProcessed: 2,
      shipmentsFailed: 0,
      rowsFilled: 3,
      rowsStillMissing: 2,
      readingsWithoutShipment: 4,
      requests: 2,
      failures: {},
    });
  });

  test('sin lecturas con ubicación no llama al almacén y el envío cuenta como procesado', async () => {
    const h = harness([item('S1', '2026-12-05T10:00:00Z', '2026-12-05T10:00:00Z', 1)], {
      S1: [{ deviceId: 'D1', entryTime: '2026-12-05T10:00:00Z' }],
    });
    const summary = await new BackfillReadingLocations(h).execute();
    assert.equal(h.recorded.fills.length, 0);
    assert.equal(summary.shipmentsProcessed, 1);
    assert.equal(summary.rowsFilled, 0);
    assert.equal(summary.rowsStillMissing, 1);
  });

  test('el plan de --dry-run solo cuenta envíos, lecturas y páginas estimadas (ceil(n / 50))', () => {
    const plan = dryRunOf({
      items: [
        item('S1', '2026-12-05T10:00:00Z', '2026-12-05T10:00:00Z', 50),
        item('S2', '2026-12-05T10:00:00Z', '2026-12-05T10:00:00Z', 51),
      ],
      readingsWithoutShipment: 7,
    });
    assert.deepEqual(plan, {
      shipments: 2,
      readings: 101,
      readingsWithoutShipment: 7,
      pagesPerShipment: [1, 2],
      estimatedPages: 3,
      estimatedRequests: 4,
    });
    assert.equal(dryRunOf({ items: [], readingsWithoutShipment: 0 }).estimatedRequests, 0);
  });
});

describe('R12 (#24): el presupuesto de peticiones corta el relleno', () => {
  test('si las páginas estimadas no caben, para antes de empezar el envío con budget_exhausted', async () => {
    const h = harness(
      [
        item('S1', '2026-12-01T00:00:00Z', '2026-12-01T01:00:00Z', 10),
        item('S2', '2026-12-02T00:00:00Z', '2026-12-02T01:00:00Z', 120),
      ],
      { S1: [located('D1', '2026-12-01T00:00:00Z')], S2: [] },
      2,
    );
    const summary = await new BackfillReadingLocations(h).execute();
    assert.deepEqual(
      h.recorded.calls.map((call) => call.shipmentId),
      ['S1'],
    );
    assert.equal(summary.status, 'budget_exhausted');
    assert.equal(summary.shipmentsProcessed, 1);
    assert.equal(summary.shipmentsFailed, 0);
    assert.equal(summary.rowsStillMissing, 129);
  });

  test('un fallo con el presupuesto agotado para el relleno sin escribir ese envío', async () => {
    const h = harness(
      [
        item('S1', '2026-12-01T00:00:00Z', '2026-12-01T01:00:00Z', 1),
        item('S2', '2026-12-02T00:00:00Z', '2026-12-02T01:00:00Z', 1),
      ],
      { S1: new TiveApiError('tive request failed: GET /Shipments/{shipmentId}/trackerData (network error)') },
      1,
    );
    const summary = await new BackfillReadingLocations(h).execute();
    assert.equal(summary.status, 'budget_exhausted');
    assert.equal(h.recorded.fills.length, 0);
    assert.equal(h.recorded.calls.length, 1);
    assert.equal(summary.shipmentsFailed, 0);
    assert.deepEqual(summary.failures, {});
  });
});

describe('R13 (#24): fallos por envío y continuación', () => {
  test('un 404 y un 429 agotado se cuentan por ruta y código, el resto sigue y el estado es partial', async () => {
    const h = harness(
      [
        item('S1', '2026-12-01T00:00:00Z', '2026-12-01T01:00:00Z', 1),
        item('S2', '2026-12-02T00:00:00Z', '2026-12-02T01:00:00Z', 1),
        item('S3', '2026-12-03T00:00:00Z', '2026-12-03T01:00:00Z', 1),
        item('S4', '2026-12-04T00:00:00Z', '2026-12-04T01:00:00Z', 1),
      ],
      {
        S1: new TiveApiError('tive request failed: GET /Shipments/{shipmentId}/trackerData (status 404)', 404),
        S2: new TiveRateLimitError('tive request failed: GET /Shipments/{shipmentId}/trackerData (rate limited)'),
        S3: new Error('fallo de red'),
        S4: [located('D4', '2026-12-04T00:00:00Z')],
      },
    );
    const summary = await new BackfillReadingLocations(h).execute();
    assert.equal(summary.status, 'partial');
    assert.equal(summary.shipmentsFailed, 3);
    assert.equal(summary.shipmentsProcessed, 1);
    assert.equal(summary.rowsFilled, 1);
    assert.equal(summary.rowsStillMissing, 3);
    assert.deepEqual(summary.failures, {
      'GET /Shipments/{shipmentId}/trackerData 404': 1,
      'GET /Shipments/{shipmentId}/trackerData 429': 1,
      'GET /Shipments/{shipmentId}/trackerData sin-estado': 1,
    });
    assert.deepEqual(
      h.recorded.fills.map((fill) => fill.shipmentId),
      ['S4'],
    );
    assert.doesNotMatch(JSON.stringify(summary), /S1|S2|S3|S4|D4|Calle/);
  });
});
