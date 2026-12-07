import type { DashboardReader, IncidentPage } from '../domain/dashboard-ports.ts';
import type { IncidentFilter } from '../domain/dashboard-types.ts';
import { InvalidDashboardInputError } from '../domain/dashboard-errors.ts';
import { decodeCursor } from './dashboard-cursor.ts';

const VALID_STATUS: readonly string[] = ['open', 'in_progress', 'resolved'];

/** Lista paginada de incidencias (R3): valida el borde y delega la lectura local. */
export class ListIncidents {
  private readonly reader: DashboardReader;

  constructor(reader: DashboardReader) {
    this.reader = reader;
  }

  async execute(input: { status?: string; limit?: string; cursor?: string }): Promise<IncidentPage> {
    const status: IncidentFilter = input.status === undefined ? 'all' : (input.status as IncidentFilter);
    if (status !== 'all' && !VALID_STATUS.includes(status)) {
      throw new InvalidDashboardInputError('status inválido');
    }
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
      const decoded = decodeCursor(input.cursor, status);
      if (decoded === null) throw new InvalidDashboardInputError('cursor inválido');
      cursor = { openedAt: decoded.openedAt, id: decoded.id };
    }
    return this.reader.listIncidents({ status, limit, cursor });
  }
}
