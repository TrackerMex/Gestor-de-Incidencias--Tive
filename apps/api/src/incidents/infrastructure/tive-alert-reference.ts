import { eq } from 'drizzle-orm';
import type { DbClient } from '../../db/client.ts';
import { alerts } from '../../db/schema.ts';

type Query = Pick<Parameters<Parameters<DbClient['transaction']>[0]>[0], 'select'>;

/** Vínculo provisional de #2: identificar la alerta normalizada hasta confirmar #4. */
export function findTiveAlertReferences(db: Query, alertId: string) {
  return db.select({ shipmentId: alerts.shipmentId, raw: alerts.raw })
    .from(alerts).where(eq(alerts.alertId, alertId));
}
