import type { Shipment, TiveAlert, TrackerDataPoint } from '@/tive-api/domain/tive-types.ts';
import type { NormalizedAlert, NormalizedReading } from '@/processing/domain/normalize.ts';
import { parseTolerantDate } from '@/processing/domain/tolerant-date.ts';

/**
 * Mapeo REST → normalizado de #6 (R4). Puro y sin IO: `null` indica
 * discrepancia (sin identidad usable) y el llamador la registra en el
 * resumen sin detener la ronda.
 */

/** Identificador de consulta: `shipmentId ?? publicShipmentId` (vinculante). */
export function shipmentQueryId(shipment: Shipment): string | null {
  const id = shipment.shipmentId;
  if (typeof id === 'string' && id !== '') return id;
  const pub = shipment.publicShipmentId;
  if (typeof pub === 'string' && pub !== '') return pub;
  return null;
}

/** Punto de `trackerData` → lectura normalizada con `source = 'api'`. */
export function mapTrackerReading(point: TrackerDataPoint, shipmentId: string): NormalizedReading | null {
  if (typeof point.deviceId !== 'string' || point.deviceId === '') return null;
  const entryTime = point.entryTime === undefined ? null : parseTolerantDate(point.entryTime);
  if (entryTime === null) return null;
  return {
    deviceId: point.deviceId,
    entryTime,
    shipmentId,
    source: 'api',
    temperatureCelsius: point.temperatureCelsius ?? null,
    temperatureFahrenheit: null,
    humidityPercent: point.humidityPercent ?? null,
    pressurePsi: point.pressurePsi ?? null,
    lightLux: point.lightLux ?? null,
    batteryPercent: point.batteryPercent ?? null,
    isCharging: null,
    latitude: point.latitude ?? null,
    longitude: point.longitude ?? null,
    locationAddress: point.locationAddress ?? null,
    locationMethod: point.locationMethod ?? null,
    // JSON original de Tive (#24, R7); los dobles del puerto no lo traen y se guarda el punto mapeado.
    raw: point.raw ?? point,
  };
}

/** Alerta REST → alerta normalizada. Los detalles dan el cierre en DTOs anteriores. */
export function mapShipmentAlert(alert: TiveAlert, shipmentId: string, fallbackAt: Date): NormalizedAlert | null {
  if (typeof alert.alertId !== 'string' || alert.alertId === '') return null;
  if (typeof alert.deviceId !== 'string' || alert.deviceId === '') return null;
  const occurredAt =
    (alert.dateTime === undefined ? null : parseTolerantDate(alert.dateTime)) ?? new Date(fallbackAt.getTime());
  return {
    alertId: alert.alertId,
    isClosed: alert.isClosed ?? (alert.details ?? []).some((detail) => (detail.reasons ?? []).includes('Closed')),
    deviceId: alert.deviceId,
    shipmentId,
    occurredAt,
    alertType: alert.type ?? null,
    source: 'api',
    raw: alert,
  };
}
