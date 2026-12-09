import type { DashboardReader, IncidentPage } from '@/dashboard/domain/dashboard-ports.ts';
import { InvalidDashboardInputError } from '@/dashboard/domain/dashboard-errors.ts';
import { decodeCursor, filterFingerprint } from '@/dashboard/domain/dashboard-cursor.ts';
import { parseIncidentFilters, type RawIncidentFilters } from './parse-incident-filters.ts';

export interface ListIncidentsInput extends RawIncidentFilters {
  readonly limit?: string;
  readonly cursor?: string;
}

/** Lista paginada con filtros combinables, búsqueda y vistas (R1). */
export class ListIncidents {
  private readonly reader: DashboardReader;

  constructor(reader: DashboardReader) {
    this.reader = reader;
  }

  async execute(input: ListIncidentsInput): Promise<IncidentPage> {
    const filters = parseIncidentFilters(input);
    let limit = 25;
    if (input.limit !== undefined) {
      if (!/^\d+$/.test(input.limit)) throw new InvalidDashboardInputError('limit inválido');
      limit = Number(input.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new InvalidDashboardInputError('limit inválido');
      }
    }
    let cursor: { openedAt: string; id: string } | null = null;
    if (input.cursor !== undefined) {
      const fh = filterFingerprint(filters);
      const decoded = decodeCursor(input.cursor, filters.status, fh);
      if (decoded === null) throw new InvalidDashboardInputError('cursor inválido');
      cursor = { openedAt: decoded.openedAt, id: decoded.id };
    }
    return this.reader.listIncidents({ limit, cursor, filters });
  }
}
