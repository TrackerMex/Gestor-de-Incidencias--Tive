import { alerts } from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import type { NormalizedAlert } from '@/processing/domain/normalize.ts';
import type { AlertStore } from '@/processing/domain/alert-store.ts';

/** Upsert de alertas por (`alert_id`, `is_closed`) (R4). */
export class DrizzleAlertStore implements AlertStore {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async upsert(alert: NormalizedAlert): Promise<'inserted' | 'duplicate'> {
    const inserted = await this.db
      .insert(alerts)
      .values({
        alertId: alert.alertId,
        isClosed: alert.isClosed,
        deviceId: alert.deviceId,
        shipmentId: alert.shipmentId,
        occurredAt: alert.occurredAt,
        alertType: alert.alertType,
        source: alert.source,
        raw: alert.raw,
      })
      .onConflictDoNothing({ target: [alerts.alertId, alerts.isClosed] })
      .returning({ id: alerts.id });
    return inserted.length === 1 ? 'inserted' : 'duplicate';
  }
}
