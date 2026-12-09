import type { DashboardKpis, DashboardReader } from '@/dashboard/domain/dashboard-ports.ts';
import { parseIncidentFilters, type RawIncidentFilters } from './parse-incident-filters.ts';
import { mexicoMidnightUtc } from '@/dashboard/domain/mexico-time.ts';

export interface GetDashboardKpisInput extends RawIncidentFilters {
  readonly now?: Date;
}

/** KPIs coherentes con los filtros activos (R2): turno desde las 00:00 MX. */
export class GetDashboardKpis {
  private readonly reader: DashboardReader;

  constructor(reader: DashboardReader) {
    this.reader = reader;
  }

  async execute(input: GetDashboardKpisInput): Promise<DashboardKpis> {
    const filters = parseIncidentFilters(input);
    const now = input.now ?? new Date();
    return this.reader.getKpis({ filters, now, shiftStart: mexicoMidnightUtc(now) });
  }
}
