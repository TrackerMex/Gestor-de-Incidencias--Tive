import type { DashboardKpis, IncidentPage } from './api.ts';
import { MX_ZONE, formatMxDateTime } from './format-mx.ts';
import type { IncidentDetail, IncidentSummary, Telemetry } from './types.ts';

type ListRead = (params: URLSearchParams, signal: AbortSignal) => Promise<IncidentPage>;

const mxClock = new Intl.DateTimeFormat('es-MX', {
  timeZone: MX_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
const mxCalendar = new Intl.DateTimeFormat('es-MX', {
  timeZone: MX_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

export function roomClock(now: number) {
  return { time: mxClock.format(now), date: mxCalendar.format(now) };
}

export function duration(openedAt: string, now: number): string {
  const age = now - Date.parse(openedAt);
  if (!Number.isFinite(age)) return '—';
  const seconds = Math.floor(Math.max(0, age) / 1000);
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function wallKpis(kpis: DashboardKpis, now: number) {
  return [
    { label: 'Críticas sin atender', value: String(kpis.criticalUnattendedCount), tone: 'critica' },
    { label: 'Abiertas', value: String(kpis.openCount) },
    { label: 'Relevantes', value: String(kpis.relevantCount), tone: 'relevante' },
    {
      label: 'Más antigua sin atender',
      value: kpis.oldestUnattended === null ? '—' : duration(kpis.oldestUnattended.openedAt, now),
      tone: kpis.oldestUnattended?.overTarget ? 'critica' : undefined,
      hint:
        kpis.oldestUnattended?.targetMinutes == null ? undefined : `Meta: ${kpis.oldestUnattended.targetMinutes} min`,
    },
    { label: 'Resueltas en el turno', value: String(kpis.resolvedInShiftCount), tone: 'ok' },
  ];
}

export function attentionLabel(item: IncidentSummary): string {
  const state = item.status === 'open' ? 'Sin atender' : item.status === 'in_progress' ? 'En progreso' : 'Resuelta';
  return item.closedAt !== null && item.status !== 'resolved' ? `${state} · condición cerrada` : state;
}

export function criticalOpen(items: readonly IncidentSummary[]): IncidentSummary[] {
  return items
    .filter((item) => item.severity === 'critica' && item.status !== 'resolved')
    .sort(
      (a, b) =>
        Number(a.status !== 'open') - Number(b.status !== 'open') ||
        Date.parse(a.openedAt) - Date.parse(b.openedAt) ||
        a.id.localeCompare(b.id),
    );
}

export async function loadOpenIncidents(read: ListRead, filters: URLSearchParams, signal: AbortSignal) {
  async function list(status: 'open' | 'in_progress') {
    const params = new URLSearchParams(filters);
    params.delete('cursor');
    params.set('status', status);
    params.set('limit', '100');
    const seen = new Set<string>();
    const items: IncidentSummary[] = [];
    for (;;) {
      signal.throwIfAborted();
      const page = await read(params, signal);
      items.push(...page.items.filter((item) => item.status === status));
      if (page.nextCursor === null) return items;
      if (seen.has(page.nextCursor)) throw new Error('Cursor de incidencias repetido');
      seen.add(page.nextCursor);
      params.set('cursor', page.nextCursor);
    }
  }
  const pages = await Promise.all([list('open'), list('in_progress')]);
  return [...new Map(pages.flat().map((item) => [item.id, item])).values()];
}

async function mapLimited<T, R>(
  items: readonly T[],
  project: (item: T) => Promise<R>,
  signal: AbortSignal,
): Promise<R[]> {
  const pairs = items.entries();
  const result: R[] = [];
  async function work() {
    for (const [i, item] of pairs) {
      signal.throwIfAborted();
      result[i] = await project(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(items.length, 4) }, work));
  return result;
}

export interface AlertLocation {
  incident: IncidentSummary;
  location: Telemetry['location'];
  failed: boolean;
}

export function loadLocations(
  items: readonly IncidentSummary[],
  read: (id: string, signal: AbortSignal) => Promise<Telemetry>,
  signal: AbortSignal,
): Promise<AlertLocation[]> {
  return mapLimited(
    items,
    async (incident) => {
      try {
        const { location } = await read(incident.id, signal);
        const valid = location !== null && Math.abs(location.latitude) <= 90 && Math.abs(location.longitude) <= 180;
        return { incident, location: valid ? location : null, failed: false };
      } catch {
        signal.throwIfAborted();
        return { incident, location: null, failed: true };
      }
    },
    signal,
  );
}

export interface TickerEntry {
  key: string;
  kind: 'opened' | 'closed';
  at: string;
  time: string;
  type: string | null;
  deviceId: string;
  simulation: boolean;
}

export async function loadTicker(
  read: ListRead,
  detail: (id: string, signal: AbortSignal) => Promise<IncidentDetail>,
  signal: AbortSignal,
): Promise<TickerEntry[]> {
  const pages = await Promise.all(
    ['all', 'simulations'].map((view) => read(new URLSearchParams({ limit: '12', view }), signal)),
  );
  const ids = [...new Set(pages.flatMap((page) => page.items.slice(0, 12).map((item) => item.id)))];
  const details = await mapLimited(ids, (id) => detail(id, signal), signal);
  const events = new Map<string, TickerEntry>();
  for (const item of details) {
    function add(kind: TickerEntry['kind'], date: string | null, type: string | null): boolean {
      const stamp = date === null ? NaN : Date.parse(date);
      if (!Number.isFinite(stamp)) return false;
      const at = new Date(stamp).toISOString();
      const key = `${item.id}:${kind}:${at}`;
      if (!events.has(key)) {
        events.set(key, {
          key,
          kind,
          at,
          type: type ?? item.alertType,
          deviceId: item.deviceId,
          simulation: item.simulation,
          time: formatMxDateTime(at).slice(11),
        });
      }
      return true;
    }
    let hasOpening = false;
    for (const phase of item.alerts) {
      if (phase.isClosed) add('closed', phase.occurredAt, phase.alertType);
      else if (add('opened', phase.occurredAt, phase.alertType)) hasOpening = true;
    }
    if (!hasOpening) add('opened', item.openedAt, item.alertType);
  }
  return [...events.values()].sort((a, b) => b.at.localeCompare(a.at) || a.key.localeCompare(b.key)).slice(0, 3);
}
