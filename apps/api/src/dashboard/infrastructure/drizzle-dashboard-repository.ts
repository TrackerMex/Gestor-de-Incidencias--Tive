import { desc, eq, inArray, sql } from 'drizzle-orm';
import { alerts, incidents } from '../../db/schema.ts';
import { readings } from '../../db/schema.ts';
import type { DbClient } from '../../db/client.ts';
import type { DashboardReader, IncidentPage } from '../domain/dashboard-ports.ts';
import type { AlertPhase, IncidentDetail, Telemetry } from '../domain/dashboard-types.ts';
import { encodeCursor } from '../application/dashboard-cursor.ts';

const toIso = (value: Date): string => value.toISOString();

const finiteOrNull = (value: string | null): number | null => {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const pickAlertType = (phases: Array<{ isClosed: boolean; alertType: string | null }>): string | null => {
  const open = phases.find((p) => !p.isClosed && p.alertType !== null);
  if (open !== undefined) return open.alertType;
  const closed = phases.find((p) => p.alertType !== null);
  return closed?.alertType ?? null;
};

/** Lectura local de la proyección del webhook sobre Postgres (R2–R5). */
export class DrizzleDashboardRepository implements DashboardReader {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async listIncidents(input: {
    status: 'open' | 'in_progress' | 'resolved' | 'all';
    limit: number;
    cursor: { openedAt: string; id: string } | null;
  }): Promise<IncidentPage> {
    const conditions = [];
    if (input.status !== 'all') conditions.push(eq(incidents.status, input.status));
    if (input.cursor !== null) {
      conditions.push(
        sql`(${incidents.openedAt}, ${incidents.id}) < (${input.cursor.openedAt}::timestamptz, ${input.cursor.id}::uuid)`,
      );
    }
    const rows = await this.db
      .select({
        id: incidents.id,
        status: incidents.status,
        openedAt: incidents.openedAt,
        closedAt: incidents.closedAt,
        deviceId: incidents.deviceId,
        shipmentId: incidents.shipmentId,
        alertId: incidents.alertId,
        openedUs: sql<string>`to_char(${incidents.openedAt}, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
      })
      .from(incidents)
      .where(conditions.length > 0 ? sql`${sql.join(conditions, sql` AND `)}` : undefined)
      .orderBy(desc(incidents.openedAt), desc(incidents.id))
      .limit(input.limit + 1);
    const page = rows.slice(0, input.limit);
    const alertIds = [...new Set(page.map((r) => r.alertId).filter((id): id is string => id !== null))];
    const alertRows =
      alertIds.length === 0
        ? []
        : await this.db
            .select({ alertId: alerts.alertId, isClosed: alerts.isClosed, alertType: alerts.alertType })
            .from(alerts)
            .where(inArray(alerts.alertId, alertIds));
    const byAlert = new Map<string, Array<{ isClosed: boolean; alertType: string | null }>>();
    for (const row of alertRows) {
      const list = byAlert.get(row.alertId) ?? [];
      list.push({ isClosed: row.isClosed, alertType: row.alertType });
      byAlert.set(row.alertId, list);
    }
    const items = page.map((row) => ({
      id: row.id,
      status: row.status as IncidentDetail['status'],
      openedAt: toIso(row.openedAt),
      closedAt: row.closedAt === null ? null : toIso(row.closedAt),
      alertType: row.alertId === null ? null : pickAlertType(byAlert.get(row.alertId) ?? []),
      deviceId: row.deviceId,
      shipmentId: row.shipmentId,
      alertId: row.alertId,
    }));
    if (rows.length <= input.limit) return { items, nextCursor: null };
    const last = page[page.length - 1];
    if (last === undefined) return { items, nextCursor: null };
    return {
      items,
      nextCursor: encodeCursor({ openedAt: last.openedUs, id: last.id, status: input.status }),
    };
  }

  async getIncident(id: string): Promise<IncidentDetail | null> {
    const rows = await this.db.select().from(incidents).where(eq(incidents.id, id)).limit(1);
    const row = rows[0];
    if (row === undefined) return null;
    let phases: AlertPhase[] = [];
    if (row.alertId !== null) {
      const alertRows = await this.db
        .select({ alertType: alerts.alertType, isClosed: alerts.isClosed, occurredAt: alerts.occurredAt })
        .from(alerts)
        .where(eq(alerts.alertId, row.alertId))
        .orderBy(alerts.isClosed, alerts.occurredAt);
      phases = alertRows.map((a) => ({
        alertType: a.alertType,
        isClosed: a.isClosed,
        occurredAt: a.occurredAt === null ? null : toIso(a.occurredAt),
      }));
    }
    return {
      id: row.id,
      status: row.status as IncidentDetail['status'],
      openedAt: toIso(row.openedAt),
      closedAt: row.closedAt === null ? null : toIso(row.closedAt),
      alertType: row.alertId === null ? null : pickAlertType(phases),
      deviceId: row.deviceId,
      shipmentId: row.shipmentId,
      alertId: row.alertId,
      alerts: phases,
    };
  }

  async resolveTelemetryScope(id: string): Promise<{ deviceId: string; shipmentId: string | null; closedAt: Date | null } | null> {
    const rows = await this.db
      .select({ deviceId: incidents.deviceId, shipmentId: incidents.shipmentId, closedAt: incidents.closedAt })
      .from(incidents)
      .where(eq(incidents.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async readTelemetry(input: {
    scope: { deviceId: string; shipmentId: string | null };
    from: Date;
    to: Date;
  }): Promise<Omit<Telemetry, 'from' | 'to'>> {
    const { scope, from, to } = input;
    const shipmentCondition =
      scope.shipmentId === null
        ? sql`TRUE`
        : sql`(${readings.shipmentId} IS NULL OR ${readings.shipmentId} = ${scope.shipmentId})`;
    const pointRows = await this.db
      .select({
        entryTime: readings.entryTime,
        temperatureCelsius: readings.temperatureCelsius,
        humidityPercent: readings.humidityPercent,
        lightLux: readings.lightLux,
        batteryPercent: readings.batteryPercent,
      })
      .from(readings)
      .where(
        sql`${readings.deviceId} = ${scope.deviceId} AND ${readings.entryTime} > ${from}::timestamptz AND ${readings.entryTime} <= ${to}::timestamptz AND ${shipmentCondition}`,
      )
      .orderBy(desc(readings.entryTime))
      .limit(1001);
    const truncated = pointRows.length > 1000;
    const shown = (truncated ? pointRows.slice(0, 1000) : pointRows).reverse();
    const locationRows = await this.db
      .select({
        entryTime: readings.entryTime,
        latitude: readings.latitude,
        longitude: readings.longitude,
        address: readings.locationAddress,
      })
      .from(readings)
      .where(
        sql`${readings.deviceId} = ${scope.deviceId} AND ${readings.entryTime} > ${from}::timestamptz AND ${readings.entryTime} <= ${to}::timestamptz AND ${shipmentCondition} AND ${readings.latitude} BETWEEN -90 AND 90 AND ${readings.longitude} BETWEEN -180 AND 180`,
      )
      .orderBy(desc(readings.entryTime))
      .limit(1);
    const locationRow = locationRows[0];
    return {
      points: shown.map((row) => ({
        entryTime: toIso(row.entryTime),
        temperatureCelsius: finiteOrNull(row.temperatureCelsius),
        humidityPercent: finiteOrNull(row.humidityPercent),
        lightLux: finiteOrNull(row.lightLux),
        batteryPercent: finiteOrNull(row.batteryPercent),
      })),
      truncated,
      location:
        locationRow === undefined
          ? null
          : {
              entryTime: toIso(locationRow.entryTime),
              latitude: Number(locationRow.latitude),
              longitude: Number(locationRow.longitude),
              address: locationRow.address,
            },
    };
  }
}
