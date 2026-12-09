/**
 * Tipos del puerto `TiveApiClient` (dominio puro, sin HTTP).
 * Todos los campos son opcionales: Tive puede omitir nulos y añadir campos
 * nuevos (`docs/tive/api.md` § URL base y alcance); lo ausente o `null` se
 * expone como `undefined` y lo desconocido se ignora en el mapeo.
 */

export interface TimeRange {
  readonly start?: Date;
  readonly end?: Date;
}

export interface ListShipmentsParams extends TimeRange {
  readonly states?: readonly string[];
  readonly shipmentIds?: readonly string[];
}

export interface TrackerDataParams extends TimeRange {
  readonly filterByProcessingTime?: boolean;
}

export interface DeviceAlertsParams {
  readonly start: Date;
  readonly end?: Date;
}

export interface ShipmentStatusOptions {
  readonly loadTemperatureCalculations?: boolean;
  readonly degreeMinutesMinTemp?: number;
  readonly degreeMinutesMaxTemp?: number;
}

/** Estado de resolución del PUT de alertas (`3` reservado a Tive: se rechaza en local). */
export type AlertResolutionStatus = 0 | 1 | 2;

export interface Account {
  readonly accountId?: number;
  readonly name?: string;
}

export interface Shipment {
  readonly shipmentId?: string;
  readonly publicShipmentId?: string;
  readonly description?: string;
  readonly deviceIds?: readonly string[];
  readonly autoComplete?: boolean;
  readonly autoCompleteHoursDelay?: number;
  readonly sharedUrl?: string;
  readonly isShared?: boolean;
  readonly isStarted?: boolean;
  readonly isDeparted?: boolean;
  readonly isCompleted?: boolean;
  /** Tramos y campos personalizados: forma no fijada por la referencia, se pasan tal cual si existen. */
  readonly legs?: unknown;
  readonly customFields?: unknown;
}

export interface ShipmentStatus {
  readonly lastUpdatedAt?: string;
  readonly totalDistanceKm?: number;
  readonly traveledDistanceKm?: number;
  readonly remainingDistanceKm?: number;
  readonly temperatureCelsius?: number;
  readonly humidityPercent?: number;
  readonly pressurePsi?: number;
  readonly lightLux?: number;
  /** Ubicación actual del envío (`currentLocation`), con la hora de `lastUpdatedAt` (#24). */
  readonly currentLocation?: DeviceLocation;
}

export interface TrackerDataPoint {
  readonly deviceId?: string;
  readonly entryTime?: string;
  readonly temperatureCelsius?: number;
  readonly humidityPercent?: number;
  readonly pressurePsi?: number;
  readonly lightLux?: number;
  readonly batteryPercent?: number;
  readonly latitude?: number;
  readonly longitude?: number;
  /** Dirección formateada (`location` string en `trackerData`), tal como llega (#24). */
  readonly locationAddress?: string;
  /** Método de ubicación (`gps`, `wifi`, `cel`…), tal como llega, sin normalizar el caso (#24). */
  readonly locationMethod?: string;
  /** Elemento original de `data[]` tal como lo devolvió Tive, sin copiar ni transformar (#24, R7). */
  readonly raw?: unknown;
}

export interface Device {
  readonly deviceId?: string;
  readonly deviceName?: string;
  readonly accountId?: number;
  readonly batteryPercent?: number;
  readonly description?: string;
  /** Intervalo de transmisión en minutos (`GET /Devices/{deviceId}`, R10 de #7). */
  readonly transmissionIntervalMinutes?: number;
  /** Última ubicación conocida del dispositivo (`lastLocation`), sin fecha propia (#24). */
  readonly lastLocation?: DeviceLocation;
}

export interface DeviceLocation {
  readonly name?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly address?: string;
  readonly method?: string;
}

export interface DeviceStatus {
  readonly deviceId?: string;
  readonly currentLocation?: DeviceLocation;
  readonly isAttachedToShipment?: boolean;
  readonly shipmentId?: string;
  readonly lastUpdatedAt?: string;
  readonly temperatureCelsius?: number;
  readonly humidityPercent?: number;
  readonly pressurePsi?: number;
  readonly lightLux?: number;
  readonly batteryPercent?: number;
}

export interface AlertDetail {
  readonly type?: string;
  readonly value?: unknown;
  readonly dateTime?: string;
  readonly reasons?: readonly string[];
  readonly location?: DeviceLocation;
}

export interface TiveAlert {
  readonly accountId?: number;
  readonly isClosed?: boolean;
  readonly alertId?: string;
  readonly deviceId?: string;
  /** En la forma real es otro identificador del envío, no el de la ruta (#24, E2). */
  readonly shipmentId?: string;
  /** En la forma real es el `shipmentId` de la ruta `/Shipments/{shipmentId}/alerts` (#24, E2). */
  readonly publicShipmentId?: string;
  readonly type?: string;
  readonly value?: unknown;
  readonly dateTime?: string;
  readonly details?: readonly AlertDetail[];
}
