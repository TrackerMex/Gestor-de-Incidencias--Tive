import { and, eq, gt, isNotNull, lte, max } from 'drizzle-orm';
import type { DbClient } from '@/db/client.ts';
import { readings } from '@/db/schema.ts';
import type { ReadingProbe } from '@/gap-detection/domain/gap-ports.ts';

/**
 * Última medición válida por par (R5): mayor `entry_time` normalizado con
 * `device_id` y `shipment_id` coincidentes y posterior a `since` hasta `now`.
 * Las lecturas sin envío quedan fuera para no atribuir asociaciones erróneas.
 */
export class DrizzleReadingProbe implements ReadingProbe {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async getLatestEntryTime(deviceId: string, shipmentId: string, since: Date, now: Date): Promise<Date | null> {
    const rows = await this.db
      .select({ at: max(readings.entryTime) })
      .from(readings)
      .where(
        and(
          eq(readings.deviceId, deviceId),
          eq(readings.shipmentId, shipmentId),
          isNotNull(readings.shipmentId),
          gt(readings.entryTime, since),
          lte(readings.entryTime, now),
        ),
      );
    return rows[0]?.at ?? null;
  }
}
