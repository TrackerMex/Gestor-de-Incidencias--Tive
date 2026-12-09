import { auditActions, auditUuid, incidentAuditActions } from '@/auth/domain/audit-log.ts';
import type { AuditLogItem, AuditLogReader, AuditLogRow, AuditPosition } from '@/auth/domain/audit-log.ts';

export class InvalidAuditQuery extends Error {}

const timestampPattern = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/;
const idPattern = /^[1-9]\d{0,18}$/;
const maxId = 9_223_372_036_854_775_807n;

function decodeCursor(cursor: string, q: string): AuditPosition {
  if (cursor.length > 2048 || !/^[\w-]+$/.test(cursor)) throw new InvalidAuditQuery();
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw new InvalidAuditQuery();
  }
  if (!Array.isArray(decoded) || decoded.length !== 4) throw new InvalidAuditQuery();
  const [version, filter, at, id]: unknown[] = decoded;
  if (
    version !== 1 ||
    filter !== q ||
    typeof at !== 'string' ||
    !timestampPattern.test(at) ||
    typeof id !== 'string' ||
    !idPattern.test(id) ||
    BigInt(id) > maxId
  ) {
    throw new InvalidAuditQuery();
  }
  const date = new Date(at);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== at.slice(0, 23) + 'Z' || at.startsWith('0000-'))
    throw new InvalidAuditQuery();
  return { at, id };
}

const object = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};

const severities = ['critica', 'relevante', 'ordinaria'];
const outcomes = ['resolved_with_contact', 'false_alarm', 'escalated', 'tracker_failure'];

function project(row: AuditLogRow): AuditLogItem {
  const known = Object.hasOwn(auditActions, row.action);
  const incidentId =
    incidentAuditActions.some((action) => action === row.action) &&
    row.targetId !== null &&
    auditUuid.test(row.targetId)
      ? row.targetId
      : null;
  const fields = object(row.detail);
  const detail: Record<string, string | number | boolean> = {};
  const integer = (key: string, value: unknown): void => {
    if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) detail[key] = value;
  };
  if (row.action === 'users:create' || row.action === 'users:change-role') {
    if (row.targetId !== null && auditUuid.test(row.targetId)) detail['userId'] = row.targetId;
    if (fields['role'] === 'admin' || fields['role'] === 'monitorista') detail['role'] = fields['role'];
  }
  if (row.action === 'reconciliation:manual_run') {
    if (typeof fields['runId'] === 'string' && auditUuid.test(fields['runId'])) detail['runId'] = fields['runId'];
    detail['reason'] = 'manual';
  }
  if (
    row.action === 'incidents:resolve' &&
    typeof fields['outcome'] === 'string' &&
    outcomes.includes(fields['outcome'])
  ) {
    detail['outcome'] = fields['outcome'];
  }
  if (row.action === 'alert_catalog:create' || row.action === 'alert_catalog:update') {
    const severity = object(fields['severity']);
    for (const key of ['previous', 'current']) {
      const value = severity[key];
      if (typeof value === 'string' && severities.includes(value)) detail[`severity_${key}`] = value;
      integer(`targetMinutes_${key}`, object(fields['responseTargetMinutes'])[key]);
      integer(`stepCount_${key}`, object(fields['protocolSteps'])[`${key}Count`]);
    }
  }
  if (row.action === 'incidents:export') {
    integer('rowCount', fields['rowCount']);
    if (typeof fields['truncated'] === 'boolean') detail['truncated'] = fields['truncated'];
  }
  return {
    id: row.id,
    occurredAt: new Date(row.at).toISOString(),
    actor: { id: row.actorId, email: row.email },
    action: { code: known ? row.action : 'unknown', label: known ? auditActions[row.action]! : 'Acción no reconocida' },
    incidentId,
    detail: Object.keys(detail).length === 0 ? null : detail,
  };
}

export async function listAuditLog(reader: AuditLogReader, input: { q?: string; limit?: string; cursor?: string }) {
  const q = (input.q ?? '').trim().toLowerCase();
  const limit = input.limit === undefined ? 25 : Number(input.limit);
  if (
    q.length > 160 ||
    q.includes('\u0000') ||
    (input.limit !== undefined && !/^\d{1,3}$/.test(input.limit)) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  )
    throw new InvalidAuditQuery();
  const before = input.cursor === undefined ? null : decodeCursor(input.cursor, q);
  const rows = await reader.list({ q, limit: limit + 1, before });
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map(project),
    nextCursor:
      rows.length > limit && last !== undefined
        ? Buffer.from(JSON.stringify([1, q, last.at, last.id])).toString('base64url')
        : null,
  };
}
