import type { IncidentFilters } from '../../dashboard/domain/dashboard-types.ts';
import { formatMxDateTime } from '../../dashboard/domain/mexico-time.ts';
import { sanitizeSpreadsheetCell } from './spreadsheet-cell.ts';

/** Columnas exactas del `.xlsx` (R4). */
export const EXPORT_COLUMNS = [
  'ID de incidencia',
  'Estado',
  'Severidad',
  'Tipo de alerta',
  'Dispositivo',
  'Envío',
  'Apertura (Hora de México)',
  'Cierre del sensor (Hora de México)',
  'Atendida por',
  'Resolución (Hora de México)',
  'Resultado de cierre',
  'Notas de cierre',
  'Última observación',
] as const;

export const OUTCOME_LABELS: Record<string, string> = {
  resolved_with_contact: 'Resuelta con el responsable',
  false_alarm: 'Falsa alarma',
  escalated: 'Escalada',
  tracker_failure: 'Falla del rastreador',
};

export function statusLabelForExport(status: string, closedAt: Date | null): string {
  if (status === 'open') return closedAt === null ? 'Abierta' : 'Abierta · condición cerrada';
  if (status === 'in_progress') return 'En progreso';
  return 'Resuelta';
}

export function severityLabelForExport(severity: string | null): string {
  if (severity === 'critica') return 'Crítica';
  if (severity === 'relevante') return 'Relevante';
  if (severity === 'ordinaria') return 'Ordinaria';
  return '';
}

/** Fila cruda para el `.xlsx` (con sesión: incluye observaciones y notas). */
export interface ExportSourceRow {
  readonly id: string;
  readonly status: string;
  readonly severity: string | null;
  readonly alertType: string | null;
  readonly deviceId: string;
  readonly shipmentId: string | null;
  readonly openedAt: Date;
  readonly closedAt: Date | null;
  readonly attendedByEmail: string | null;
  readonly resolvedAt: Date | null;
  readonly outcome: string | null;
  readonly closingNotes: string | null;
  readonly lastObservation: string | null;
}

/** Lector de filas de exportación con los mismos filtros de R1 (SQL, sin Node en memoria). */
export interface IncidentExportReader {
  listExportRows(filters: IncidentFilters, limit: number): Promise<{ rows: ExportSourceRow[]; hasMore: boolean }>;
}

/** Escritor del `.xlsx` (lo implementa `infrastructure` con `exceljs`). */
export interface ExportWorkbookWriter {
  write(header: readonly string[], rows: readonly (readonly string[])[]): Promise<Uint8Array>;
}

const cell = (value: string): string => sanitizeSpreadsheetCell(value) as string;

/** Mapea una fila cruda a las 13 celdas sanitizadas con fechas MX (R4/R5). */
export function toExportCells(row: ExportSourceRow): string[] {
  return [
    cell(row.id),
    cell(statusLabelForExport(row.status, row.closedAt)),
    cell(severityLabelForExport(row.severity)),
    cell(row.alertType ?? ''),
    cell(row.deviceId),
    cell(row.shipmentId ?? ''),
    cell(formatMxDateTime(row.openedAt)),
    cell(row.closedAt === null ? '' : formatMxDateTime(row.closedAt)),
    cell(row.attendedByEmail ?? ''),
    cell(row.resolvedAt === null ? '' : formatMxDateTime(row.resolvedAt)),
    cell(row.outcome === null ? '' : (OUTCOME_LABELS[row.outcome] ?? row.outcome)),
    cell(row.closingNotes ?? ''),
    cell(row.lastObservation ?? ''),
  ];
}
