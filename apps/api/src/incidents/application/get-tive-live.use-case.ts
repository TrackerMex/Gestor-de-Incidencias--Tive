import { parseTolerantDate } from '@/processing/domain/tolerant-date.ts';
import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import { TiveApiError, TiveAuthError, TiveRateLimitError } from '@/tive-api/domain/tive-errors.ts';
import type { DeviceLocation, ShipmentStatus, TiveAlert } from '@/tive-api/domain/tive-types.ts';
import type {
  TiveLiveErrorCode,
  TiveLiveIssue,
  TiveLiveLocation,
  TiveLiveReader,
  TiveLiveView,
} from '@/incidents/domain/tive-live.ts';

export class TiveLiveError extends Error {
  readonly code: TiveLiveErrorCode;
  readonly retryAfterSeconds: number | undefined;

  constructor(code: TiveLiveErrorCode, retryAfterSeconds?: number) {
    super(code);
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

interface LookupDeps {
  readonly reader: TiveLiveReader;
  readonly tive: TiveApiClient | undefined;
  readonly timeoutMs: number;
  readonly now?: () => number;
  readonly monotonicNow?: () => number;
}

const windowMs = 60_000;
const failurePriority = ['tive_access_unavailable', 'tive_rate_limited', 'tive_timeout', 'tive_unavailable'] as const;

function remoteFailure(error: unknown, signal: AbortSignal): TiveLiveError {
  if (error instanceof TiveRateLimitError) {
    return new TiveLiveError('tive_rate_limited', Math.max(1, Math.ceil(error.retryAfterMs / 1000)));
  }
  if (signal.aborted && error === signal.reason) return new TiveLiveError('tive_timeout');
  if (
    error instanceof TiveAuthError ||
    (error instanceof TiveApiError && (error.status === 401 || error.status === 403))
  ) {
    return new TiveLiveError('tive_access_unavailable');
  }
  return new TiveLiveError('tive_unavailable');
}

const inRange = (value: number | undefined, limit: number): value is number =>
  value !== undefined && Number.isFinite(value) && value >= -limit && value <= limit;

/** `currentLocation` → ubicación del panel (#24, R18): sin coordenadas válidas ni dirección, `null`. */
function asLocation(value: DeviceLocation | undefined): TiveLiveLocation | null {
  if (value === undefined) return null;
  const valid = inRange(value.latitude, 90) && inRange(value.longitude, 180);
  const address = value.address ?? null;
  if (!valid && address === null) return null;
  return {
    latitude: valid ? (value.latitude ?? null) : null,
    longitude: valid ? (value.longitude ?? null) : null,
    address,
  };
}

function asShipment(value: ShipmentStatus): TiveLiveView['shipment'] {
  const { temperatureCelsius, humidityPercent, pressurePsi, lightLux } = value;
  const location = asLocation(value.currentLocation);
  if (
    location === null &&
    [temperatureCelsius, humidityPercent, pressurePsi, lightLux].every((reading) => reading === undefined)
  ) {
    return null;
  }
  const updated = parseTolerantDate(value.lastUpdatedAt);
  return {
    lastUpdatedAt: updated === null || !Number.isFinite(updated.getTime()) ? null : updated.toISOString(),
    temperatureCelsius: temperatureCelsius ?? null,
    humidityPercent: humidityPercent ?? null,
    pressurePsi: pressurePsi ?? null,
    lightLux: lightLux ?? null,
    location,
  };
}

/**
 * La alerta pertenece al envío consultado si su `shipmentId` o su `publicShipmentId` es ese envío, o
 * si no trae ninguno (#24, R19). En la forma real, `publicShipmentId` es el ID de la ruta (E2).
 */
function belongsTo(alert: TiveAlert, shipmentId: string): boolean {
  if (alert.shipmentId === undefined && alert.publicShipmentId === undefined) return true;
  return alert.shipmentId === shipmentId || alert.publicShipmentId === shipmentId;
}

function asAlert(alert: TiveAlert): TiveLiveView['alert'] {
  const details = alert.details ?? [];
  const reasons = details.flatMap((detail) => detail.reasons ?? []);
  let latest: Date | null = null;
  for (const detail of details) {
    const date = parseTolerantDate(detail.dateTime);
    if (date !== null && Number.isFinite(date.getTime()) && (latest === null || date > latest)) latest = date;
  }
  return {
    condition:
      alert.isClosed === true || (alert.isClosed === undefined && reasons.includes('Closed'))
        ? 'closed'
        : alert.isClosed === false || reasons.includes('Created') || reasons.includes('Latest')
          ? 'active'
          : 'unknown',
    observedAt: latest?.toISOString() ?? null,
    resolutionStatus: null,
  };
}

export class GetTiveLive {
  private readonly deps: LookupDeps;
  private readonly now: () => number;
  private readonly clock: () => number;
  private readonly hits = new Map<string, number[]>();
  private readonly active = new Set<string>();

  constructor(deps: LookupDeps) {
    this.deps = deps;
    this.now = deps.now ?? Date.now;
    this.clock = deps.monotonicNow ?? deps.now ?? (() => performance.now());
  }

  private admit(userId: string): void {
    const now = this.clock();
    for (const [actor, hits] of this.hits) {
      const recent = hits.filter((hit) => hit > now - windowMs);
      if (recent.length === 0) this.hits.delete(actor);
      else this.hits.set(actor, recent);
    }
    const hits = this.hits.get(userId) ?? [];
    const first = hits[0];
    if (hits.length >= 6 && first !== undefined) {
      throw new TiveLiveError('tive_rate_limited', Math.max(1, Math.ceil((first + windowMs - now) / 1000)));
    }
    if (this.active.has(userId) || this.active.size >= 4) throw new TiveLiveError('tive_rate_limited', 1);
    hits.push(now);
    this.hits.set(userId, hits);
    this.active.add(userId);
  }

  async execute(incidentId: string, userId: string, requestSignal?: AbortSignal): Promise<TiveLiveView> {
    const link = await this.deps.reader.find(incidentId).catch(() => {
      throw new TiveLiveError('incident_unavailable');
    });
    if (link === null) throw new TiveLiveError('incident_not_found');
    const { shipmentId, alertId } = link;
    if (shipmentId === null) throw new TiveLiveError('tive_link_missing');
    const { tive } = this.deps;
    if (tive === undefined) throw new TiveLiveError('tive_not_configured');
    if (requestSignal?.aborted === true) throw new TiveLiveError('tive_timeout');
    this.admit(userId);

    const deadline = new AbortController();
    const started = this.clock();
    const timer = setTimeout(() => deadline.abort(), this.deps.timeoutMs);
    const signal = requestSignal === undefined ? deadline.signal : AbortSignal.any([requestSignal, deadline.signal]);
    const control = { signal, remainingMs: () => this.deps.timeoutMs - (this.clock() - started) };
    try {
      const [shipment, alertList] = await Promise.allSettled([
        tive.getShipmentStatus(shipmentId, undefined, control),
        alertId === null ? Promise.resolve([]) : tive.getShipmentAlerts(shipmentId, undefined, control),
      ]);
      const issues: TiveLiveIssue[] = [];
      const failures: TiveLiveError[] = [];
      const failure = (part: TiveLiveIssue['part'], reason: unknown): void => {
        const error = remoteFailure(reason, signal);
        failures.push(error);
        issues.push(
          error.retryAfterSeconds === undefined
            ? { part, code: error.code }
            : { part, code: error.code, retryAfterSeconds: error.retryAfterSeconds },
        );
      };
      let shipmentView: TiveLiveView['shipment'] = null;
      if (shipment.status === 'fulfilled') {
        shipmentView = asShipment(shipment.value);
        if (shipmentView === null) issues.push({ part: 'shipment', code: 'tive_no_data' });
      } else failure('shipment', shipment.reason);

      let alertView: TiveLiveView['alert'] = null;
      if (alertId === null) {
        issues.push({ part: 'alert', code: link.alertIssue ?? 'tive_alert_link_missing' });
      } else if (alertList.status === 'rejected') {
        failure('alert', alertList.reason);
      } else {
        const matches = alertList.value.filter((alert) => alert.alertId === alertId && belongsTo(alert, shipmentId));
        if (matches.length === 1) alertView = asAlert(matches[0]!);
        else
          issues.push({ part: 'alert', code: matches.length === 0 ? 'tive_alert_not_found' : 'tive_alert_ambiguous' });
      }

      if (shipmentView === null && alertView === null && failures.length > 0) {
        for (const code of failurePriority) {
          const match = failures.find((error) => error.code === code);
          if (match !== undefined) throw match;
        }
      }
      return {
        incidentId,
        checkedAt: new Date(this.now()).toISOString(),
        shipment: shipmentView,
        alert: alertView,
        issues,
      };
    } finally {
      clearTimeout(timer);
      this.active.delete(userId);
    }
  }
}
