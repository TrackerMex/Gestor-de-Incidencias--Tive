import type { AuditData, Row } from './audit-contract.ts';

// Solo campos y vocabularios conocidos de AlertPresetResponse. Ningún texto libre.
const families = [
  'temperatureTriggers',
  'cumulativeTemperatureTriggers',
  'percentTriggers',
  'arriveDepartTriggers',
  'intervalTriggers',
  'shockLightTriggers',
  'geofenceTriggers',
  'shipmentInboundTriggers',
  'booleanTriggers',
  'tiltTriggers',
  'routeDeviationTriggers',
];
const types = [
  'TemperatureMin',
  'TemperatureMax',
  'ProbeTemperatureMin',
  'ProbeTemperatureMax',
  'CumulativeTemperatureMin',
  'CumulativeTemperatureMax',
  'ShipmentArriveDepart',
  'ShipmentETA',
  'ShipmentDepartDelay',
  'ShipmentStopped',
  'Connectivity',
  'ShipmentInbound',
  'ShockEvents',
  'LightChanges',
  'SmartLight',
  'BatteryPowerMin',
  'HumidityMin',
  'HumidityMax',
  'LocationPerimeter',
  'PressureMin',
  'PressureMax',
  'PolygonGeofence',
  'RedZoneGeofence',
  'RiskZoneGeofence',
  'RouteGeofence',
  'SealTampered',
  'BeaconSeparation',
  'Tilt',
  'RouteDeviation',
];
const units = ['%', 'Percent', 'Percentage', 'C', 'F', 'Miles', 'Kilometers', 'LUX', 'G', 'Degrees'];
const times = ['Minutes', 'Hours', 'Days', 'Weeks'];

function allowed(value: unknown, options: string[]) {
  return typeof value === 'string' && options.some((option) => option.toLowerCase() === value.toLowerCase())
    ? value
    : null;
}

function numeric(value: unknown) {
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value)) value = Number(value);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function flag(value: unknown) {
  return typeof value === 'boolean' ? value : null;
}

function enabled(row: Row) {
  return flag(row.isEnabled) ?? flag(row.enabled) ?? flag(row.isActive);
}

function triggers(preset: Row) {
  return families.flatMap((family) => {
    const entries: unknown = preset[family];
    if (!Array.isArray(entries)) return [];
    return entries
      .filter((entry): entry is Row => entry !== null && typeof entry === 'object' && !Array.isArray(entry))
      .map((t) => ({
        family,
        type: allowed(t.type, types),
        triggerValue: numeric(t.triggerValue),
        triggerUnit: allowed(t.triggerUnit, units),
        intervalDelay: numeric(t.intervalDelay),
        intervalDelayUnit: allowed(t.intervalDelayUnit, times),
        duration: numeric(t.duration),
        durationUnit: allowed(t.durationUnit, times),
        measurementIntervalMinutes: numeric(t.measurementIntervalMinutes),
        alertOn: allowed(t.alertOn, ['Arrival', 'Departure', 'Inside', 'Outside']),
        enabled: enabled(t),
        isActiveAtOrigin: flag(t.isActiveAtOrigin),
        isActiveInTransit: flag(t.isActiveInTransit),
        isActiveAtDestination: flag(t.isActiveAtDestination),
      }));
  });
}

function snapshot(row: Row) {
  return {
    enabled: enabled(row),
    assignees: Array.isArray(row.assignees) ? row.assignees.length : null,
    notifyWhenActive: flag(row.notifyWhenActive),
    notifyAllCollaborators: flag(row.notifyAllCollaborators),
    triggerCounts: Object.fromEntries(
      families.map((family) => [family, Array.isArray(row[family]) ? row[family].length : null]),
    ),
    triggers: triggers(row),
  };
}

function activeTriggers(preset: Row, detail?: Row) {
  const merged = { ...preset, ...detail };
  if (enabled(merged) === false) return [];
  return triggers(merged).filter(
    (t) =>
      t.enabled !== false &&
      [t.isActiveAtOrigin, t.isActiveInTransit, t.isActiveAtDestination].some((stage) => stage !== false),
  );
}

function isLight(t: { type: string | null }) {
  return t.type === 'LightChanges' || t.type === 'SmartLight';
}

export function rules(preset: Row, detail?: Row) {
  const active = activeTriggers(preset, detail);
  return { battery: active.some((t) => t.type === 'BatteryPowerMin'), light: active.some(isLight) };
}

function alias(index: number) {
  return 'P' + (index + 1);
}

export function inventory(presets: Row[], details: Map<string, Row>) {
  return presets.map((preset, index) => {
    const detail = details.get(String(preset.id));
    return { alias: alias(index), list: snapshot(preset), detail: detail ? snapshot(detail) : null };
  });
}

type Account = Pick<AuditData, 'presets' | 'details' | 'complete'>;

// Orden de P01 a P10 según la observación del 14 de diciembre de 2026.
const names = [
  'Alerta Luz y Batería',
  'NOTIFICACIONES OMNI',
  'Patio Blvd Universidad',
  'Patio Carr. Colombia',
  'Patio Lib. Noreste',
  'Patio Olympic',
  'Patio Piedras Negras',
  'Puerto LZC',
  'Resguardo Kansas (Tren)',
  'Salidas y Llegadas',
];

function baseline(preset: Row, detail: Row | undefined, index: number) {
  const active = activeTriggers(preset, detail);
  function threshold(entries: typeof active, expected: number, units: string[]) {
    if (entries.length === 0 || entries.some((t) => t.triggerValue === null || !allowed(t.triggerUnit, units)))
      return null;
    return entries.every((t) => t.triggerValue === expected);
  }
  return {
    preset: alias(index),
    battery40Percent: threshold(
      active.filter((t) => t.type === 'BatteryPowerMin'),
      40,
      ['%', 'Percent', 'Percentage'],
    ),
    light2Lux: threshold(active.filter(isLight), 2, ['LUX']),
    listAssignees5: Array.isArray(preset.assignees) ? preset.assignees.length === 5 : null,
    detailAssignees6: Array.isArray(detail?.assignees) ? detail.assignees.length === 6 : null,
  };
}

function matchNames(account: Account) {
  const groups = names.map((_, i) => ({
    referenceName: 'P' + String(i + 1).padStart(2, '0'),
    presets: [] as string[],
  }));
  const additional: string[] = [];
  const first: ReturnType<typeof baseline>[] = [];
  let complete = account.complete;
  account.presets.forEach((preset, index) => {
    if (typeof preset.name !== 'string' || !preset.name.trim()) {
      complete = false;
      return;
    }
    const position = names.indexOf(preset.name);
    const group = groups[position];
    if (!group) additional.push(alias(index));
    else group.presets.push(alias(index));
    if (position === 0) first.push(baseline(preset, account.details.get(String(preset.id)), index));
  });
  const matches = groups.filter((g) => g.presets.length > 0);
  return {
    complete,
    matchedNames: matches.length,
    comparison: {
      matches,
      duplicates: groups.filter((g) => g.presets.length > 1).map((g) => g.referenceName),
      missing: groups.filter((g) => g.presets.length === 0).map((g) => g.referenceName),
      additional,
      baseline: first,
    },
  };
}

export function compare(accounts: Account[], referenceIndex?: number) {
  const reports = accounts.map(matchNames);
  const best = Math.max(0, ...reports.map((report) => report.matchedNames));
  const canInfer =
    best === names.length &&
    reports.every((report) => report.complete) &&
    reports.filter((report) => report.matchedNames === best).length === 1;
  const reference =
    referenceIndex ?? (canInfer ? reports.findIndex((report) => report.matchedNames === best) : undefined);
  return reports.map(({ complete, matchedNames, comparison }, index) => ({
    complete,
    matchedNames,
    candidate: reference === undefined ? best > 0 && matchedNames === best : index === reference,
    reference:
      reference === undefined
        ? 'unresolved'
        : index !== reference
          ? 'other'
          : referenceIndex === undefined
            ? 'inferred'
            : 'explicit',
    comparison: index === reference && complete ? comparison : null,
  }));
}
