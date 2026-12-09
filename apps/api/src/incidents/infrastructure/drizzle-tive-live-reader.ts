import { eq } from 'drizzle-orm';
import type { DbClient } from '@/db/client.ts';
import { incidents } from '@/db/schema.ts';
import type { TiveLiveLink, TiveLiveReader } from '@/incidents/domain/tive-live.ts';
import { findTiveAlertReferences } from './tive-alert-reference.ts';

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

export class DrizzleTiveLiveReader implements TiveLiveReader {
  private readonly db: DbClient;
  private readonly accountId: number | undefined;

  constructor(db: DbClient, accountId?: number) {
    this.db = db;
    this.accountId = accountId;
  }

  async find(incidentId: string): Promise<TiveLiveLink | null> {
    const [item] = await this.db
      .select({ shipmentId: incidents.shipmentId, alertId: incidents.alertId })
      .from(incidents)
      .where(eq(incidents.id, incidentId))
      .limit(1);
    if (item === undefined) return null;
    const { shipmentId, alertId } = item;
    if (shipmentId === null || shipmentId.trim() === '' || shipmentId === '.' || shipmentId === '..') {
      return { shipmentId: null, alertId: null };
    }
    if (alertId === null || alertId.trim() === '')
      return { shipmentId, alertId: null, alertIssue: 'tive_alert_link_missing' };
    const references = await findTiveAlertReferences(this.db, alertId);
    for (const reference of references) {
      const raw = record(reference.raw);
      const account = record(raw['Alert'])['AccountId'] ?? raw['AccountId'] ?? raw['accountId'];
      if (
        (reference.shipmentId !== null && reference.shipmentId !== shipmentId) ||
        (this.accountId !== undefined &&
          (typeof account === 'string' || typeof account === 'number') &&
          String(account) !== String(this.accountId))
      ) {
        return { shipmentId: null, alertId: null };
      }
    }
    if (references.length === 0) return { shipmentId, alertId: null, alertIssue: 'tive_alert_link_unconfirmed' };
    return { shipmentId, alertId };
  }
}
