import { eq, max } from 'drizzle-orm';
import type { DbClient } from '@/db/client.ts';
import { tiveEventsRaw } from '@/db/schema.ts';
import type { WebhookReceptionReader } from '@/gap-detection/domain/gap-ports.ts';

/**
 * Marca de recepción del webhook (R2): mayor `received_at` original de las
 * filas con `source = 'webhook'`, con independencia del `status` del worker,
 * del reloj de Tive y de las fechas de medición. Las reinyecciones de #3
 * conservan su hora original y entran en esta métrica.
 */
export class DrizzleWebhookReceptionStore implements WebhookReceptionReader {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async getLastWebhookAt(): Promise<Date | null> {
    const rows = await this.db
      .select({ at: max(tiveEventsRaw.receivedAt) })
      .from(tiveEventsRaw)
      .where(eq(tiveEventsRaw.source, 'webhook'));
    return rows[0]?.at ?? null;
  }
}
