import { parseTolerantDate } from '@/processing/domain/tolerant-date.ts';
import type { TiveClientConfig } from '@/config/config.ts';
import type { TiveApiClient, TiveReadControl } from '@/tive-api/domain/tive-api-client.ts';
import type {
  Account,
  AlertDetail,
  AlertResolutionStatus,
  Device,
  DeviceAlertsParams,
  DeviceLocation,
  DeviceStatus,
  ListShipmentsParams,
  Shipment,
  ShipmentStatus,
  ShipmentStatusOptions,
  TimeRange,
  TiveAlert,
  TrackerDataParams,
  TrackerDataPoint,
} from '@/tive-api/domain/tive-types.ts';
import type { FetchFn, TiveClock } from './tive-transport.ts';
import { defaultFetch, systemClock, withAbort } from './tive-transport.ts';
import { TiveTokenProvider } from './tive-token-provider.ts';
import { TiveRateLimiter } from './tive-rate-limiter.ts';
import { performTiveRequest } from './tive-request.ts';
import { TiveApiError } from '@/tive-api/domain/tive-errors.ts';

/* Mapeo tolerante: lo ausente o null es undefined, lo desconocido se ignora. */
const asString = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

const asNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
};

const asBoolean = (value: unknown): boolean | undefined => (typeof value === 'boolean' ? value : undefined);

const asStringArray = (value: unknown): readonly string[] | undefined =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : undefined;

const asUnknown = (value: unknown): unknown => (value === undefined ? undefined : value);

type JsonRecord = Record<string, unknown>;

const recordOf = (value: unknown): JsonRecord | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as JsonRecord) : undefined;

/** Texto no vacío (#24): vacío, solo espacios o no string es `undefined`; se devuelve sin recortar. */
const asText = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined;

interface Coordinates {
  readonly latitude?: number;
  readonly longitude?: number;
}

/**
 * Coordenadas de un registro de Tive (#24, R2): `coordinates.latitude` y `coordinates.longitude` y, si
 * no hay `coordinates`, `latitude` y `longitude` del propio registro. Regla del par: las dos son
 * números (o strings numéricos) o ninguna se expone. El cero es un dato.
 */
const coordinatesOf = (record: JsonRecord): Coordinates => {
  const source = recordOf(record['coordinates']) ?? record;
  const latitude = asNumber(source['latitude']);
  const longitude = asNumber(source['longitude']);
  return latitude === undefined || longitude === undefined ? {} : { latitude, longitude };
};

/** `YYYY-MM-DDTHH:mm:ssZ` sin milisegundos (`docs/tive/api.md` § Fechas de la API). */
export const formatTiveDate = (date: Date): string => date.toISOString().replace(/\.\d{3}Z$/, 'Z');

/** Identificadores opacos codificados por segmento (decisión 1 de la spec). */
export const encodeTiveId = (id: string): string => encodeURIComponent(id);

/** Partes de una dirección objeto (`address` de dispositivos y estados), en el orden fijo de #24 R3. */
const ADDRESS_PARTS = ['street', 'sublocality', 'locality', 'state', 'postalCode', 'country'] as const;

/** Dirección objeto → texto: cada parte recortada, sin las vacías y unidas con «, »; sin partes, `undefined`. */
const composeAddress = (value: unknown): string | undefined => {
  const record = recordOf(value);
  if (record === undefined) return undefined;
  const parts = ADDRESS_PARTS.map((key) => record[key])
    .filter((part): part is string => typeof part === 'string')
    .map((part) => part.trim())
    .filter((part) => part !== '');
  return parts.length === 0 ? undefined : parts.join(', ');
};

/**
 * Objeto de ubicación de Tive (#24, R3): `details[].location` de las alertas, `lastLocation` del
 * dispositivo y `currentLocation` de los estados. Dirección: `formattedAddress`, `address` string o
 * `address` objeto compuesto. Método: `locationMethod`, con `method` como respaldo, tal cual llega.
 */
export const mapLocation = (value: unknown): DeviceLocation | undefined => {
  const record = recordOf(value);
  if (record === undefined) return undefined;
  const { latitude, longitude } = coordinatesOf(record);
  return {
    name: asString(record['name']),
    latitude,
    longitude,
    address: asText(record['formattedAddress']) ?? asText(record['address']) ?? composeAddress(record['address']),
    method: asText(record['locationMethod']) ?? asText(record['method']),
  };
};

const mapAlertDetail = (value: unknown): AlertDetail => {
  const record = recordOf(value) ?? {};
  const reasons = record['reasons'];
  return {
    type: asString(record['type']),
    value: asUnknown(record['value'] === undefined ? record['details'] : record['value']),
    dateTime: asString(record['dateTime']),
    reasons: Array.isArray(reasons) ? reasons.filter((item): item is string => typeof item === 'string') : undefined,
    location: mapLocation(record['location']),
  };
};

const mapAlert = (value: unknown): TiveAlert => {
  const record = recordOf(value) ?? {};
  const details = Array.isArray(record['details']) ? record['details'].map(mapAlertDetail) : undefined;
  let latestDate: string | undefined;
  let latestTime = -Infinity;
  let latestType: string | undefined;
  let latestTypedTime = -Infinity;
  for (const detail of details ?? []) {
    const time = parseTolerantDate(detail.dateTime)?.getTime() ?? NaN;
    if (time > latestTime) {
      latestTime = time;
      latestDate = detail.dateTime;
    }
    if (detail.type?.trim() && (latestType === undefined || time > latestTypedTime)) {
      latestType = detail.type;
      latestTypedTime = Number.isFinite(time) ? time : -Infinity;
    }
  }
  return {
    accountId: asNumber(record['accountId']),
    isClosed: asBoolean(record['isClosed']),
    alertId: asString(record['alertId'] ?? record['id']),
    deviceId: asString(record['deviceId']),
    shipmentId: asString(record['shipmentId']),
    publicShipmentId: asString(record['publicShipmentId']),
    type: latestType ?? asString(recordOf(record['trigger'])?.['type']) ?? asString(record['type']),
    value: asUnknown(record['value']),
    dateTime: latestDate ?? asString(record['dateTime']),
    details,
  };
};

const mapShipment = (value: unknown): Shipment => {
  const record = recordOf(value) ?? {};
  const delayMinutes = asNumber(record['autoCompleteMinutesDelay']);
  return {
    shipmentId: asString(record['shipmentId']),
    publicShipmentId: asString(record['publicShipmentId']),
    description: asString(record['description']),
    deviceIds: asStringArray(record['deviceIds']),
    autoComplete: asBoolean(record['autoComplete']),
    autoCompleteHoursDelay:
      asNumber(record['autoCompleteHoursDelay']) ?? (delayMinutes === undefined ? undefined : delayMinutes / 60),
    sharedUrl: asString(record['sharedUrl']),
    isShared: asBoolean(record['isShared']),
    isStarted: asBoolean(record['isStarted']),
    isDeparted: asBoolean(record['isDeparted']),
    isCompleted: asBoolean(record['isCompleted']),
    legs: asUnknown(record['shipmentLegs'] ?? record['legs']),
    customFields: asUnknown(record['customFields']),
  };
};

const mapShipmentStatus = (value: unknown): ShipmentStatus => {
  const record = recordOf(value) ?? {};
  return {
    lastUpdatedAt: asString(record['lastUpdatedAt']),
    totalDistanceKm: asNumber(record['totalDistanceKm'] ?? record['routeDistanceLeftInKm']),
    traveledDistanceKm: asNumber(record['traveledDistanceKm']),
    remainingDistanceKm: asNumber(record['remainingDistanceKm'] ?? record['routeDistanceLeftInKm']),
    // Forma real (#24, R5): `current*`, como respaldo de las claves que ya se leían. °C, como `trackerData`.
    temperatureCelsius: asNumber(record['temperatureCelsius'] ?? record['temperature'] ?? record['currentTemperature']),
    humidityPercent: asNumber(record['humidityPercent'] ?? record['humidity'] ?? record['currentHumidity']),
    pressurePsi: asNumber(record['pressurePsi'] ?? record['pressure']),
    lightLux: asNumber(record['lightLux'] ?? record['light'] ?? record['currentLight']),
    currentLocation: mapLocation(record['currentLocation']),
  };
};

const mapTrackerPoint = (value: unknown): TrackerDataPoint => {
  const record = recordOf(value) ?? {};
  // La ubicación va en la raíz del punto; `location` como objeto (E3) completa lo que falte.
  const own = coordinatesOf(record);
  const nested = mapLocation(record['location']);
  const coordinates =
    own.latitude !== undefined || nested?.latitude === undefined || nested.longitude === undefined
      ? own
      : { latitude: nested.latitude, longitude: nested.longitude };
  return {
    deviceId: asString(record['deviceId']),
    entryTime: asString(record['entryTime'] ?? record['measurementTime'] ?? record['dateTime']),
    temperatureCelsius: asNumber(record['temperatureCelsius'] ?? record['temperature']),
    humidityPercent: asNumber(record['humidityPercent'] ?? record['humidity']),
    pressurePsi: asNumber(record['pressurePsi'] ?? record['pressure']),
    lightLux: asNumber(record['lightLux'] ?? record['light']),
    batteryPercent: asNumber(record['batteryPercent'] ?? record['battery']),
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    locationAddress: asText(record['location']) ?? nested?.address,
    locationMethod: asText(record['locationMethod']) ?? nested?.method,
    raw: value,
  };
};

const mapDevice = (value: unknown): Device => {
  const record = recordOf(value) ?? {};
  return {
    deviceId: asString(record['deviceId']),
    deviceName: asString(record['deviceName']),
    accountId: asNumber(record['accountId']),
    batteryPercent: asNumber(record['batteryPercent']),
    description: asString(record['description']),
    transmissionIntervalMinutes: asNumber(record['transmissionInterval']),
    lastLocation: mapLocation(record['lastLocation']),
  };
};

const mapDeviceStatus = (value: unknown): DeviceStatus => {
  const record = recordOf(value) ?? {};
  return {
    deviceId: asString(record['deviceId']),
    currentLocation: mapLocation(record['currentLocation']),
    isAttachedToShipment: asBoolean(record['isAttachedToShipment']),
    shipmentId: asString(record['shipmentId']),
    lastUpdatedAt: asString(record['lastUpdatedAt']),
    temperatureCelsius: asNumber(record['temperatureCelsius'] ?? record['temperature']),
    humidityPercent: asNumber(record['humidityPercent'] ?? record['humidity']),
    pressurePsi: asNumber(record['pressurePsi'] ?? record['pressure']),
    lightLux: asNumber(record['lightLux'] ?? record['light']),
    batteryPercent: asNumber(record['batteryPercent'] ?? record['batteryPowerPercent']),
  };
};

const mapAccount = (value: unknown): Account => {
  const record = recordOf(value) ?? {};
  return {
    accountId: asNumber(record['accountId'] ?? record['id']),
    name: asString(record['accountName']) ?? asString(record['name']),
  };
};

export interface HttpTiveApiClientDeps {
  readonly config: TiveClientConfig;
  readonly fetchFn?: FetchFn;
  readonly clock?: TiveClock;
}

type QueryValue = string | readonly string[] | undefined;

const timeParam = (date: Date | undefined): string | undefined =>
  date === undefined ? undefined : formatTiveDate(date);

const boolParam = (value: boolean | undefined): string | undefined => (value === undefined ? undefined : String(value));

/**
 * `TiveApiClient` sobre `fetch` nativo (R5–R10). Una instancia por proceso
 * (decisión 6: la crea `main.ts` cuando lleguen #7 y #10).
 */
export class HttpTiveApiClient implements TiveApiClient {
  private readonly baseUrl: string;
  private readonly accountId: number;
  private readonly timeoutMs: number;
  private readonly readOnly: boolean;
  private readonly provider: TiveTokenProvider;
  private readonly limiter: TiveRateLimiter;
  private readonly fetchFn: FetchFn;
  private readonly clock: TiveClock;

  constructor(deps: HttpTiveApiClientDeps) {
    this.baseUrl = deps.config.baseUrl;
    this.accountId = deps.config.accountId;
    this.timeoutMs = deps.config.timeoutMs;
    this.readOnly = deps.config.readOnly ?? false;
    const fetchFn = deps.fetchFn ?? defaultFetch;
    this.fetchFn = this.readOnly ? (url, init) => fetchFn(url, { ...init, redirect: 'error' }) : fetchFn;
    this.clock = deps.clock ?? systemClock;
    this.provider = new TiveTokenProvider({
      baseUrl: deps.config.baseUrl,
      clientId: deps.config.clientId,
      clientSecret: deps.config.clientSecret,
      refreshMarginS: deps.config.tokenRefreshMarginS,
      fetchFn: this.fetchFn,
      clock: this.clock,
    });
    this.limiter = new TiveRateLimiter(this.clock);
  }

  private call(
    method: 'GET' | 'PUT',
    routeTemplate: string,
    path: string,
    query: Readonly<Record<string, QueryValue>> = {},
    opts: { account?: boolean; body?: string; absoluteUrl?: string; control?: TiveReadControl | undefined } = {},
  ): Promise<Response> {
    if (this.readOnly && method !== 'GET') {
      return Promise.reject(new TiveApiError('Escrituras de Tive deshabilitadas en modo solo lectura'));
    }
    const url = new URL(opts.absoluteUrl ?? this.baseUrl + path);
    if (opts.absoluteUrl === undefined) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) continue;
        if (typeof value === 'string') {
          url.searchParams.append(key, value);
        } else {
          for (const item of value) url.searchParams.append(key, item);
        }
      }
    }
    const headers: Record<string, string> = {};
    if (opts.body !== undefined) headers['content-type'] = 'application/json';
    return performTiveRequest(
      {
        provider: this.provider,
        limiter: this.limiter,
        fetchFn: this.fetchFn,
        clock: this.clock,
        accountId: opts.account === false ? null : this.accountId,
        timeoutMs: this.timeoutMs,
        retryAfterCapMs: 60_000,
      },
      { method, routeTemplate, url: url.toString(), body: opts.body, headers, control: opts.control },
    );
  }

  private async callJson(
    method: 'GET' | 'PUT',
    routeTemplate: string,
    path: string,
    query: Readonly<Record<string, QueryValue>> = {},
    opts: { account?: boolean; body?: string; absoluteUrl?: string; control?: TiveReadControl | undefined } = {},
  ): Promise<unknown> {
    const res = await this.call(method, routeTemplate, path, query, opts);
    if (res.status === 204) return undefined;
    const text = await withAbort(opts.control?.signal, () => res.text());
    if (text === '') return undefined;
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new TiveApiError(`tive request failed: ${method} ${routeTemplate} (invalid JSON)`, res.status);
    }
  }

  private rewriteNext(next: string): string {
    const base = new URL(this.baseUrl);
    const url = new URL(next, this.baseUrl);
    if (url.origin !== base.origin) {
      url.protocol = base.protocol;
      url.host = base.host;
    }
    return url.toString();
  }

  private pagedUrl(path: string, query: Readonly<Record<string, QueryValue>>): string {
    const url = new URL(this.baseUrl + path);
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      if (typeof value === 'string') {
        url.searchParams.append(key, value);
      } else {
        for (const item of value) url.searchParams.append(key, item);
      }
    }
    const requested = Number(url.searchParams.get('PageSize') ?? '50');
    url.searchParams.set('PageSize', String(Math.min(Number.isFinite(requested) ? requested : 50, 50)));
    return url.toString();
  }

  private async getPaged<T>(
    routeTemplate: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    map: (item: unknown) => T,
    account = true,
    control?: TiveReadControl,
  ): Promise<T[]> {
    const items: T[] = [];
    const seen = new Set<string>();
    let next: string | null = this.pagedUrl(path, query);
    while (next !== null) {
      const current = this.rewriteNext(next);
      if (seen.has(current)) {
        throw new TiveApiError(`tive request failed: GET ${routeTemplate} (pagination loop)`);
      }
      seen.add(current);
      const body = await this.callJson('GET', routeTemplate, '', {}, { account, absoluteUrl: current, control });
      const data = (recordOf(body) ?? {})['data'];
      if (control !== undefined && !Array.isArray(data)) {
        throw new TiveApiError(`tive request failed: GET ${routeTemplate} (invalid page)`);
      }
      if (Array.isArray(data)) {
        for (const item of data) items.push(map(item));
      }
      const rawNext = (recordOf(body) ?? {})['next'];
      if (control !== undefined && rawNext != null && typeof rawNext !== 'string') {
        throw new TiveApiError(`tive request failed: GET ${routeTemplate} (invalid page)`);
      }
      next = typeof rawNext === 'string' && rawNext !== '' ? rawNext : null;
    }
    return items;
  }

  async listAccounts(): Promise<Account[]> {
    return this.getPaged('/Accounts', '/Accounts', {}, mapAccount, false);
  }

  async listShipments(params: ListShipmentsParams = {}): Promise<Shipment[]> {
    return this.getPaged(
      '/Shipments',
      '/Shipments',
      {
        States: params.states === undefined ? undefined : [...params.states],
        Start: timeParam(params.start),
        End: timeParam(params.end),
        ShipmentIds: params.shipmentIds === undefined ? undefined : [...params.shipmentIds].join(','),
      },
      mapShipment,
    );
  }

  async getShipment(shipmentId: string): Promise<Shipment> {
    const body = await this.callJson('GET', '/Shipments/{shipmentId}', `/Shipments/${encodeTiveId(shipmentId)}`);
    return mapShipment(body);
  }

  async getShipmentStatus(
    shipmentId: string,
    options: ShipmentStatusOptions = {},
    control?: TiveReadControl,
  ): Promise<ShipmentStatus> {
    const body = await this.callJson(
      'GET',
      '/Shipments/{shipmentId}/status',
      `/Shipments/${encodeTiveId(shipmentId)}/status`,
      {
        loadTemperatureCalculations: boolParam(options.loadTemperatureCalculations),
        degreeMinutesMinTemp:
          options.degreeMinutesMinTemp === undefined ? undefined : String(options.degreeMinutesMinTemp),
        degreeMinutesMaxTemp:
          options.degreeMinutesMaxTemp === undefined ? undefined : String(options.degreeMinutesMaxTemp),
      },
      { control },
    );
    if (control !== undefined && recordOf(body) === undefined) {
      throw new TiveApiError('tive request failed: GET /Shipments/{shipmentId}/status (invalid response)');
    }
    return mapShipmentStatus(body);
  }

  async getShipmentTrackerData(shipmentId: string, params: TrackerDataParams = {}): Promise<TrackerDataPoint[]> {
    return this.getPaged(
      '/Shipments/{shipmentId}/trackerData',
      `/Shipments/${encodeTiveId(shipmentId)}/trackerData`,
      {
        Start: timeParam(params.start),
        End: timeParam(params.end),
        FilterByProcessingTime: boolParam(params.filterByProcessingTime),
      },
      mapTrackerPoint,
    );
  }

  async getShipmentAlerts(shipmentId: string, params: TimeRange = {}, control?: TiveReadControl): Promise<TiveAlert[]> {
    return this.getPaged(
      '/Shipments/{shipmentId}/alerts',
      `/Shipments/${encodeTiveId(shipmentId)}/alerts`,
      {
        Start: timeParam(params.start),
        End: timeParam(params.end),
      },
      mapAlert,
      true,
      control,
    );
  }

  async listDevices(): Promise<Device[]> {
    return this.getPaged('/Devices', '/Devices', {}, mapDevice);
  }

  async getDevice(deviceId: string): Promise<Device> {
    const body = await this.callJson('GET', '/Devices/{deviceId}', `/Devices/${encodeTiveId(deviceId)}`);
    return mapDevice(body);
  }

  async getDeviceStatus(deviceId: string): Promise<DeviceStatus> {
    const body = await this.callJson('GET', '/Devices/{deviceId}/status', `/Devices/${encodeTiveId(deviceId)}/status`);
    return mapDeviceStatus(body);
  }

  async getDeviceAlerts(deviceId: string, params: DeviceAlertsParams): Promise<TiveAlert[]> {
    return this.getPaged(
      '/Devices/{deviceId}/alerts',
      `/Devices/${encodeTiveId(deviceId)}/alerts`,
      {
        Start: formatTiveDate(params.start),
        End: timeParam(params.end),
      },
      mapAlert,
    );
  }

  async updateAlertStatus(shipmentId: string, alertId: string, status: AlertResolutionStatus): Promise<void> {
    if (!Number.isInteger(status) || status < 0 || status > 2) {
      throw new TiveApiError(
        `tive request failed: PUT /Shipments/{shipmentId}/alerts/{alertId}/status (invalid status)`,
      );
    }
    await this.call(
      'PUT',
      '/Shipments/{shipmentId}/alerts/{alertId}/status',
      `/Shipments/${encodeTiveId(shipmentId)}/alerts/${encodeTiveId(alertId)}/status`,
      {},
      { body: JSON.stringify({ status }) },
    );
  }
}
