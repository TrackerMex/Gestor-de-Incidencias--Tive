import { formatMxDateTime } from './format-mx.ts';
import type { Report, Settings, Stage, Status } from './supervision-types.ts';

type Leg = Report['legs'][number];
export const stages: Stage[] = ['origin', 'transit', 'destination'];
export const stageNames: Record<Stage, string> = { origin: 'Origen', transit: 'Tránsito', destination: 'Destino' };
export const coverageNames: Record<Status, string> = {
  covered: 'Regla identificada',
  missing: 'Sin regla aplicable',
  unknown: 'Por verificar',
  denied: 'Sin acceso',
};
export const stateNames: Record<Leg['state'], string> = {
  active: 'Activo',
  completed: 'Terminado',
  upcoming: 'Próximo',
  unknown: 'Indeterminado',
};

export function countLegs(rows: Pick<Leg, 'shipment' | 'leg'>[]): number {
  return new Set(rows.map((row) => JSON.stringify([row.shipment, row.leg]))).size;
}

export function valueText(value: boolean | number | null) {
  if (value === null) return 'Sin dato';
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  return String(value);
}

export function settingsDiffer(list: Settings, detail: Settings | null) {
  if (!detail) return false;
  const normalize = (settings: Settings) =>
    JSON.stringify([
      settings.assignees,
      settings.notifyWhenActive,
      settings.notifyAllCollaborators,
      settings.triggers.map((t) => JSON.stringify(t)).sort(),
    ]);
  return normalize(list) !== normalize(detail);
}

export function order(row: Leg) {
  if (row.state === 'active') return row.priority ? 0 : 1;
  if (row.state === 'completed') return 4;
  return row.state === 'upcoming' ? 2 : 3;
}

export function mexicoTime(ms: number | null) {
  return ms === null ? 'Sin lectura' : formatMxDateTime(new Date(ms).toISOString());
}
