import type { Row } from '@/tive-api/domain/audit-contract.ts';
import { inventory } from '@/tive-api/domain/audit-inventory.ts';
import type { Evidence, Finding, Input, Report, Settings, Stage, Status } from './contracts.ts';

type Sensor = 'battery' | 'light';
type Preset = ReturnType<typeof inventory>[number]['list'];
type Leg = Report['legs'][number];

function id(v: unknown) {
  if (typeof v === 'string' && v.trim()) return v;
  if (typeof v === 'number' && Number.isSafeInteger(v)) return String(v);
}
function record(v: unknown): Row {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Row) : {};
}

function settings(preset: Preset): Settings {
  const { assignees, notifyWhenActive, notifyAllCollaborators } = preset;
  return {
    assignees,
    notifyWhenActive,
    notifyAllCollaborators,
    triggers: preset.triggers.map((t) => ({
      type: t.type,
      triggerValue: t.triggerValue,
      triggerUnit: t.triggerUnit,
      intervalDelay: t.intervalDelay,
      intervalDelayUnit: t.intervalDelayUnit,
      enabled: t.enabled,
      isActiveAtOrigin: t.isActiveAtOrigin,
      isActiveInTransit: t.isActiveInTransit,
      isActiveAtDestination: t.isActiveAtDestination,
    })),
  };
}

const flags = {
  origin: 'isActiveAtOrigin',
  transit: 'isActiveInTransit',
  destination: 'isActiveAtDestination',
} as const;
const families = { battery: 'percentTriggers', light: 'shockLightTriggers' };

function matrix(resolve: (stage: Stage, type: Sensor) => Finding): Evidence {
  const pair = (stage: Stage) => ({ battery: resolve(stage, 'battery'), light: resolve(stage, 'light') });
  return { origin: pair('origin'), transit: pair('transit'), destination: pair('destination') };
}
function finding(status: Status, reason: string, rules: string[] = []): Finding {
  return { status, reason, rules };
}
function applies(config: Preset, stage: Stage, sensor: Sensor): Status {
  if (config.enabled === false) return 'missing';
  const family = families[sensor];
  const triggers = config.triggers.filter((t) => t.family === family);
  let unknown = triggers.length !== config.triggerCounts[family];
  for (const t of triggers) {
    if (t.enabled === false || t[flags[stage]] === false) continue;
    if (!t.type) {
      unknown = true;
      continue;
    }
    const relevant =
      sensor === 'battery' ? t.type === 'BatteryPowerMin' : t.type === 'LightChanges' || t.type === 'SmartLight';
    if (!relevant) continue;
    if (t[flags[stage]] === true) return 'covered';
    unknown = true;
  }
  return unknown ? 'unknown' : 'missing';
}

function indexRules(data: Input) {
  const index = new Map<string, Evidence>();
  const names = new Map<string, string>();
  const presets = inventory(data.presets, data.details).map(({ alias, list, detail }, i) => {
    const row = data.presets[i]!;
    const name = id(row.name) ?? alias;
    const key = id(row.id);
    if (key) {
      names.set(key, name);
      index.set(
        key,
        matrix((stage, sensor) => {
          const listed = applies(list, stage, sensor);
          const detailed = detail ? applies(detail, stage, sensor) : 'unknown';
          if (listed !== 'unknown' && detailed !== 'unknown' && listed !== detailed)
            return finding('unknown', 'Lista y detalle contradictorios');
          const status = detailed === 'unknown' ? listed : detailed;
          if (status === 'covered') return finding(status, 'Regla aplicable', [name]);
          if (data.deniedPresets.has(key)) return finding('denied', 'Detalle de regla sin acceso');
          return status === 'missing'
            ? finding(status, 'Sin activador aplicable')
            : finding(status, 'Etapa o activador sin confirmar');
        }),
      );
    }
    return { alias, name, list: settings(list), detail: detail ? settings(detail) : null };
  });
  function evaluate(value: unknown, denied: boolean) {
    if (denied && !Array.isArray(value)) return matrix(() => finding('denied', 'Acceso denegado'));
    if (!Array.isArray(value)) return matrix(() => finding('unknown', 'Asignación sin verificar'));
    if (!value.length) return matrix(() => finding('missing', 'Sin asignaciones explícitas'));
    const keys = Array.from(new Set(value.map(id)));
    return matrix((stage, type) => {
      const results = keys.map((key) => {
        const match = key && index.get(key);
        if (match) return match[stage][type];
        return key && data.deniedPresets.has(key)
          ? finding('denied', 'Preset sin acceso')
          : finding('unknown', 'Referencia sin resolver');
      });
      return combine(results);
    });
  }
  return { presets, names, evaluate };
}

function combine(parts: Finding[]): Finding {
  const rules = parts.flatMap((f) => f.rules);
  if (rules.length) return finding('covered', 'Regla aplicable', [...new Set(rules)]);
  return (
    parts.find((f) => f.status === 'denied') ??
    parts.find((f) => f.status === 'unknown') ??
    finding('missing', 'Sin regla aplicable')
  );
}

function stateOf(s: Row): Leg['state'] {
  if (s.isCompleted === true) return s.isStarted === false ? 'unknown' : 'completed';
  if (s.isCompleted !== false) return 'unknown';
  if (s.isStarted === true) return 'active';
  return s.isStarted === false && s.isDeparted !== true ? 'upcoming' : 'unknown';
}

// El indicador de salida global solo permite localizar una etapa en envíos de tramo único.
function currentStage(s: Row, leg: Row, single: boolean, endMs: number): Stage | null {
  if (stateOf(s) !== 'active' || leg.completedDateTimeUtc != null) return null;
  const times = [leg.startDateTimeUtc, leg.departureDateTimeUtc, leg.arrivalDateTimeUtc]
    .filter((v) => v != null)
    .map((v) => (typeof v === 'string' ? Date.parse(v) : NaN));
  if (times.some((t, i) => !Number.isFinite(t) || t > endMs || (i > 0 && times[i - 1]! > t))) return null;
  if (leg.arrivalDateTimeUtc != null) return 'destination';
  if (leg.departureDateTimeUtc != null) return 'transit';
  if (single && typeof s.isDeparted === 'boolean') return s.isDeparted ? 'transit' : 'origin';
  return leg.startDateTimeUtc != null ? 'origin' : null;
}

export function project(data: Input): Report {
  const { presets, names, evaluate } = indexRules(data);
  const units = new Map<string, Report['devices'][number]>();
  const devices = data.devices.map((row, index) => {
    const key = id(row.deviceId);
    const device = id(row.deviceName) ?? key ?? 'D' + (index + 1);
    const evidence = evaluate(row.alertPresetIds, !!key && data.deniedDevices.has(key));
    const result = { device, evidence };
    if (key) units.set(key, result);
    return result;
  });
  const legs: Leg[] = [];
  const publicRefs = new Map<string, string>();
  data.shipments.forEach((s, i) => {
    const ref = id(s.publicShipmentId);
    const shipment = ref ?? 'S' + (i + 1);
    const internal = id(s.shipmentId);
    if (internal) publicRefs.set(internal, shipment);
    const state = stateOf(s);
    const raw = s.shipmentLegs ?? s.legs;
    const segments = Array.isArray(raw) && raw.length ? raw.map(record) : [];
    const denied = !!ref && data.deniedShipments.has(ref);
    const activeByDevice = new Map<string, Leg>();
    for (const [j, l] of (segments.length ? segments : [{} as Row]).entries()) {
      const stage = segments.length ? currentStage(s, l, segments.length === 1, data.endMs) : null;
      // Con varios tramos y varias unidades la lista global no identifica qué unidad recorrió cada tramo.
      const globalIds = s.deviceIds;
      const ambiguous = segments.length > 1 && Array.isArray(globalIds) && globalIds.length > 1;
      const ids = l.deviceIds ?? (id(l.deviceId) ? [l.deviceId] : ambiguous ? undefined : globalIds);
      const keys = Array.isArray(ids) && ids.length ? new Set(ids.map(id)) : [undefined];
      const segment = evaluate(l.alertPresetIds, denied);
      for (const key of keys) {
        const unit = key ? units.get(key) : undefined;
        const direct = unit?.evidence ?? evaluate(undefined, !!key && data.deniedDevices.has(key));
        const combined =
          key && segments.length
            ? matrix((step, type) => combine([direct[step][type], segment[step][type]]))
            : evaluate(undefined, denied);
        const priority =
          stage !== null &&
          (combined[stage].battery.status === 'missing' || combined[stage].light.status === 'missing');
        const entry: Leg = {
          shipment,
          leg: segments.length ? 'Tramo ' + (j + 1) : 'Tramo sin verificar',
          device: unit?.device ?? key ?? 'Sin identificar',
          state,
          stage,
          direct,
          segment,
          combined,
          priority,
        };
        if (key && stage) {
          const previous = activeByDevice.get(key);
          if (previous) {
            // Dos tramos aparentemente abiertos en paralelo impiden afirmar la etapa actual.
            previous.stage = null;
            previous.priority = false;
            entry.stage = null;
            entry.priority = false;
          } else activeByDevice.set(key, entry);
        }
        legs.push(entry);
      }
    }
  });
  const order = { active: 0, upcoming: 1, unknown: 2, completed: 3 };
  legs.sort((a, b) => Number(b.priority) - Number(a.priority) || order[a.state] - order[b.state]);
  return { presets, devices, legs, ...duplicates(data, names, units, publicRefs) };
}

function createdAt(row: Row) {
  if (!Array.isArray(row.details)) return;
  const values = new Set<string>();
  for (const item of row.details) {
    const { dateTime, reasons } = record(item);
    if (!Array.isArray(reasons) || !reasons.includes('Created')) continue;
    if (typeof dateTime !== 'string') return;
    // Temporal conserva la precisión submilisegundo y normaliza offsets equivalentes.
    try {
      values.add(Temporal.Instant.from(dateTime).toString());
    } catch {
      return;
    }
  }
  if (values.size === 1) return [...values][0];
}

function event(row: Row, refs: Map<string, string>) {
  const trigger = record(row.trigger);
  const created = createdAt(row);
  const device = id(row.deviceId);
  const internal = id(row.shipmentId);
  const listed = internal && refs.get(internal);
  const shipment = id(row.publicShipmentId) ?? listed;
  if (listed && shipment !== listed) return;
  const type = id(trigger.type);
  const preset = id(trigger.alertPresetId);
  if (!device || !shipment || !type || !preset || !created || !/^[A-Za-z][a-zA-Z0-9]{0,79}$/.test(type)) return;
  const key = JSON.stringify([id(row.accountId), device, shipment, type, created]);
  return { key, device, shipment, type, created, preset };
}

function duplicates(
  data: Input,
  names: Map<string, string>,
  units: Map<string, Report['devices'][number]>,
  refs: Map<string, string>,
) {
  const unique = new Map<string, ReturnType<typeof event>>();
  let insufficient = 0;
  for (const rows of [data.deviceAlerts, data.shipmentAlerts]) {
    for (const row of rows) {
      const key = id(row.alertId);
      if (!key) {
        insufficient++;
        continue;
      }
      const current = event(row, refs);
      const prior = unique.get(key);
      if (unique.has(key) && (prior?.key !== current?.key || prior?.preset !== current?.preset))
        unique.set(key, undefined);
      else unique.set(key, current);
    }
  }
  const end = BigInt(data.endMs) * 1_000_000n;
  const start = end - 86_400_000_000_000n;
  const groups = new Map<string, Report['duplicates'][number] & { ids: Set<string> }>();
  for (const e of unique.values()) {
    if (!e) {
      insufficient++;
      continue;
    }
    const created = Temporal.Instant.from(e.created).epochNanoseconds;
    if (created < start || created > end) continue;
    const group = groups.get(e.key) ?? {
      shipment: e.shipment,
      device: units.get(e.device)?.device ?? e.device,
      type: e.type,
      created: e.created,
      count: 0,
      presets: [],
      ids: new Set<string>(),
    };
    group.count++;
    if (!names.has(e.preset)) names.set(e.preset, 'Preset sin resolver ' + (names.size + 1));
    group.ids.add(e.preset);
    groups.set(e.key, group);
  }
  const duplicates = Array.from(groups.values())
    .filter((g) => g.ids.size >= 2)
    .map(({ ids, ...group }) => ({ ...group, presets: Array.from(ids, (x) => names.get(x)!) }));
  return {
    duplicates,
    alerts: {
      devices: data.deviceAlerts.length,
      shipments: data.shipmentAlerts.length,
      unique: unique.size,
      insufficient,
    },
  };
}
