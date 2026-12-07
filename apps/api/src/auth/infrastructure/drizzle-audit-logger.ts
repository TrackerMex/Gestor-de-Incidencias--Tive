import { auditLog } from '../../db/schema.ts';
import type { DbClient } from '../../db/client.ts';
import type { AuditEntry, AuditLogger } from '../domain/auth-ports.ts';

/** Auditoría persistente en `audit_log` (H3): nunca incluye secretos (el tipo no los admite). */
export class DrizzleAuditLogger implements AuditLogger {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.db.insert(auditLog).values({
        actorUserId: entry.actorUserId,
        action: entry.action,
        targetId: entry.targetId ?? null,
        detail: entry.detail === undefined ? null : (entry.detail as Record<string, unknown>),
      });
    } catch {
      // Nunca filtrar IDs ni el detalle: el mensaje de drizzle incluye los parámetros.
      throw new Error('no se pudo registrar la auditoría');
    }
  }
}
