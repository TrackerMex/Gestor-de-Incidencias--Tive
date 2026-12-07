import type { RawEvent } from './worker-event.ts';
import { WorkerError, type WorkerReason } from './worker-error.ts';
import { parseTolerantDate } from './tolerant-date.ts';

/** Lectura normalizada lista para `readings` (R3). Nulos donde falta el dato. */
export interface NormalizedReading {
  readonly deviceId: string;
  readonly entryTime: Date;
  readonly shipmentId: string | null;
  readonly source: string;
  readonly temperatureCelsius: number | null;
  readonly temperatureFahrenheit: number | null;
  readonly humidityPercent: number | null;
  readonly pressurePsi: number | null;
  readonly lightLux: number | null;
  readonly batteryPercent: number | null;
  readonly isCharging: boolean | null;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly locationAddress: string | null;
  readonly locationMethod: string | null;
  readonly raw: unknown;
}

/** Alerta normalizada lista para `alerts` (R4). */
export interface NormalizedAlert {
  readonly alertId: string;
  readonly isClosed: boolean;
  readonly deviceId: string;
  readonly shipmentId: string | null;
  readonly occurredAt: Date | null;
  readonly alertType: string | null;
  readonly source: string;
  readonly raw: unknown;
}

type JsonRecord = Record<string, unknown>;

const recordOf = (value: unknown): JsonRecord | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;

const textOf = (value: unknown): string | null =>
  typeof value === 'string' ? value : null;

const numberOf = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
};

const boolOf = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null);

const nonEmptyText = (value: unknown, reason: WorkerReason): string => {
  if (typeof value !== 'string' || value === '') throw new WorkerError(reason);
  return value;
};

const shipmentOf = (record: JsonRecord): string | null => {
  const top = textOf(record['ShipmentId']);
  if (top !== null) return top;
  const shipment = recordOf(record['Shipment']);
  const nested = shipment === null ? null : textOf(shipment['Id']);
  return nested;
};

/** Normaliza una lectura; lanza `WorkerError` permanente si falta `DeviceId` (R3). */
export function normalizeReading(event: RawEvent): NormalizedReading {
  const record = recordOf(event.payload) ?? {};
  const deviceId = nonEmptyText(record['DeviceId'], 'missing-device-id');
  const entryTime =
    parseTolerantDate(record['EntryTimeEpoch']) ??
    parseTolerantDate(record['EntryTimeUtc']) ??
    event.receivedAt;
  const temperature = recordOf(record['Temperature']);
  const humidity = recordOf(record['Humidity']);
  const pressure = recordOf(record['Pressure']);
  const light = recordOf(record['Light']);
  const battery = recordOf(record['Battery']);
  const location = recordOf(record['Location']);
  return {
    deviceId,
    entryTime,
    shipmentId: shipmentOf(record),
    source: event.source,
    temperatureCelsius: temperature === null ? null : numberOf(temperature['Celsius']),
    temperatureFahrenheit: temperature === null ? null : numberOf(temperature['Fahrenheit']),
    humidityPercent: humidity === null ? null : numberOf(humidity['Percentage']),
    pressurePsi: pressure === null ? null : numberOf(pressure['Psi']),
    lightLux: light === null ? null : numberOf(light['Lux']),
    batteryPercent: battery === null ? null : numberOf(battery['Percentage']),
    isCharging: battery === null ? null : boolOf(battery['IsCharging']),
    latitude: location === null ? null : numberOf(location['Latitude']),
    longitude: location === null ? null : numberOf(location['Longitude']),
    locationAddress: location === null ? null : textOf(location['FormattedAddress']),
    locationMethod: location === null ? null : textOf(location['LocationMethod']),
    raw: event.payload,
  };
}

/** Normaliza una alerta; lanza `WorkerError` permanente si falta identidad (R4). */
export function normalizeAlert(event: RawEvent): NormalizedAlert {
  const record = recordOf(event.payload) ?? {};
  const alert = recordOf(record['Alert']) ?? {};
  const alertId = nonEmptyText(alert['AlertId'], 'missing-alert-id');
  if (typeof alert['IsClosed'] !== 'boolean') throw new WorkerError('invalid-is-closed');
  const topDevice = textOf(record['DeviceId']);
  const alertDevice = textOf(alert['DeviceId']);
  const deviceId = alertDevice ?? topDevice;
  if (deviceId === null) throw new WorkerError('missing-device-id');
  const alertShipment = textOf(alert['ShipmentId']);
  return {
    alertId,
    isClosed: alert['IsClosed'] as boolean,
    deviceId,
    shipmentId: alertShipment ?? shipmentOf(record),
    occurredAt:
      parseTolerantDate(record['RealDate']) ??
      parseTolerantDate(record['AlertDate']) ??
      event.receivedAt,
    alertType: textOf(alert['AlertType']) ?? textOf(record['AlertType']),
    source: event.source,
    raw: event.payload,
  };
}
