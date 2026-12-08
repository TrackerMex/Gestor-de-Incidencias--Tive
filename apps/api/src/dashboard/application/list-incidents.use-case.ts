import type { DashboardReader, IncidentPage } from '../domain/dashboard-ports.ts';
import type { IncidentFilter, IncidentFilters, IncidentView } from '../domain/dashboard-types.ts';
import { DashboardUnauthorizedError, InvalidDashboardInputError } from '../domain/dashboard-errors.ts';
import { decodeCursor, filterFingerprint } from '../domain/dashboard-cursor.ts';

const VALID_STATUS: readonly string[] = ['open', 'in_progress', 'resolved'];
const VALID_SEVERITY: readonly string[] = ['critica', 'relevante', 'ordinaria'];
const VALID_VIEW: readonly string[] = ['all', 'critical', 'unattended', 'mine', 'simulations'];

export interface ListIncidentsInput {
  readonly status?: string;
  readonly alertType?: string;
  readonly severity?: string;
  readonly deviceId?: string;
  readonly shipmentId?: string;
  readonly from?: string;
  readonly to?: string;
  readonly q?: string;
  readonly view?: string;
  readonly limit?: string;
  readonly cursor?: string;
  readonly actorUserId?: string | null;
}

/** Lista paginada con filtros combinables, búsqueda y vistas (R1). */
export class ListIncidents {
  private readonly reader: DashboardReader;

  constructor(reader: DashboardReader) {
    this.reader = reader;
  }

  async execute(input: ListIncidentsInput): Promise<IncidentPage> {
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
    const status = rawStatus as IncidentFilter;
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
    let limit = 25;
    if (input.limit !== undefined) {
      if (!/^\d+$/.test(input.limit)) throw new InvalidDashboardInputError('limit inválido');
      limit = Number(input.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new InvalidDashboardInputError('limit inválido');
      }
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
    const filters: IncidentFilters = {
      status,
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
    const fh = filterFingerprint(filters);
    let cursor: { openedAt: string; id: string } | null = null;
    if (input.cursor !== undefined) {
      const decoded = decodeCursor(input.cursor, status, fh);
      if (decoded === null) throw new InvalidDashboardInputError('cursor inválido');
      cursor = { openedAt: decoded.openedAt, id: decoded.id };
    }
    return this.reader.listIncidents({ limit, cursor, filters });
  }
}
