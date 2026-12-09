export const auditActions: Readonly<Record<string, string>> = Object.freeze({
  'users:create': 'Creó un usuario',
  'users:change-role': 'Cambió un rol',
  'reconciliation:manual_run': 'Inició una conciliación manual',
  'incidents:attend': 'Atendió una incidencia',
  'incidents:resolve': 'Resolvió una incidencia',
  'incidents:observe': 'Añadió una observación',
  'incidents:requeue': 'Reprogramó la sincronización',
  'alert_catalog:create': 'Creó una entrada del catálogo',
  'alert_catalog:update': 'Actualizó una entrada del catálogo',
  'incidents:export': 'Exportó incidencias',
});

export const incidentAuditActions = [
  'incidents:attend',
  'incidents:resolve',
  'incidents:observe',
  'incidents:requeue',
] as const;

export const auditUuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export interface AuditPosition {
  readonly at: string;
  readonly id: string;
}

export interface AuditLogRow extends AuditPosition {
  readonly actorId: string;
  readonly email: string;
  readonly action: string;
  readonly targetId: string | null;
  readonly detail: unknown;
}

export interface AuditLogReader {
  list(input: { q: string; before: AuditPosition | null; limit: number }): Promise<AuditLogRow[]>;
}

export interface AuditLogItem {
  readonly id: string;
  readonly occurredAt: string;
  readonly actor: { id: string; email: string };
  readonly action: { code: string; label: string };
  readonly incidentId: string | null;
  readonly detail: Record<string, string | number | boolean> | null;
}
