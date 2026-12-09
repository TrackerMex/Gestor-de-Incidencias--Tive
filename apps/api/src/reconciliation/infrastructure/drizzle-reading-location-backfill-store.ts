import { sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client.ts';
import type { NormalizedReading } from '@/processing/domain/normalize.ts';
import type {
  LocationBackfillPlan,
  LocationBackfillPlanItem,
  ReadingLocationBackfillStore,
} from '@/reconciliation/domain/reading-location-backfill.ts';

interface PlanRow extends Record<string, unknown> {
  readonly shipment_id: string | null;
  readonly first_entry: Date | string;
  readonly last_entry: Date | string;
  readonly pending: number | string;
}

const asDate = (value: Date | string): Date => (value instanceof Date ? value : new Date(value));

/**
 * Almacén del relleno de ubicaciones (#24, R11–R13) sobre `readings`. `fillLocations` es un único
 * `UPDATE … FROM` por envío, con las mismas condiciones que el upsert de R8/R9: una sentencia, una
 * invocación del disparador de `0006_dashboard-notify.sql` y como máximo una señal. Nunca inserta.
 */
export class DrizzleReadingLocationBackfillStore implements ReadingLocationBackfillStore {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async planPending(): Promise<LocationBackfillPlan> {
    const result = await this.db.execute<PlanRow>(sql`
      SELECT "shipment_id", min("entry_time") AS "first_entry", max("entry_time") AS "last_entry",
        count(*) AS "pending"
      FROM "readings"
      WHERE "source" = 'api' AND "latitude" IS NULL AND "longitude" IS NULL AND "location_address" IS NULL
      GROUP BY "shipment_id"
      ORDER BY min("entry_time"), "shipment_id"
    `);
    const items: LocationBackfillPlanItem[] = [];
    let readingsWithoutShipment = 0;
    for (const row of result.rows) {
      const pending = Number(row.pending);
      if (row.shipment_id === null) {
        readingsWithoutShipment += pending;
        continue;
      }
      items.push({
        shipmentId: row.shipment_id,
        from: asDate(row.first_entry),
        to: asDate(row.last_entry),
        pendingRows: pending,
      });
    }
    return { items, readingsWithoutShipment };
  }

  async fillLocations(shipmentId: string, readings: readonly NormalizedReading[]): Promise<number> {
    // Una fila por (dispositivo, hora): con duplicados, `UPDATE … FROM` elegiría una al azar.
    const unique = new Map<string, NormalizedReading>();
    for (const reading of readings) {
      const key = `${reading.deviceId}\u0000${reading.entryTime.toISOString()}`;
      if (!unique.has(key)) unique.set(key, reading);
    }
    if (unique.size === 0) return 0;
    // Un solo parámetro jsonb, sin el límite de parámetros de una lista `VALUES` larga.
    const rows = JSON.stringify(
      [...unique.values()].map((reading) => ({
        device_id: reading.deviceId,
        entry_time: reading.entryTime.toISOString(),
        latitude: reading.latitude,
        longitude: reading.longitude,
        location_address: reading.locationAddress,
        location_method: reading.locationMethod,
        raw: reading.raw ?? null,
      })),
    );
    const result = await this.db.execute(sql`
      UPDATE "readings" AS "r"
      SET "latitude" = "v"."latitude", "longitude" = "v"."longitude",
        "location_address" = "v"."location_address", "location_method" = "v"."location_method", "raw" = COALESCE("v"."raw", "r"."raw")
      FROM jsonb_to_recordset(${rows}::jsonb) AS "v"(
        "device_id" text, "entry_time" timestamptz, "latitude" numeric, "longitude" numeric,
        "location_address" text, "location_method" text, "raw" jsonb
      )
      WHERE "r"."device_id" = "v"."device_id" AND "r"."entry_time" = "v"."entry_time"
        AND "r"."shipment_id" = ${shipmentId} AND "r"."source" = 'api'
        AND "r"."latitude" IS NULL AND "r"."longitude" IS NULL AND "r"."location_address" IS NULL
        AND (("v"."latitude" IS NOT NULL AND "v"."longitude" IS NOT NULL) OR "v"."location_address" IS NOT NULL)
    `);
    return result.rowCount ?? 0;
  }
}
