import type { AuditData, Row } from './audit-contract.ts';
import { rules } from './audit-inventory.ts';

function row(value: unknown): Row | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Row;
}

function presetKey(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
}

interface Preset extends ReturnType<typeof rules> {
  alias: string;
}

const reasons = {
  desconocida: 'datos incompletos',
  'sin resolver': 'referencias sin resolver',
  identificada: 'sin regla activa identificada',
  'lista vacía': 'sin asignación explícita',
};

function inspect(alias: string, ids: unknown, index: Map<string, Preset>) {
  const matched = new Set<Preset>();
  let invalid = !Array.isArray(ids);
  let unresolved = false;
  if (Array.isArray(ids)) {
    for (const id of ids) {
      const key = presetKey(id);
      if (key === undefined) {
        invalid = true;
        continue;
      }
      const preset = index.get(key);
      if (preset) matched.add(preset);
      else unresolved = true;
    }
  }
  const assignment = invalid
    ? 'desconocida'
    : unresolved
      ? 'sin resolver'
      : matched.size
        ? 'identificada'
        : 'lista vacía';
  const presets = [...matched];
  return {
    alias,
    assignment,
    presets: presets.map((p) => p.alias),
    battery: presets.some((p) => p.battery) ? 'evidencia' : reasons[assignment],
    light: presets.some((p) => p.light) ? 'evidencia' : reasons[assignment],
  };
}

function summarize(entities: ReturnType<typeof inspect>[]) {
  return {
    inspected: entities.length,
    battery: entities.filter((e) => e.battery === 'evidencia').length,
    light: entities.filter((e) => e.light === 'evidencia').length,
    entities,
  };
}

// Un aviso puede aparecer en ambas fuentes. Se cuentan observaciones por separado.
function origins(alerts: Row[], index: Map<string, Preset>) {
  const counts = { observations: alerts.length, known: 0, unresolved: 0, withoutId: 0 };
  for (const alert of alerts) {
    const key = presetKey(row(alert.trigger)?.alertPresetId);
    if (key === undefined) counts.withoutId++;
    else if (index.has(key)) counts.known++;
    else counts.unresolved++;
  }
  return counts;
}

export function coverage(data: AuditData) {
  const index = new Map<string, Preset>();
  data.presets.forEach((preset, i) => {
    const key = presetKey(preset.id);
    if (key !== undefined) index.set(key, { alias: 'P' + (i + 1), ...rules(preset, data.details.get(key)) });
  });
  const devices = data.devices.map((device, i) => inspect('D' + (i + 1), device.alertPresetIds, index));
  const shipmentsWithoutLegData: string[] = [];
  const legs = data.shipments.flatMap((shipment, i) => {
    const alias = 'S' + (i + 1);
    const segments =
      Array.isArray(shipment.shipmentLegs) && shipment.shipmentLegs.length ? shipment.shipmentLegs : shipment.legs;
    if (!Array.isArray(segments) || !segments.length) {
      shipmentsWithoutLegData.push(alias);
      return [];
    }
    return segments.map((leg: unknown, j: number) => inspect(alias + '.L' + (j + 1), row(leg)?.alertPresetIds, index));
  });
  return {
    inventoryComplete: data.complete,
    devices: summarize(devices),
    legs: summarize(legs),
    protection: 'sin confirmar',
    shipmentsWithoutLegData,
    rest: {
      devices: origins(data.deviceAlerts, index),
      shipments: origins(data.shipmentAlerts, index),
    },
    webhook: 'sin confirmar',
  };
}
