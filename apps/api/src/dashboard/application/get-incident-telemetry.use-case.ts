import type { DashboardReader } from '@/dashboard/domain/dashboard-ports.ts';
import type { Telemetry } from '@/dashboard/domain/dashboard-types.ts';
import { DashboardNotFoundError, InvalidDashboardInputError } from '@/dashboard/domain/dashboard-errors.ts';
import { resolveTelemetryWindow } from './telemetry-window.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Telemetría acotada de una incidencia (R5). */
export class GetIncidentTelemetry {
  private readonly reader: DashboardReader;

  constructor(reader: DashboardReader) {
    this.reader = reader;
  }

  async execute(id: string, query: { from?: string; to?: string }, now: Date): Promise<Telemetry> {
    if (!UUID_RE.test(id)) throw new InvalidDashboardInputError('id inválido');
    // El rango mal formado es 400 aunque la incidencia no exista (R6).
    if ((query.from === undefined) !== (query.to === undefined)) {
      throw new InvalidDashboardInputError('rango inválido');
    }
    if (query.from !== undefined && query.to !== undefined) {
      const window = resolveTelemetryWindow(query, { closedAt: null, now });
      if (window === null) throw new InvalidDashboardInputError('rango inválido');
      const scope = await this.reader.resolveTelemetryScope(id);
      if (scope === null) throw new DashboardNotFoundError('incidencia no encontrada');
      const body = await this.reader.readTelemetry({ scope, from: window.from, to: window.to });
      return {
        from: window.from.toISOString(),
        to: window.to.toISOString(),
        points: body.points,
        truncated: body.truncated,
        location: body.location,
      };
    }
    const scope = await this.reader.resolveTelemetryScope(id);
    if (scope === null) throw new DashboardNotFoundError('incidencia no encontrada');
    const window = resolveTelemetryWindow(query, { closedAt: scope.closedAt, now });
    if (window === null) throw new InvalidDashboardInputError('rango inválido');
    const body = await this.reader.readTelemetry({ scope, from: window.from, to: window.to });
    return {
      from: window.from.toISOString(),
      to: window.to.toISOString(),
      points: body.points,
      truncated: body.truncated,
      location: body.location,
    };
  }
}
