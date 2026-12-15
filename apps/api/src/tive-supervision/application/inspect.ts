import type { AuditReader, ReadResult, Row } from '@/tive-api/domain/audit-contract.ts';
import type { Input, Progress } from '@/tive-supervision/domain/contracts.ts';

const batchSize = 100;
type Phase = 'inventory' | 'coverage' | 'alerts';
type Kind = 'preset' | 'shipment' | 'device' | 'shipmentAlerts' | 'deviceAlerts';
const resource = {
  preset: ['AlertPresets', 'id', 'Detalle de presets'],
  shipment: ['Shipments', 'publicShipmentId', 'Detalle de envíos'],
  device: ['Devices', 'deviceId', 'Detalle de dispositivos'],
  shipmentAlerts: ['Shipments', 'publicShipmentId', 'Alertas de envío'],
  deviceAlerts: ['Devices', 'deviceId', 'Alertas de dispositivo'],
} as const;

export interface Checkpoint {
  account: string;
  input: Input;
  queues: Record<Kind, number[]>;
  offset: number;
  failures: Set<string>;
  forbiddenInventory: boolean;
  retryAt?: number;
}
interface Inspection {
  input: Input;
  errors: string[];
  next?: Checkpoint;
  retryAt?: number;
  useful: boolean;
  denied: boolean;
}

function id(value: unknown) {
  if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
  if (typeof value === 'string' && value.trim() && value.isWellFormed() && value !== '.' && value !== '..')
    return value;
}

function legs(row: Row): Row[] {
  const source = Array.isArray(row.shipmentLegs) && row.shipmentLegs.length ? row.shipmentLegs : row.legs;
  return Array.isArray(source)
    ? source.map((item) => (item && typeof item === 'object' && !Array.isArray(item) ? item : {}))
    : [];
}

function mergeLegs(original: Row[], detail: Row[]) {
  if (!original.length) return detail;
  // Cuando cambió el número de tramos no se pueden emparejar por posición.
  if (original.length !== detail.length) return original;
  return original.map((leg, index) => {
    const candidate = detail[index]!;
    return {
      ...candidate,
      ...leg,
      alertPresetIds: Array.isArray(leg.alertPresetIds) ? leg.alertPresetIds : candidate.alertPresetIds,
    };
  });
}

function observation(row: Row): Row {
  const { alertId, deviceId, shipmentId, publicShipmentId } = row;
  const trigger = row.trigger as Row | undefined;
  const details = Array.isArray(row.details)
    ? row.details.map((d) => ({ dateTime: d?.dateTime, reasons: d?.reasons }))
    : undefined;
  return {
    alertId,
    deviceId,
    shipmentId,
    publicShipmentId,
    trigger: { type: trigger?.type, alertPresetId: trigger?.alertPresetId },
    details,
  };
}

function pending(input: Input) {
  const devices = input.devices.map((_, i) => i);
  const shipments = input.shipments.map((_, i) => i);
  return {
    preset: input.presets.map((_, i) => i),
    shipment: shipments.filter((i) => {
      const segments = legs(input.shipments[i]!);
      return !segments.length || segments.some((leg) => !Array.isArray(leg.alertPresetIds));
    }),
    device: devices.filter((i) => !Array.isArray(input.devices[i]!.alertPresetIds)),
    deviceAlerts: devices,
    shipmentAlerts: shipments,
  };
}

function prioritize(devices: Row[], shipments: Row[]) {
  const active = (s: Row) => s.isStarted === true && s.isCompleted === false;
  shipments.sort((a, b) => Number(active(b)) - Number(active(a)));
  const linked = new Set(
    shipments.filter(active).flatMap((s) => (Array.isArray(s.deviceIds) ? s.deviceIds.map(id) : [])),
  );
  devices.sort((a, b) => Number(linked.has(id(b.deviceId))) - Number(linked.has(id(a.deviceId))));
}

export async function inspect(
  reader: AuditReader,
  accountId: string,
  endMs: number,
  progress: (p: Progress) => void,
  valid: () => Promise<boolean>,
  prior?: Checkpoint,
): Promise<Inspection> {
  if (prior && (prior.account !== accountId || prior.input.endMs !== endMs)) throw new Error('invalid_checkpoint');
  const failures = new Set(prior?.failures);
  let retryAt = prior?.retryAt;
  let useful = !!prior;
  let deniedCount = 0;
  async function authorize() {
    if (!(await valid())) throw new Error('access_revoked');
  }
  async function read(label: string, path: string) {
    await authorize();
    const result: ReadResult = await reader
      .read(path, accountId, endMs, valid)
      .catch(() => ({ rows: [], requests: 0, errors: ['read_failed'] }));
    await authorize();
    const rows = result.rows.filter((r) => r.accountId === undefined || id(r.accountId) === accountId);
    if (rows.length !== result.rows.length) failures.add(label + ' · datos inconsistentes');
    if (rows.length || (!result.errors.length && !result.rows.length)) useful = true;
    const forbidden = result.errors.includes('http_403');
    if (forbidden) deniedCount++;
    if (result.retryAt !== undefined) retryAt = Math.max(retryAt ?? 0, result.retryAt);
    for (const code of result.errors) {
      const message =
        code === 'http_403'
          ? 'sin acceso'
          : code === 'http_429'
            ? 'límite de solicitudes'
            : code === 'page_limit'
              ? 'límite de páginas'
              : 'lectura incompleta';
      failures.add(label + ' · ' + message);
    }
    return { rows, forbidden, complete: !result.errors.length && rows.length === result.rows.length };
  }
  async function load() {
    progress({ phase: 'inventory', done: 0, total: null });
    const presets = await read('Presets', '/AlertPresets');
    progress({ phase: 'inventory', done: 1, total: 3 + presets.rows.length });
    const devices = await read('Dispositivos', '/Devices');
    progress({ phase: 'inventory', done: 2, total: 3 + presets.rows.length });
    const shipments = await read('Envíos', '/Shipments');
    prioritize(devices.rows, shipments.rows);
    const input: Input = {
      endMs,
      presets: presets.rows,
      complete: presets.complete,
      details: new Map(),
      devices: devices.rows,
      shipments: shipments.rows.map((s) => ({ ...s, shipmentLegs: legs(s) })),
      deviceAlerts: [],
      shipmentAlerts: [],
      deniedDevices: new Set(),
      deniedShipments: new Set(),
      deniedPresets: new Set(),
    };
    if (devices.forbidden) {
      const seen = new Set(input.devices.map((d) => id(d.deviceId)));
      for (const row of [...input.shipments, ...input.shipments.flatMap(legs)]) {
        if (Array.isArray(row.deviceIds)) {
          for (const key of row.deviceIds) if (!seen.has(id(key))) input.deniedDevices.add(String(key));
        }
      }
    }
    return { input, queues: pending(input), offset: 0, forbiddenInventory: presets.forbidden };
  }
  const { input, queues, offset, forbiddenInventory } = prior ?? (await load());

  async function visit(kind: Kind, index: number) {
    const [collection, field, label] = resource[kind];
    const entity =
      collection === 'Devices'
        ? input.devices[index]!
        : collection === 'Shipments'
          ? input.shipments[index]!
          : input.presets[index]!;
    const key = id(entity[field]);
    if (!key) {
      failures.add(label + ' · falta identificador');
      return;
    }
    const alerts = kind === 'deviceAlerts' || kind === 'shipmentAlerts';
    const result = await read(label, '/' + collection + '/' + encodeURIComponent(key) + (alerts ? '/alerts' : ''));
    if (alerts) {
      const target = kind === 'deviceAlerts' ? input.deviceAlerts : input.shipmentAlerts;
      for (const r of result.rows) target.push(observation(r));
      return;
    }
    if (result.forbidden) {
      const denied =
        kind === 'preset' ? input.deniedPresets : kind === 'device' ? input.deniedDevices : input.deniedShipments;
      denied.add(key);
    }
    const [detail] = result.rows;
    if (!detail || (detail[field] !== undefined && id(detail[field]) !== key)) {
      if (result.complete) failures.add(label + ' · detalle no verificable');
      return;
    }
    if (kind === 'preset') input.details.set(key, detail);
    if (kind === 'device') {
      if (Array.isArray(detail.alertPresetIds))
        input.devices[index] = { ...entity, alertPresetIds: detail.alertPresetIds };
      else failures.add(label + ' · asignaciones pendientes');
    }
    if (kind === 'shipment') {
      const segments = mergeLegs(legs(entity), legs(detail));
      input.shipments[index] = { ...detail, ...entity, shipmentLegs: segments };
      if (!segments.length || segments.some((leg) => !Array.isArray(leg.alertPresetIds)))
        failures.add(label + ' · asignaciones pendientes');
    }
  }

  // Las colas se fijan en la primera lectura. Resolver un dato omitido no
  // desplaza los índices de los siguientes lotes, ni repite observaciones.
  const pendingLabels: string[] = [];
  async function batch(phase: Phase, kinds: Kind[]) {
    const listings = phase === 'inventory' ? 3 : 0;
    const total = kinds.reduce((n, k) => n + queues[k].length, listings);
    let done = kinds.reduce((n, k) => n + Math.min(offset, queues[k].length), listings);
    progress({ phase, done, total });
    for (const kind of kinds) {
      for (const index of queues[kind].slice(offset, offset + batchSize)) {
        await visit(kind, index);
        progress({ phase, done: ++done, total });
      }
      if (queues[kind].length > offset + batchSize)
        pendingLabels.push(resource[kind][2] + ' · quedan lotes pendientes');
    }
  }
  await batch('inventory', ['preset']);
  await batch('coverage', ['shipment', 'device']);
  await batch('alerts', ['shipmentAlerts', 'deviceAlerts']);
  if (forbiddenInventory) {
    const seen = new Set(input.presets.map((p) => id(p.id)));
    for (const entity of [...input.devices, ...input.shipments.flatMap(legs)]) {
      if (Array.isArray(entity.alertPresetIds))
        for (const key of entity.alertPresetIds) if (!seen.has(id(key))) input.deniedPresets.add(String(key));
    }
  }
  await authorize();
  const next = pendingLabels.length
    ? { account: accountId, input, queues, offset: offset + batchSize, failures, forbiddenInventory, retryAt }
    : undefined;
  return {
    input,
    next,
    errors: [...failures, ...pendingLabels],
    denied: !useful && deniedCount === 3,
    useful,
    retryAt,
  };
}
