import { and, eq } from 'drizzle-orm';
import { incidents, incidentEvents } from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import type { IncidentRecord, IncidentRecords, IncidentEventKind } from '@/incidents/domain/incident-records.ts';

/** Persistencia de incidencias sobre el esquema de #2 (R6, R7). */
export class DrizzleIncidentRecords implements IncidentRecords {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async findByAlertId(alertId: string): Promise<IncidentRecord | null> {
    const rows = await this.db
      .select({
        id: incidents.id,
        status: incidents.status,
        openedAt: incidents.openedAt,
        closedAt: incidents.closedAt,
      })
      .from(incidents)
      .where(eq(incidents.alertId, alertId))
      .limit(1);
    const row = rows[0];
    if (row === undefined) return null;
    return { id: row.id, status: row.status, openedAt: row.openedAt, closedAt: row.closedAt };
  }

  async create(input: {
    alertId: string;
    deviceId: string;
    shipmentId: string | null;
    openedAt: Date;
  }): Promise<string> {
    const inserted = await this.db
      .insert(incidents)
      .values({
        alertId: input.alertId,
        deviceId: input.deviceId,
        shipmentId: input.shipmentId,
        openedAt: input.openedAt,
      })
      .returning({ id: incidents.id });
    const row = inserted[0];
    if (row === undefined) throw new Error('no se pudo crear la incidencia');
    return row.id;
  }

  async hasEvent(incidentId: string, kind: IncidentEventKind): Promise<boolean> {
    const rows = await this.db
      .select({ id: incidentEvents.id })
      .from(incidentEvents)
      .where(and(eq(incidentEvents.incidentId, incidentId), eq(incidentEvents.kind, kind)))
      .limit(1);
    return rows.length > 0;
  }

  async addEvent(input: {
    incidentId: string;
    kind: IncidentEventKind;
    occurredAt: Date;
    detail: unknown;
  }): Promise<void> {
    await this.db.insert(incidentEvents).values({
      incidentId: input.incidentId,
      kind: input.kind,
      occurredAt: input.occurredAt,
      detail: input.detail,
    });
  }

  async correctOpenedAt(incidentId: string, openedAt: Date): Promise<void> {
    await this.db.update(incidents).set({ openedAt }).where(eq(incidents.id, incidentId));
  }

  async setClosedAt(incidentId: string, closedAt: Date): Promise<void> {
    await this.db.update(incidents).set({ closedAt }).where(eq(incidents.id, incidentId));
  }
}
