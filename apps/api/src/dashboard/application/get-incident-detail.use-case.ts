import type { DashboardReader } from '@/dashboard/domain/dashboard-ports.ts';
import type { IncidentDetail } from '@/dashboard/domain/dashboard-types.ts';
import { DashboardNotFoundError, InvalidDashboardInputError } from '@/dashboard/domain/dashboard-errors.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Detalle público de una incidencia (R4). */
export class GetIncidentDetail {
  private readonly reader: DashboardReader;

  constructor(reader: DashboardReader) {
    this.reader = reader;
  }

  async execute(id: string): Promise<IncidentDetail> {
    if (!UUID_RE.test(id)) throw new InvalidDashboardInputError('id inválido');
    const detail = await this.reader.getIncident(id);
    if (detail === null) throw new DashboardNotFoundError('incidencia no encontrada');
    return detail;
  }
}
