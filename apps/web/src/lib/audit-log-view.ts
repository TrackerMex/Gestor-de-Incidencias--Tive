export interface AuditLogItem {
  id: string;
  occurredAt: string;
  actor: { id: string; email: string };
  action: { code: string; label: string };
  incidentId: string | null;
  detail: Record<string, string | number | boolean> | null;
}

export interface AuditLogPage {
  items: AuditLogItem[];
  nextCursor: string | null;
}

export function auditPagePath(query: string, cursor: string | null): string {
  const params = new URLSearchParams();
  if (query.trim() !== '') params.set('q', query.trim());
  if (cursor !== null) params.set('cursor', cursor);
  const search = params.toString();
  return '/api/admin/audit-log' + (search === '' ? '' : '?' + search);
}

const labels = {
  userId: 'Usuario',
  role: 'Rol',
  runId: 'Ronda',
  reason: 'Motivo',
  outcome: 'Resultado',
  severity_previous: 'Severidad anterior',
  severity_current: 'Severidad nueva',
  targetMinutes_previous: 'Meta anterior (min)',
  targetMinutes_current: 'Meta nueva (min)',
  stepCount_previous: 'Pasos anteriores',
  stepCount_current: 'Pasos nuevos',
  rowCount: 'Filas',
  truncated: 'Exportación truncada',
};

const values: Readonly<Record<string, string>> = {
  false_alarm: 'Falsa alarma',
  resolved_with_contact: 'Resuelta con el responsable',
  escalated: 'Escalada',
  tracker_failure: 'Falla del rastreador',
  manual: 'Manual',
  critica: 'Crítica',
  relevante: 'Relevante',
  ordinaria: 'Ordinaria',
};

export function formatAuditDetail(incidentId: string | null, detail: AuditLogItem['detail']): string[] {
  const lines = incidentId === null ? [] : [`Incidencia: ${incidentId}`];
  for (const [key, label] of Object.entries(labels)) {
    const value = detail?.[key];
    if (value === undefined) continue;
    const text =
      typeof value === 'boolean'
        ? value
          ? 'Sí'
          : 'No'
        : typeof value === 'string' && Object.hasOwn(values, value)
          ? values[value]
          : String(value);
    lines.push(`${label}: ${text}`);
  }
  return lines;
}
