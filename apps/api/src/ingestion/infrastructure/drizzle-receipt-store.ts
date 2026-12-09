import { sql } from 'drizzle-orm';
import { tiveEventsRaw } from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import {
  PrimaryUnavailableError,
  type PrimaryResult,
  type ReceiptStore,
} from '@/ingestion/domain/receipt-store.ts';
import type { ReceivedDelivery } from '@/ingestion/domain/received-delivery.ts';

/**
 * Primario Postgres/Drizzle sobre el esquema de #2 (R4, R8): inserta la fila
 * con el `receipt_id` generado por la API, `received_at` explícito y
 * `source = 'webhook'`. El payload viaja como parámetro `::jsonb` para no
 * reserializar los bytes originales. `ON CONFLICT (receipt_id) DO NOTHING`
 * hace idempotente la reinyección. Cualquier fallo (sin detalles) es
 * `PrimaryUnavailableError`.
 */
export class DrizzleReceiptStore implements ReceiptStore {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }
  async save(delivery: ReceivedDelivery): Promise<PrimaryResult> {
    try {
      const inserted = await this.db
        .insert(tiveEventsRaw)
        .values({
          receiptId: delivery.receiptId,
          receivedAt: delivery.receivedAt,
          source: 'webhook',
          payload: sql`${Buffer.from(delivery.rawBody).toString('utf8')}::jsonb`,
        })
        .onConflictDoNothing({ target: tiveEventsRaw.receiptId })
        .returning({ id: tiveEventsRaw.id });
      return inserted.length === 1 ? 'stored' : 'duplicate';
    } catch {
      throw new PrimaryUnavailableError('el primario no confirmó la escritura');
    }
  }
}
