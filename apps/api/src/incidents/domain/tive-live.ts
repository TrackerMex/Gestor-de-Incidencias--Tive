export interface TiveLiveLink {
  readonly shipmentId: string | null;
  readonly alertId: string | null;
  readonly alertIssue?: 'tive_alert_link_missing' | 'tive_alert_link_unconfirmed';
}

export interface TiveLiveReader {
  find(incidentId: string): Promise<TiveLiveLink | null>;
}

export type TiveLiveErrorCode =
  | 'incident_not_found'
  | 'incident_unavailable'
  | 'tive_link_missing'
  | 'tive_not_configured'
  | 'tive_access_unavailable'
  | 'tive_rate_limited'
  | 'tive_timeout'
  | 'tive_unavailable';

export type TiveLiveIssueCode =
  | TiveLiveErrorCode
  | 'tive_alert_link_missing'
  | 'tive_alert_link_unconfirmed'
  | 'tive_alert_not_found'
  | 'tive_alert_ambiguous'
  | 'tive_no_data';

export interface TiveLiveIssue {
  readonly part: 'shipment' | 'alert';
  readonly code: TiveLiveIssueCode;
  readonly retryAfterSeconds?: number;
}

/**
 * Ubicación actual del envío (`currentLocation` de `GET /Shipments/{id}/status`, #24 R18), con la hora
 * de `lastUpdatedAt`. Coordenadas solo si las dos son finitas y están en rango; si no, `null`.
 */
export interface TiveLiveLocation {
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly address: string | null;
}

export interface TiveLiveView {
  readonly incidentId: string;
  readonly checkedAt: string;
  readonly shipment: {
    readonly lastUpdatedAt: string | null;
    readonly temperatureCelsius: number | null;
    readonly humidityPercent: number | null;
    readonly pressurePsi: number | null;
    readonly lightLux: number | null;
    readonly location: TiveLiveLocation | null;
  } | null;
  readonly alert: {
    readonly condition: 'active' | 'closed' | 'unknown';
    readonly observedAt: string | null;
    readonly resolutionStatus: null;
  } | null;
  readonly issues: readonly TiveLiveIssue[];
}
