import { and, desc, eq, inArray, or, sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client.ts';
import { auditLog, users } from '@/db/schema.ts';
import { auditActions, auditUuid, incidentAuditActions } from '@/auth/domain/audit-log.ts';
import type { AuditLogReader, AuditPosition } from '@/auth/domain/audit-log.ts';

export class DrizzleAuditLogReader implements AuditLogReader {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async list({ q, before, limit }: { q: string; before: AuditPosition | null; limit: number }) {
    const actions = Object.entries(auditActions)
      .filter(([code, label]) => code.includes(q) || label.toLowerCase().includes(q))
      .map(([code]) => code);
    const search =
      q === ''
        ? undefined
        : or(
            sql`strpos(lower(${users.email}), ${q}) > 0`,
            inArray(auditLog.action, actions),
            and(
              inArray(auditLog.action, incidentAuditActions),
              sql`${auditLog.targetId} ~* ${auditUuid.source}`,
              sql`strpos(lower(${auditLog.targetId}), ${q}) > 0`,
            ),
          );
    const position =
      before === null
        ? undefined
        : sql`
      (${auditLog.occurredAt}, ${auditLog.id}) < (${before.at}::timestamptz, ${before.id}::bigint)`;
    return this.db
      .select({
        id: sql<string>`${auditLog.id}::text`,
        at: sql<string>`to_char(${auditLog.occurredAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
        actorId: users.id,
        email: users.email,
        action: auditLog.action,
        targetId: auditLog.targetId,
        detail: auditLog.detail,
      })
      .from(auditLog)
      .innerJoin(users, eq(auditLog.actorUserId, users.id))
      .where(and(search, position))
      .orderBy(desc(auditLog.occurredAt), desc(auditLog.id))
      .limit(limit);
  }
}
