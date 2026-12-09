import type { AuthActor } from '@/auth/domain/auth-types.ts';
import type { AuditLogger } from '@/auth/domain/auth-ports.ts';
import type { IncidentFilters } from '@/dashboard/domain/dashboard-types.ts';
import {
  EXPORT_COLUMNS,
  toExportCells,
  type ExportWorkbookWriter,
  type IncidentExportReader,
} from '@/incidents/domain/incident-export.ts';

export interface ExportIncidentsInput {
  readonly filters: IncidentFilters;
  readonly actor: AuthActor;
  readonly maxRows: number;
}

export interface ExportIncidentsResult {
  readonly buffer: Uint8Array;
  readonly rowCount: number;
  readonly truncated: boolean;
}

const filtersForAudit = (filters: IncidentFilters): Record<string, unknown> => ({
  status: filters.status,
  alertType: filters.alertType,
  severity: filters.severity,
  deviceId: filters.deviceId,
  shipmentId: filters.shipmentId,
  from: filters.from === null ? null : filters.from.toISOString(),
  to: filters.to === null ? null : filters.to.toISOString(),
  q: filters.q,
  view: filters.view,
});

/** Exporta lo filtrado a `.xlsx` y lo audita (R4/R5/R6). Sin secretos ni contenido sensible en el audit. */
export class ExportIncidents {
  private readonly reader: IncidentExportReader;
  private readonly workbook: ExportWorkbookWriter;
  private readonly audit: AuditLogger;

  constructor(deps: { reader: IncidentExportReader; workbook: ExportWorkbookWriter; audit: AuditLogger }) {
    this.reader = deps.reader;
    this.workbook = deps.workbook;
    this.audit = deps.audit;
  }

  async execute(input: ExportIncidentsInput): Promise<ExportIncidentsResult> {
    const { rows, hasMore } = await this.reader.listExportRows(input.filters, input.maxRows + 1);
    const page = rows.slice(0, input.maxRows);
    const truncated = hasMore || rows.length > input.maxRows;
    const cells = page.map((row) => toExportCells(row));
    const buffer = await this.workbook.write(EXPORT_COLUMNS, cells);
    await this.audit.log({
      actorUserId: input.actor.userId,
      action: 'incidents:export',
      targetId: null,
      detail: { filters: filtersForAudit(input.filters), rowCount: page.length, truncated },
    });
    return { buffer, rowCount: page.length, truncated };
  }
}
