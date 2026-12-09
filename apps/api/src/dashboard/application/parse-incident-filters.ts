import type { IncidentFilter, IncidentFilters, IncidentView } from '@/dashboard/domain/dashboard-types.ts';
import { DashboardUnauthorizedError, InvalidDashboardInputError } from '@/dashboard/domain/dashboard-errors.ts';

export interface RawIncidentFilters {
  readonly status?: string;
  readonly alertType?: string;
  readonly severity?: string;
  readonly deviceId?: string;
  readonly shipmentId?: string;
  readonly from?: string;
  readonly to?: string;
  readonly q?: string;
  readonly view?: string;
  readonly actorUserId?: string | null;
}

const VALID_STATUS: readonly string[] = ['open', 'in_progress', 'resolved'];
const VALID_SEVERITY: readonly string[] = ['critica', 'relevante', 'ordinaria'];
const VALID_VIEW: readonly string[] = ['all', 'critical', 'unattended', 'mine', 'simulations'];

/** Valida y normaliza los filtros combinables de R1 (compartido por lista y KPIs). */
export function parseIncidentFilters(input: RawIncidentFilters): IncidentFilters {
  const text = (value: string | undefined, name: string): string | null => {
    if (value === undefined) return null;
    const trimmed = value.trim();
    if (trimmed === '') throw new InvalidDashboardInputError(`${name} inválido`);
    return trimmed;
  };
  const rawStatus = input.status === undefined ? 'all' : input.status;
  if (rawStatus !== 'all' && !VALID_STATUS.includes(rawStatus)) {
    throw new InvalidDashboardInputError('status inválido');
  }
  const severityRaw = text(input.severity, 'severity');
  if (severityRaw !== null && !VALID_SEVERITY.includes(severityRaw)) {
    throw new InvalidDashboardInputError('severity inválida');
  }
  const viewRaw = input.view === undefined ? 'all' : input.view;
  if (!VALID_VIEW.includes(viewRaw)) throw new InvalidDashboardInputError('view inválida');
  const view = viewRaw as IncidentView;
  const actorUserId = input.actorUserId ?? null;
  if (view === 'mine' && actorUserId === null) {
    throw new DashboardUnauthorizedError('la vista mías exige sesión');
  }
  const parseDate = (value: string | undefined, name: string): Date | null => {
    if (value === undefined) return null;
    const time = Date.parse(value);
    if (Number.isNaN(time)) throw new InvalidDashboardInputError(`${name} inválido`);
    return new Date(time);
  };
  const from = parseDate(input.from, 'from');
  const to = parseDate(input.to, 'to');
  if (from !== null && to !== null && from.getTime() > to.getTime()) {
    throw new InvalidDashboardInputError('rango de fechas inválido');
  }
  return {
    status: rawStatus as IncidentFilter,
    alertType: text(input.alertType, 'alertType'),
    severity: severityRaw as IncidentFilters['severity'],
    deviceId: text(input.deviceId, 'deviceId'),
    shipmentId: text(input.shipmentId, 'shipmentId'),
    from,
    to,
    q: text(input.q, 'q'),
    view,
    actorUserId,
  };
}
