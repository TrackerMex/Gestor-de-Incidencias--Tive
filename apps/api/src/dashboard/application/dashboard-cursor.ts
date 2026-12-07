import type { IncidentFilter } from '../domain/dashboard-types.ts';

export interface DashboardCursor {
  readonly openedAt: string;
  readonly id: string;
  readonly status: IncidentFilter;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Cursor opaco sobre (openedAt DESC, id DESC) con el filtro efectivo dentro (R3). */
export function encodeCursor(cursor: DashboardCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

/**
 * Decodifica y valida el cursor contra el filtro vigente.
 * Un cursor de otro filtro se considera inválido (R6) y devuelve null.
 */
export function decodeCursor(raw: string, status: IncidentFilter): DashboardCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof parsed['openedAt'] !== 'string' || Number.isNaN(Date.parse(parsed['openedAt']))) return null;
    if (typeof parsed['id'] !== 'string' || !UUID_RE.test(parsed['id'])) return null;
    if (parsed['status'] !== status) return null;
    return { openedAt: parsed['openedAt'], id: parsed['id'], status: parsed['status'] as IncidentFilter };
  } catch {
    return null;
  }
}
