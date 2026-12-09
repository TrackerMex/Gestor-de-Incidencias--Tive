import { readFileSync } from 'node:fs';

// Muestras REST reales y anonimizadas de `docs/payloads/rest/` (#24, R21). Los tests las leen del
// disco y las sirven tal cual desde su `fetch` falso: la muestra versionada es la única fuente.
const samplesDir = new URL('../../../../docs/payloads/rest/', import.meta.url);

export type RestSampleName =
  | 'shipment-tracker-data.json'
  | 'device-last-location.json'
  | 'shipment-status.json'
  | 'shipment-alerts.json'
  | 'devices.json'
  | 'device.json'
  | 'shipments.json'
  | 'device-alerts.json';

/** Texto de la muestra, sin transformar. */
export function restSampleText(name: RestSampleName): string {
  return readFileSync(new URL(name, samplesDir), 'utf8');
}

/** Muestra ya parseada (una copia nueva en cada llamada). */
export function restSample(name: RestSampleName): unknown {
  return JSON.parse(restSampleText(name)) as unknown;
}
