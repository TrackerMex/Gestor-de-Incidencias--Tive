import type { IncidentFilter, IncidentFilters } from './dashboard-types.ts';

export interface DashboardCursor {
  readonly openedAt: string;
  readonly id: string;
  readonly status: IncidentFilter;
  /** Huella del conjunto de filtros: un cursor de otro filtro es inválido. */
  readonly fh: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX8_RE = /^[0-9a-f]{8}$/;

/** FNV-1a de 32 bits en hexadecimal (huella no criptográfica del filtro). */
export function filterFingerprint(filters: IncidentFilters): string {
  const canonical = JSON.stringify({
    status: filters.status,
    alertType: filters.alertType,
    severity: filters.severity,
    deviceId: filters.deviceId,
    shipmentId: filters.shipmentId,
    from: filters.from?.toISOString() ?? null,
    to: filters.to?.toISOString() ?? null,
    q: filters.q,
    view: filters.view,
    actorUserId: filters.actorUserId,
  });
  let hash = 0x811c9dc5;
  for (let index = 0; index < canonical.length; index += 1) {
    hash ^= canonical.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Cursor opaco sobre (opened_at DESC, id DESC) ligado al conjunto de filtros (R1, R7). */
export function encodeCursor(cursor: DashboardCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

/**
 * Decodifica y valida el cursor contra el filtro vigente.
 * Un cursor de otro filtro o conjunto se considera inválido y da null.
 */
export function decodeCursor(raw: string, status: IncidentFilter, fh: string): DashboardCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof parsed['openedAt'] !== 'string' || Number.isNaN(Date.parse(parsed['openedAt']))) return null;
    if (typeof parsed['id'] !== 'string' || !UUID_RE.test(parsed['id'])) return null;
    if (parsed['status'] !== status) return null;
    if (typeof parsed['fh'] !== 'string' || !HEX8_RE.test(parsed['fh']) || parsed['fh'] !== fh) return null;
    return {
      openedAt: parsed['openedAt'],
      id: parsed['id'],
      status: parsed['status'] as IncidentFilter,
      fh: parsed['fh'],
    };
  } catch {
    return null;
  }
}
