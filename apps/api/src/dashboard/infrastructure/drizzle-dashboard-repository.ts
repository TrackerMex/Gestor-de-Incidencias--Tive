import { and, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { alerts, incidents } from '@/db/schema.ts';
import { readings } from '@/db/schema.ts';
import { incidentAudioArrivals, incidentEvents } from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import type { DashboardKpis } from '@/dashboard/domain/dashboard-types.ts';
import type { DashboardReader, IncidentPage } from '@/dashboard/domain/dashboard-ports.ts';
import type { ExportSourceRow, IncidentExportReader } from '@/incidents/domain/incident-export.ts';
import type {
  AlertPhase,
  ArrivalOrigin,
  ArrivalPage,
  IncidentArrival,
  IncidentDetail,
  IncidentFilters,
  Telemetry,
} from '@/dashboard/domain/dashboard-types.ts';
import { InvalidDashboardInputError } from '@/dashboard/domain/dashboard-errors.ts';
import { encodeCursor, filterFingerprint } from '@/dashboard/domain/dashboard-cursor.ts';
import { INCIDENT_ARRIVAL_PAGE_LIMIT } from '@/dashboard/domain/dashboard-arrivals.ts';
import { isSimulatedRaw, simulationSqlPredicate } from '@/simulation/domain/simulation.ts';
import { severitySqlPredicate } from '@/alert-catalog/domain/alert-catalog-severity-sql.ts';
import type { AlertCatalogRepository, SeverityOverrideReader } from '@/alert-catalog/domain/alert-catalog-ports.ts';
import { ResolveAlertCatalogEntry } from '@/alert-catalog/application/resolve-alert-catalog.use-case.ts';
import type { ResolvedAlertCatalog } from '@/alert-catalog/domain/alert-catalog-types.ts';

export interface DashboardCatalogDeps {
  readonly repository: AlertCatalogRepository;
  readonly overrides: SeverityOverrideReader;
}

const toIso = (value: Date): string => value.toISOString();

/** `db.execute` con SQL crudo devuelve timestamptz como texto; se normaliza aquí. */
const asDate = (value: unknown): Date => (value instanceof Date ? value : new Date(value as string));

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

/** Lectura local de la proyección del webhook sobre Postgres (R2–R5 de #11), enriquecida con el catálogo (R5 de #12). */
export class DrizzleDashboardRepository implements DashboardReader, IncidentExportReader {
  private readonly db: DbClient;
  private readonly catalog: DashboardCatalogDeps;

  constructor(db: DbClient, catalog: DashboardCatalogDeps) {
    this.db = db;
    this.catalog = catalog;
  }

  private resolveCatalog(alertType: string | null, raw: unknown): Promise<ResolvedAlertCatalog> {
    return new ResolveAlertCatalogEntry(this.catalog.repository, this.catalog.overrides).execute({ alertType, raw });
  }

  private severityOf(): SQL {
    return sql.raw(severitySqlPredicate('"al"."alertType"', '"al"."raw"'));
  }

  private simulationOf(): SQL {
    return sql.raw(simulationSqlPredicate('"al"."raw"'));
  }

  /** Cláusulas WHERE idénticas para lista y KPIs (R2 coherente con R1). */
  private filterConditions(f: IncidentFilters): SQL[] {
    const conditions: SQL[] = [];
    if (f.status !== 'all') conditions.push(sql`"i"."status" = ${f.status}`);
    if (f.alertType !== null) conditions.push(sql`"al"."alertType" = ${f.alertType}`);
    if (f.severity !== null) conditions.push(sql`${this.severityOf()} = ${f.severity}`);
    if (f.deviceId !== null) conditions.push(sql`"i"."device_id" = ${f.deviceId}`);
    if (f.shipmentId !== null) conditions.push(sql`"i"."shipment_id" = ${f.shipmentId}`);
    if (f.from !== null) conditions.push(sql`"i"."opened_at" >= ${f.from}`);
    if (f.to !== null) conditions.push(sql`"i"."opened_at" <= ${f.to}`);
    if (f.q !== null) {
      const needle = f.q.toLowerCase();
      conditions.push(sql`(
        position(${needle} in lower("i"."device_id")) > 0 OR
        position(${needle} in lower("i"."shipment_id")) > 0 OR
        position(${needle} in lower("i"."id"::text)) > 0 OR
        position(${needle} in lower("i"."alert_id")) > 0 OR
        position(${needle} in lower("loc"."address")) > 0
      )`);
    }
    const simulated = this.simulationOf();
    if (f.view === 'all' || f.view === 'critical' || f.view === 'unattended') {
      conditions.push(sql`NOT (${simulated})`);
    }
    if (f.view === 'simulations') conditions.push(simulated);
    if (f.view === 'critical') conditions.push(sql`${this.severityOf()} = 'critica'`);
    if (f.view === 'unattended') conditions.push(sql`"i"."status" = 'open'`);
    if (f.view === 'mine' && f.actorUserId !== null) {
      conditions.push(sql`EXISTS (
        SELECT 1 FROM "incident_events" AS "e"
        WHERE "e"."incident_id" = "i"."id"
          AND "e"."kind" IN ('attended', 'resolved')
          AND "e"."actor_user_id" = ${f.actorUserId}::uuid
          AND "e"."id" = (
            SELECT MAX("e2"."id") FROM "incident_events" AS "e2"
            WHERE "e2"."incident_id" = "i"."id" AND "e2"."kind" IN ('attended', 'resolved')
          )
      )`);
    }
    return conditions;
  }

  private filteredFromWhere(f: IncidentFilters, extra: SQL[] = []): SQL {
    const conditions = [...this.filterConditions(f), ...extra];
    return sql`
      FROM "incidents" AS "i"
      LEFT JOIN LATERAL (
        SELECT "a"."alert_type" AS "alertType", "a"."raw" AS "raw"
        FROM "alerts" AS "a" WHERE "a"."alert_id" = "i"."alert_id"
        ORDER BY "a"."is_closed" LIMIT 1
      ) AS "al" ON true
      LEFT JOIN LATERAL (
        SELECT "r"."location_address" AS "address" FROM "readings" AS "r"
        WHERE "r"."device_id" = "i"."device_id" AND "r"."location_address" IS NOT NULL
        ORDER BY "r"."entry_time" DESC LIMIT 1
      ) AS "loc" ON true
      ${conditions.length > 0 ? sql`WHERE ${sql.join(conditions, sql` AND `)}` : sql``}
    `;
  }

  async listIncidents(input: {
    limit: number;
    cursor: { openedAt: string; id: string } | null;
    filters: IncidentFilters;
  }): Promise<IncidentPage> {
    const f = input.filters;
    const extra: SQL[] = [];
    if (input.cursor !== null) {
      extra.push(sql`("i"."opened_at", "i"."id") < (${input.cursor.openedAt}::timestamptz, ${input.cursor.id}::uuid)`);
    }
    interface ListRow extends Record<string, unknown> {
      id: string;
      status: string;
      openedAt: Date;
      closedAt: Date | null;
      deviceId: string;
      shipmentId: string | null;
      alertId: string | null;
      alertType: string | null;
      openedUs: string;
    }
    const rows = (
      await this.db.execute<ListRow>(sql`
        SELECT "i"."id" AS "id", "i"."status" AS "status",
               "i"."opened_at" AS "openedAt", "i"."closed_at" AS "closedAt",
               "i"."device_id" AS "deviceId", "i"."shipment_id" AS "shipmentId",
               "i"."alert_id" AS "alertId", "al"."alertType" AS "alertType",
               to_char("i"."opened_at", 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "openedUs"
        ${this.filteredFromWhere(f, extra)}
        ORDER BY "i"."opened_at" DESC, "i"."id" DESC
        LIMIT ${input.limit + 1}
      `)
    ).rows;
    const page = rows.slice(0, input.limit);
    const alertIds = [...new Set(page.map((r) => r.alertId).filter((id): id is string => id !== null))];
    const alertRows =
      alertIds.length === 0
        ? []
        : await this.db
            .select({
              alertId: alerts.alertId,
              isClosed: alerts.isClosed,
              alertType: alerts.alertType,
              raw: alerts.raw,
            })
            .from(alerts)
            .where(inArray(alerts.alertId, alertIds));
    const byAlert = new Map<string, Array<{ isClosed: boolean; alertType: string | null; raw: unknown }>>();
    for (const row of alertRows) {
      const list = byAlert.get(row.alertId) ?? [];
      list.push({ isClosed: row.isClosed, alertType: row.alertType, raw: row.raw });
      byAlert.set(row.alertId, list);
    }
    const rawOf = (alertId: string | null): unknown => {
      if (alertId === null) return null;
      const phases = byAlert.get(alertId) ?? [];
      return phases.find((p) => !p.isClosed)?.raw ?? phases[0]?.raw ?? null;
    };
    const items = await Promise.all(
      page.map(async (row) => {
        const alertType = row.alertId === null ? null : pickAlertType(byAlert.get(row.alertId) ?? []);
        const raw = rawOf(row.alertId);
        const resolved = await this.resolveCatalog(alertType, raw);
        return {
          id: row.id,
          status: row.status as IncidentDetail['status'],
          openedAt: toIso(asDate(row.openedAt)),
          closedAt: row.closedAt === null ? null : toIso(asDate(row.closedAt)),
          alertType,
          deviceId: row.deviceId,
          shipmentId: row.shipmentId,
          alertId: row.alertId,
          severity: resolved.severity,
          protocolSteps: [...resolved.protocolSteps],
          responseTargetMinutes: resolved.responseTargetMinutes,
          catalogPending: resolved.catalogPending,
          simulation: isSimulatedRaw(raw),
        };
      }),
    );
    if (rows.length <= input.limit) return { items, nextCursor: null };
    const last = page[page.length - 1];
    if (last === undefined) return { items, nextCursor: null };
    return {
      items,
      nextCursor: encodeCursor({ openedAt: last.openedUs, id: last.id, status: f.status, fh: filterFingerprint(f) }),
    };
  }

  async getKpis(input: { filters: IncidentFilters; now: Date; shiftStart: Date }): Promise<DashboardKpis> {
    const f = input.filters;
    interface KpiRow extends Record<string, unknown> {
      openCount: string;
      criticalCount: string;
      criticalUnattendedCount: string;
      relevantCount: string;
      ordinaryCount: string;
      resolvedShift: string;
      oldestId: string | null;
      oldestOpenedAt: string | null;
      oldestTarget: number | null;
    }
    // «Más antigua sin atender» (R1–R2 de #21): una sola fila de origen, la `open`
    // con el `opened_at` más antiguo (desempate por `id`), de la que salen ID,
    // apertura y meta del catálogo. La meta no interviene en la elección.
    const rows = (
      await this.db.execute<KpiRow>(sql`
        WITH "f" AS (
          SELECT "i"."id" AS "id", "i"."status" AS "status",
                 "i"."opened_at" AS "openedAt",
                 ${this.severityOf()} AS "sev",
                 "al"."alertType" AS "alertType", "al"."raw" AS "raw"
          ${this.filteredFromWhere(f)}
        ),
        "o" AS (
          SELECT "ff"."id" AS "id", "ff"."openedAt" AS "openedAt", "ac"."response_target_minutes" AS "target"
          FROM (
            SELECT "id", "openedAt", "alertType" FROM "f"
            WHERE "status" = 'open' ORDER BY "openedAt" ASC, "id" ASC LIMIT 1
          ) AS "ff"
          LEFT JOIN "alert_catalog" AS "ac" ON "ac"."alert_type" = "ff"."alertType"
        )
        SELECT
          COUNT(*) FILTER (WHERE "status" IN ('open', 'in_progress')) AS "openCount",
          COUNT(*) FILTER (WHERE "sev" = 'critica') AS "criticalCount",
          COUNT(*) FILTER (WHERE "sev" = 'critica' AND "status" = 'open') AS "criticalUnattendedCount",
          COUNT(*) FILTER (WHERE "sev" = 'relevante') AS "relevantCount",
          COUNT(*) FILTER (WHERE "sev" = 'ordinaria') AS "ordinaryCount",
          (SELECT COUNT(DISTINCT "e"."incident_id") FROM "incident_events" AS "e"
            WHERE "e"."kind" = 'resolved' AND "e"."occurred_at" >= ${input.shiftStart}
            AND "e"."incident_id" IN (SELECT "id" FROM "f")) AS "resolvedShift",
          (SELECT "id" FROM "o") AS "oldestId",
          (SELECT "openedAt" FROM "o") AS "oldestOpenedAt",
          (SELECT "target" FROM "o") AS "oldestTarget"
        FROM "f"
      `)
    ).rows;
    const row = rows[0];
    if (row === undefined) throw new Error('sin filas de KPIs');
    const toInt = (value: unknown): number => (typeof value === 'string' ? Number.parseInt(value, 10) : Number(value));
    const oldestOpenedAt = row.oldestOpenedAt === null ? null : new Date(row.oldestOpenedAt);
    const elapsedMinutes =
      oldestOpenedAt === null ? 0 : Math.max(0, Math.floor((input.now.getTime() - oldestOpenedAt.getTime()) / 60000));
    return {
      openCount: toInt(row.openCount),
      criticalCount: toInt(row.criticalCount),
      criticalUnattendedCount: toInt(row.criticalUnattendedCount),
      relevantCount: toInt(row.relevantCount),
      ordinaryCount: toInt(row.ordinaryCount),
      resolvedInShiftCount: toInt(row.resolvedShift),
      oldestUnattended:
        row.oldestId === null || oldestOpenedAt === null
          ? null
          : {
              id: row.oldestId,
              openedAt: oldestOpenedAt.toISOString(),
              elapsedMinutes,
              targetMinutes: row.oldestTarget,
              overTarget: row.oldestTarget !== null && elapsedMinutes >= row.oldestTarget,
            },
    };
  }

  /** Filas de exportación (R4): mismas condiciones que lista/KPIs, más recientes primero. */
  async listExportRows(
    filters: IncidentFilters,
    limit: number,
  ): Promise<{ rows: ExportSourceRow[]; hasMore: boolean }> {
    interface BaseRow extends Record<string, unknown> {
      id: string;
      status: string;
      deviceId: string;
      shipmentId: string | null;
      alertId: string | null;
      openedAt: Date;
      closedAt: Date | null;
    }
    const fetched = (
      await this.db.execute<BaseRow>(sql`
        SELECT "i"."id" AS "id", "i"."status" AS "status",
               "i"."device_id" AS "deviceId", "i"."shipment_id" AS "shipmentId",
               "i"."alert_id" AS "alertId",
               "i"."opened_at" AS "openedAt", "i"."closed_at" AS "closedAt"
        ${this.filteredFromWhere(filters)}
        ORDER BY "i"."opened_at" DESC, "i"."id" DESC
        LIMIT ${limit}
      `)
    ).rows;
    const hasMore = fetched.length >= limit;
    const page = fetched.slice(0, Math.max(0, limit - 1));
    if (page.length === 0) return { rows: [], hasMore };
    const ids = page.map((r) => r.id);
    const alertIds = [...new Set(page.map((r) => r.alertId).filter((id): id is string => id !== null))];
    const alertRows =
      alertIds.length === 0
        ? []
        : await this.db
            .select({
              alertId: alerts.alertId,
              isClosed: alerts.isClosed,
              alertType: alerts.alertType,
              raw: alerts.raw,
            })
            .from(alerts)
            .where(inArray(alerts.alertId, alertIds));
    const byAlert = new Map<string, Array<{ isClosed: boolean; alertType: string | null; raw: unknown }>>();
    for (const row of alertRows) {
      const list = byAlert.get(row.alertId) ?? [];
      list.push({ isClosed: row.isClosed, alertType: row.alertType, raw: row.raw });
      byAlert.set(row.alertId, list);
    }
    interface EventRow extends Record<string, unknown> {
      incidentId: string;
      actorId: string | null;
      occurredAt: Date | null;
      detail: unknown;
    }
    const latestBy = async (kind: string): Promise<Map<string, EventRow>> => {
      const rows = (
        await this.db.execute<EventRow>(sql`
          SELECT DISTINCT ON ("incident_id") "incident_id" AS "incidentId",
                 "actor_user_id" AS "actorId", "occurred_at" AS "occurredAt", "detail" AS "detail"
          FROM "incident_events"
          WHERE "incident_id" IN ${sql`(${sql.join(
            ids.map((id) => sql`${id}::uuid`),
            sql`, `,
          )})`} AND "kind" = ${kind}
          ORDER BY "incident_id", "occurred_at" DESC NULLS LAST, "id" DESC
        `)
      ).rows;
      return new Map(rows.map((r) => [r.incidentId, r]));
    };
    const [attended, resolved, observed] = await Promise.all([
      latestBy('attended'),
      latestBy('resolved'),
      latestBy('observation_added'),
    ]);
    const actorIds = [
      ...new Set([...attended.values()].map((r) => r.actorId).filter((id): id is string => id !== null)),
    ];
    const emailByUser = new Map<string, string>();
    if (actorIds.length > 0) {
      const userRows = await this.db.execute<{ id: string; email: string }>(
        sql`SELECT "id" AS "id", "email" AS "email" FROM "users" WHERE "id" IN ${sql`(${sql.join(
          actorIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`}`,
      );
      for (const u of userRows.rows) emailByUser.set(u.id, u.email);
    }
    const detailText = (detail: unknown, key: string): string | null => {
      if (detail === null || typeof detail !== 'object') return null;
      const value = (detail as Record<string, unknown>)[key];
      return typeof value === 'string' && value !== '' ? value : null;
    };
    const rows: ExportSourceRow[] = await Promise.all(
      page.map(async (row) => {
        const phases = row.alertId === null ? [] : (byAlert.get(row.alertId) ?? []);
        const alertType = row.alertId === null ? null : pickAlertType(phases);
        const raw = phases.find((p) => !p.isClosed)?.raw ?? phases[0]?.raw ?? null;
        const resolvedCatalog = await this.resolveCatalog(alertType, raw);
        const attendedRow = attended.get(row.id);
        const resolvedRow = resolved.get(row.id);
        const observedRow = observed.get(row.id);
        return {
          id: row.id,
          status: row.status,
          severity: resolvedCatalog.severity,
          alertType,
          deviceId: row.deviceId,
          shipmentId: row.shipmentId,
          openedAt: asDate(row.openedAt),
          closedAt: row.closedAt === null ? null : asDate(row.closedAt),
          attendedByEmail:
            attendedRow?.actorId === undefined || attendedRow.actorId === null
              ? null
              : (emailByUser.get(attendedRow.actorId) ?? null),
          resolvedAt:
            resolvedRow?.occurredAt === undefined || resolvedRow.occurredAt === null
              ? null
              : asDate(resolvedRow.occurredAt),
          outcome: resolvedRow === undefined ? null : detailText(resolvedRow.detail, 'outcome'),
          closingNotes: resolvedRow === undefined ? null : detailText(resolvedRow.detail, 'closingNotes'),
          lastObservation: observedRow === undefined ? null : detailText(observedRow.detail, 'text'),
        };
      }),
    );
    return { rows, hasMore };
  }

  async getIncident(id: string): Promise<IncidentDetail | null> {
    const rows = await this.db.select().from(incidents).where(eq(incidents.id, id)).limit(1);
    const row = rows[0];
    if (row === undefined) return null;
    let phases: AlertPhase[] = [];
    let phasesRaw: unknown = null;
    if (row.alertId !== null) {
      const alertRows = await this.db
        .select({
          alertType: alerts.alertType,
          isClosed: alerts.isClosed,
          occurredAt: alerts.occurredAt,
          raw: alerts.raw,
        })
        .from(alerts)
        .where(eq(alerts.alertId, row.alertId))
        .orderBy(alerts.isClosed, alerts.occurredAt);
      phases = alertRows.map((a) => ({
        alertType: a.alertType,
        isClosed: a.isClosed,
        occurredAt: a.occurredAt === null ? null : toIso(a.occurredAt),
      }));
      phasesRaw = alertRows.find((a) => !a.isClosed)?.raw ?? alertRows[0]?.raw ?? null;
    }
    const alertType = row.alertId === null ? null : pickAlertType(phases);
    const resolved = await this.resolveCatalog(alertType, phasesRaw);
    return {
      id: row.id,
      status: row.status as IncidentDetail['status'],
      openedAt: toIso(row.openedAt),
      closedAt: row.closedAt === null ? null : toIso(row.closedAt),
      alertType,
      deviceId: row.deviceId,
      shipmentId: row.shipmentId,
      alertId: row.alertId,
      alerts: phases,
      severity: resolved.severity,
      protocolSteps: [...resolved.protocolSteps],
      responseTargetMinutes: resolved.responseTargetMinutes,
      catalogPending: resolved.catalogPending,
      simulation: isSimulatedRaw(phasesRaw),
    };
  }

  async resolveTelemetryScope(
    id: string,
  ): Promise<{ deviceId: string; shipmentId: string | null; closedAt: Date | null } | null> {
    const rows = await this.db
      .select({ deviceId: incidents.deviceId, shipmentId: incidents.shipmentId, closedAt: incidents.closedAt })
      .from(incidents)
      .where(eq(incidents.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  /** Altas posteriores a `after` en orden de creación confirmada (R2 de #13). */
  async listArrivals(after: string | null): Promise<ArrivalPage> {
    if (after === null) {
      const top = await this.db
        .select({ max: sql<string | null>`max(${incidentAudioArrivals.seq})` })
        .from(incidentAudioArrivals);
      const max = top[0]?.max;
      return { items: [], nextCursor: max === null || max === undefined ? '0' : String(max), hasMore: false };
    }
    if (!/^\d+$/.test(after)) {
      throw new InvalidDashboardInputError('cursor inválido');
    }
    const rows = await this.db
      .select({ seq: incidentAudioArrivals.seq, incidentId: incidentAudioArrivals.incidentId })
      .from(incidentAudioArrivals)
      .where(sql`${incidentAudioArrivals.seq} > ${after}::bigint`)
      .orderBy(incidentAudioArrivals.seq)
      .limit(INCIDENT_ARRIVAL_PAGE_LIMIT + 1);
    const page = rows.slice(0, INCIDENT_ARRIVAL_PAGE_LIMIT);
    const hasMore = rows.length > INCIDENT_ARRIVAL_PAGE_LIMIT;
    const ids = [...new Set(page.map((row) => row.incidentId))];
    const incidentRows =
      ids.length === 0 ? [] : await this.db.select().from(incidents).where(inArray(incidents.id, ids));
    const byIncident = new Map(incidentRows.map((row) => [row.id, row]));
    const alertIds = [...new Set(incidentRows.map((row) => row.alertId).filter((id): id is string => id !== null))];
    const alertRows =
      alertIds.length === 0
        ? []
        : await this.db
            .select({
              alertId: alerts.alertId,
              isClosed: alerts.isClosed,
              alertType: alerts.alertType,
              raw: alerts.raw,
            })
            .from(alerts)
            .where(inArray(alerts.alertId, alertIds));
    const byAlert = new Map<string, Array<{ isClosed: boolean; alertType: string | null; raw: unknown }>>();
    for (const row of alertRows) {
      const list = byAlert.get(row.alertId) ?? [];
      list.push({ isClosed: row.isClosed, alertType: row.alertType, raw: row.raw });
      byAlert.set(row.alertId, list);
    }
    const eventRows =
      ids.length === 0
        ? []
        : await this.db
            .select({ incidentId: incidentEvents.incidentId, kind: incidentEvents.kind, detail: incidentEvents.detail })
            .from(incidentEvents)
            .where(and(inArray(incidentEvents.incidentId, ids), inArray(incidentEvents.kind, ['opened', 'closed'])))
            .orderBy(incidentEvents.incidentId, incidentEvents.id);
    const originOf = (incidentId: string): ArrivalOrigin => {
      const first = eventRows.find((row) => row.incidentId === incidentId);
      const source = (first?.detail as Record<string, unknown> | null)?.['source'];
      if (source === 'api') return 'api';
      if (source === 'webhook') return 'webhook';
      return 'unknown';
    };
    const items: IncidentArrival[] = [];
    for (const arrival of page) {
      const incident = byIncident.get(arrival.incidentId);
      if (incident === undefined) continue;
      const phases = incident.alertId === null ? [] : (byAlert.get(incident.alertId) ?? []);
      const alertType = incident.alertId === null ? null : pickAlertType(phases);
      const raw = phases.find((phase) => !phase.isClosed)?.raw ?? phases[0]?.raw ?? null;
      const resolved = await this.resolveCatalog(alertType, raw);
      items.push({
        seq: String(arrival.seq),
        incidentId: incident.id,
        deviceId: incident.deviceId,
        alertType,
        alertTypeLabel: resolved.label,
        severity: resolved.severity,
        simulation: isSimulatedRaw(raw),
        origin: originOf(incident.id),
      });
    }
    const last = page[page.length - 1];
    return { items, nextCursor: last === undefined ? after : String(last.seq), hasMore };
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
