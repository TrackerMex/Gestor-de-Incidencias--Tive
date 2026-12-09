import { mxDayEndUtc, mxDayStartUtc } from './format-mx.ts';
import type { SessionUser } from './api.ts';
import type { IncidentStatus } from './types.ts';

export const guardTabs = [
  { value: 'alertas', label: 'Alertas' },
  { value: 'mapa', label: 'Mapa' },
  { value: 'historico', label: 'Histórico' },
  { value: 'turno', label: 'Turno' },
] as const;
export type GuardTab = (typeof guardTabs)[number]['value'];

const urlOf = (href: string) => new URL(href, 'https://guardia.example.test');

export function guardTab(href: string): GuardTab {
  const tab = urlOf(href).searchParams.get('guard');
  return guardTabs.find(({ value }) => value === tab)?.value ?? 'alertas';
}

export function guardHref(href: string, tab: GuardTab): string {
  const params = urlOf(href).searchParams;
  if (tab === 'historico' && (!params.has('guard') || !params.has('status'))) params.set('status', 'resolved');
  params.set('guard', tab);
  return `/?${params}`;
}

export function guardHistoryChange(href: string): string {
  const url = urlOf(href);
  if (url.pathname !== '/' && url.pathname !== '/history') return url.pathname + url.search + url.hash;
  url.searchParams.set('guard', 'historico');
  if (!url.searchParams.has('status')) url.searchParams.set('status', '');
  return `/?${url.searchParams}`;
}

export function guardHistorySearch(href: string, authenticated: boolean): string {
  const params = urlOf(href).searchParams;
  if (!params.has('status')) params.set('status', 'resolved');
  if (!authenticated && params.get('view') === 'mine') params.delete('view');
  return `?${params}`;
}

export function guardPublicFilters(href: string): URLSearchParams {
  const params = urlOf(href).searchParams;
  const query = new URLSearchParams();
  for (const name of ['alertType', 'severity', 'deviceId', 'shipmentId', 'q']) {
    const value = params.get(name)?.trim();
    if (value) query.set(name, value);
  }
  const view = params.get('view');
  if (view === 'critical' || view === 'unattended' || view === 'simulations') query.set('view', view);
  for (const [source, target, format] of [
    ['fromDay', 'from', mxDayStartUtc],
    ['toDay', 'to', mxDayEndUtc],
  ] as const) {
    const day = params.get(source);
    if (day === null || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const parsed = new Date(`${day}T00:00:00Z`);
    if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day) {
      query.set(target, format(day));
    }
  }
  return query;
}

export function canAttend(role: SessionUser['role'] | null, status: IncidentStatus): boolean {
  return (role === 'admin' || role === 'monitorista') && status === 'open';
}
