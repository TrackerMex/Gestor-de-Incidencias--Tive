import { sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client.ts';
import type { RawEvent } from '@/processing/domain/worker-event.ts';
import type { RawEventQueue } from '@/processing/domain/event-queue.ts';

interface RawRow extends Record<string, unknown> {
  readonly id: string;
  readonly receipt_id: string;
  readonly received_at: Date;
  readonly source: string;
  readonly payload: unknown;
  readonly attempts: number;
}

const toRawEvent = (row: RawRow): RawEvent => ({
  id: Number(row.id),
  receiptId: row.receipt_id,
  receivedAt: row.received_at,
  source: row.source,
  payload: row.payload,
  attempts: Number(row.attempts),
});

/**
 * Cola `tive_events_raw` sobre Drizzle (R1, R8, R10): reclamación atómica con
 * `SELECT … FOR UPDATE SKIP LOCKED`, marcado por fila y recuperación de
 * ejecuciones interrumpidas. Sin logs con payload.
 */
export class DrizzleEventQueue implements RawEventQueue {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async claimBatch(limit: number): Promise<RawEvent[]> {
    return this.db.transaction(async (tx) => {
      const found = await tx.execute<RawRow>(sql`
        SELECT id, receipt_id, received_at, source, payload, attempts
        FROM tive_events_raw
        WHERE status = 'pending'
        ORDER BY id ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      `);
      if (found.rows.length === 0) return [];
      const ids = found.rows.map((row) => row.id);
      await tx.execute(sql`
        UPDATE tive_events_raw SET status = 'processing' WHERE id IN (${sql.join(ids, sql`, `)})
      `);
      return found.rows.map(toRawEvent);
    });
  }

  async markDone(id: number): Promise<void> {
    await this.db.execute(sql`UPDATE tive_events_raw SET status = 'done' WHERE id = ${id}`);
  }

  async markPending(id: number, attempts: number): Promise<void> {
    await this.db.execute(
      sql`UPDATE tive_events_raw SET status = 'pending', attempts = ${attempts} WHERE id = ${id}`,
    );
  }

  async markError(id: number, attempts: number, reason: string): Promise<void> {
    await this.db.execute(
      sql`UPDATE tive_events_raw SET status = 'error', attempts = ${attempts}, last_error = ${reason} WHERE id = ${id}`,
    );
  }

  async resetStuck(): Promise<number> {
    const result = await this.db.execute<{ affected: number }>(
      sql`UPDATE tive_events_raw SET status = 'pending' WHERE status = 'processing' RETURNING id`,
    );
    return result.rows.length;
  }
}
