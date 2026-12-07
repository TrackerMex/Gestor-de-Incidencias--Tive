/** Clasificación por forma del payload (R2, decisión 4 de la spec). */
export type EventKind = 'reading' | 'alert' | 'unknown-shape';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Un payload con objeto `Alert` es alerta; con `DeviceId` (string no vacío)
 * y sin `Alert` es lectura; lo demás es forma desconocida. No usa
 * `EntityName` ni URLs: no están garantizados.
 */
export function classifyEvent(payload: unknown): EventKind {
  if (!isObject(payload)) return 'unknown-shape';
  if (isObject(payload['Alert'])) return 'alert';
  return typeof payload['DeviceId'] === 'string' && payload['DeviceId'] !== '' ? 'reading' : 'unknown-shape';
}
