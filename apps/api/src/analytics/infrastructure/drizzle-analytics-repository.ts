import { sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client.ts';
import type { AnalyticsRepository } from '@/analytics/domain/analytics-repository.ts';
import type {
  AnalyticsDeviceCount,
  AnalyticsHourBucket,
  AnalyticsSummary,
  AnalyticsTypeCount,
} from '@/analytics/domain/analytics-types.ts';
import { mxHourLabel } from '@/analytics/domain/analytics-period.ts';
import { simulationSqlPredicate } from '@/simulation/domain/simulation.ts';
import { severitySqlPredicate } from '@/alert-catalog/domain/alert-catalog-severity-sql.ts';

/** Normaliza timestamptz crudo (`db.execute` lo devuelve como texto). */
const asDate = (value: unknown): Date => (value instanceof Date ? value : new Date(value as string));

const toInt = (value: unknown): number => (typeof value === 'string' ? Number.parseInt(value, 10) : Number(value));

/** Analítica agregada en Postgres (R2–R7): sin cargar incidencias en Node. */
export class DrizzleAnalyticsRepository implements AnalyticsRepository {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async getSummary(input: {
    from: Date;
    to: Date;
    period: AnalyticsSummary['period'];
    now: Date;
    repeatThreshold: number;
  }): Promise<AnalyticsSummary> {
    const { from, to, period, now, repeatThreshold } = input;
    // Base común: incidencias del rango sin simulaciones (regla única de #13/#14).
    const base = sql`
      SELECT "i"."id" AS "id", "i"."status" AS "status",
             "i"."device_id" AS "deviceId", "i"."opened_at" AS "openedAt",
             "al"."alertType" AS "alertType", "al"."raw" AS "raw"
      FROM "incidents" AS "i"
      LEFT JOIN LATERAL (
        SELECT "a"."alert_type" AS "alertType", "a"."raw" AS "raw"
        FROM "alerts" AS "a" WHERE "a"."alert_id" = "i"."alert_id"
        ORDER BY "a"."is_closed" LIMIT 1
      ) AS "al" ON true
      WHERE "i"."opened_at" >= ${from} AND "i"."opened_at" < ${to}
        AND NOT (${sql.raw(simulationSqlPredicate('"al"."raw"'))})
    `;
    const sev = sql.raw(severitySqlPredicate('"b"."alertType"', '"b"."raw"'));

    interface KpiRow extends Record<string, unknown> {
      total: string;
      monitored: string;
      withIncidents: string;
      attended: string;
      mean: string | null;
      within: string;
      denom: string;
    }
    const kpiRows = (
      await this.db.execute<KpiRow>(sql`
        WITH "b" AS (${base}),
        "monitored" AS (
          SELECT "deviceId" FROM "b"
          UNION
          SELECT "device_id" FROM "readings"
          WHERE "entry_time" >= ${from} AND "entry_time" < ${to}
        ),
        "fh" AS (
          SELECT "incident_id" AS "id", MIN("occurred_at") AS "first_at"
          FROM "incident_events"
          WHERE "kind" IN ('attended', 'resolved') AND "occurred_at" IS NOT NULL
            AND "incident_id" IN (SELECT "id" FROM "b")
          GROUP BY "incident_id"
        )
        SELECT COUNT(*) AS "total",
          (SELECT COUNT(*) FROM "monitored") AS "monitored",
          COUNT(DISTINCT "b"."deviceId") AS "withIncidents",
          COUNT(*) FILTER (WHERE "fh"."first_at" IS NOT NULL) AS "attended",
          AVG(GREATEST(EXTRACT(EPOCH FROM ("fh"."first_at" - "b"."openedAt")) / 60.0, 0))
            FILTER (WHERE "fh"."first_at" IS NOT NULL) AS "mean",
          COUNT(*) FILTER (WHERE "fh"."first_at" IS NOT NULL
            AND GREATEST(EXTRACT(EPOCH FROM ("fh"."first_at" - "b"."openedAt")) / 60.0, 0) <= "tgt"."target") AS "within",
          COUNT(*) FILTER (WHERE "fh"."first_at" IS NOT NULL
            OR ("b"."status" = 'open' AND EXTRACT(EPOCH FROM (${now} - "b"."openedAt")) / 60.0 > "tgt"."target")) AS "denom"
        FROM "b"
        LEFT JOIN "fh" ON "fh"."id" = "b"."id"
        LEFT JOIN LATERAL (
          SELECT COALESCE(
            (SELECT "response_target_minutes" FROM "alert_catalog" WHERE "alert_type" = "b"."alertType"), 10
          ) AS "target"
        ) AS "tgt" ON true
      `)
    ).rows;
    const kpi = kpiRows[0];
    if (kpi === undefined) throw new Error('sin filas de analítica');
    const monitoredDeviceCount = toInt(kpi.monitored);
    const devicesWithIncidentsCount = toInt(kpi.withIncidents);
    const attended = toInt(kpi.attended);
    const denom = toInt(kpi.denom);
    const mean = kpi.mean === null ? null : Math.round(Number(kpi.mean) * 100) / 100;
    const rate = denom === 0 ? null : Math.round((toInt(kpi.within) / denom) * 1000) / 10;

    interface TypeRow extends Record<string, unknown> {
      alertType: string | null;
      label: string;
      n: string;
    }
    const typeRows = (
      await this.db.execute<TypeRow>(sql`
        WITH "b" AS (${base})
        SELECT "b"."alertType" AS "alertType",
          COALESCE(
            (SELECT "ac"."label" FROM "alert_catalog" AS "ac" WHERE "ac"."alert_type" = "b"."alertType"),
            "b"."alertType", 'Sin tipo'
          ) AS "label",
          COUNT(*) AS "n"
        FROM "b"
        GROUP BY "b"."alertType"
        ORDER BY COUNT(*) DESC, "b"."alertType" NULLS LAST
      `)
    ).rows;
    const byType: AnalyticsTypeCount[] = typeRows.map((row) => ({
      alertType: row.alertType,
      label: row.label,
      count: toInt(row.n),
    }));

    interface SevRow extends Record<string, unknown> {
      c: string;
      r: string;
      o: string;
    }
    const sevRows = (
      await this.db.execute<SevRow>(sql`
        WITH "b" AS (${base})
        SELECT COUNT(*) FILTER (WHERE ${sev} = 'critica') AS "c",
               COUNT(*) FILTER (WHERE ${sev} = 'relevante') AS "r",
               COUNT(*) FILTER (WHERE ${sev} = 'ordinaria') AS "o"
        FROM "b"
      `)
    ).rows;
    const sevRow = sevRows[0];
    if (sevRow === undefined) throw new Error('sin filas de severidad');

    const mapDevices = (rows: DeviceRow[]): AnalyticsDeviceCount[] =>
      rows.map((row) => ({
        deviceId: row.deviceId,
        alertType: row.alertType,
        count: toInt(row.n),
        lastOpenedAt: asDate(row.last).toISOString(),
      }));
    interface DeviceRow extends Record<string, unknown> {
      deviceId: string;
      alertType: string | null;
      n: string;
      last: string;
    }
    const topRows = (
      await this.db.execute<DeviceRow>(sql`
        WITH "b" AS (${base})
        SELECT "b"."deviceId" AS "deviceId", "b"."alertType" AS "alertType",
               COUNT(*) AS "n", MAX("b"."openedAt") AS "last"
        FROM "b"
        GROUP BY 1, 2
        ORDER BY COUNT(*) DESC, 1, 2
        LIMIT 10
      `)
    ).rows;
    const repeatRows = (
      await this.db.execute<DeviceRow>(sql`
        WITH "b" AS (${base})
        SELECT "b"."deviceId" AS "deviceId", "b"."alertType" AS "alertType",
               COUNT(*) AS "n", MAX("b"."openedAt") AS "last"
        FROM "b"
        GROUP BY 1, 2
        HAVING COUNT(*) >= ${repeatThreshold}
        ORDER BY COUNT(*) DESC, 1, 2
      `)
    ).rows;
    const repeatDevices = mapDevices(repeatRows);

    interface HourRow extends Record<string, unknown> {
      h: string;
      n: string;
    }
    const hourRows = (
      await this.db.execute<HourRow>(sql`
        WITH "b" AS (${base}),
        "g" AS (
          SELECT generate_series(date_trunc('hour', ${from}::timestamptz), date_trunc('hour', ${to}::timestamptz), interval '1 hour') AS "h"
        )
        SELECT "g"."h" AS "h", COUNT("b"."id") AS "n"
        FROM "g" LEFT JOIN "b" ON date_trunc('hour', "b"."openedAt") = "g"."h"
        WHERE "g"."h" < ${to}::timestamptz
        GROUP BY "g"."h"
        ORDER BY "g"."h"
      `)
    ).rows;
    const hourly: AnalyticsHourBucket[] = hourRows.map((row) => {
      const hour = asDate(row.h);
      return { hour: hour.toISOString(), label: mxHourLabel(hour), count: toInt(row.n) };
    });

    return {
      period,
      from: from.toISOString(),
      to: to.toISOString(),
      totalIncidents: toInt(kpi.total),
      monitoredDeviceCount,
      devicesWithIncidentsCount,
      devicesWithoutIncidentsCount: monitoredDeviceCount - devicesWithIncidentsCount,
      meanAttentionMinutes: attended === 0 ? null : mean,
      attentionRateWithinTarget: rate,
      repeatDeviceCount: new Set(repeatDevices.map((d) => d.deviceId)).size,
      byType,
      bySeverity: { critica: toInt(sevRow.c), relevante: toInt(sevRow.r), ordinaria: toInt(sevRow.o) },
      hourly,
      topDevices: mapDevices(topRows),
      repeatDevices,
    };
  }
}
