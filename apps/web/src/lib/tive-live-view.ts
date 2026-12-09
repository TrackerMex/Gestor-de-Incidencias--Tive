export interface TiveLiveView {
  incidentId: string;
  checkedAt: string;
  shipment: {
    lastUpdatedAt: string | null;
    temperatureCelsius: number | null;
    humidityPercent: number | null;
    pressurePsi: number | null;
    lightLux: number | null;
    /** Ubicación actual del envío (#24 R18): dirección o coordenadas; sin ella, `null`. */
    location: { latitude: number | null; longitude: number | null; address: string | null } | null;
  } | null;
  alert: { condition: 'active' | 'closed' | 'unknown'; observedAt: string | null; resolutionStatus: null } | null;
  issues: ReadonlyArray<{ part: 'shipment' | 'alert'; code: string; retryAfterSeconds?: number }>;
}

const messages: Readonly<Record<string, string>> = {
  incident_not_found: 'Incidencia no encontrada',
  incident_unavailable: 'No se pudo leer la incidencia',
  tive_link_missing: 'Esta incidencia no tiene un envío vinculado a Tive',
  tive_not_configured: 'La consulta en Tive no está configurada',
  tive_access_unavailable: 'No se pudo autenticar la consulta en Tive',
  tive_timeout: 'Tive tardó demasiado en responder',
  tive_unavailable: 'Tive no está disponible en este momento',
  tive_alert_link_missing: 'La incidencia no tiene una alerta vinculada a Tive',
  tive_alert_link_unconfirmed: 'El vínculo de la alerta con Tive está por confirmar',
  tive_alert_not_found: 'Tive no devolvió la alerta vinculada',
  tive_alert_ambiguous: 'Tive devolvió más de una alerta para el vínculo',
  tive_no_data: 'Tive no devolvió mediciones del envío',
  unauthorized: 'Inicia sesión para consultar Tive',
  forbidden: 'No tienes permiso para consultar Tive',
};

/** Texto de la fila «Ubicación» (#24 R20): la dirección o «latitud, longitud»; sin ninguna, `null`. */
export function liveLocationText(
  location: NonNullable<TiveLiveView['shipment']>['location'] | undefined,
): string | null {
  if (location === null || location === undefined) return null;
  if (location.address !== null) return location.address;
  if (location.latitude === null || location.longitude === null) return null;
  return `${location.latitude}, ${location.longitude}`;
}

export function liveMessage(code: string, waitSeconds?: number): string {
  if (code === 'tive_rate_limited') return `Límite de consultas alcanzado. Intenta en ${waitSeconds ?? 1} s`;
  return Object.hasOwn(messages, code) ? messages[code]! : 'No se pudo consultar Tive';
}

export function retryAfterSeconds(raw: string | null): number {
  if (raw === null || !/^\d{1,3}$/.test(raw)) return 1;
  return Math.max(1, Math.min(60, Number(raw)));
}
