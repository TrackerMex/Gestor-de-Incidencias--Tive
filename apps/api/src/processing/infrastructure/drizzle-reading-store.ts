import { sql } from 'drizzle-orm';
import { readings } from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import type { NormalizedReading } from '@/processing/domain/normalize.ts';
import type { ReadingStore } from '@/processing/domain/reading-store.ts';

const num = (value: number | null): string | null => (value === null ? null : String(value));

/**
 * Condición del relleno (#24, R8/R9): solo una fila api sin ubicación, a partir de una lectura api
 * con ubicación. Una fila webhook, una fila que ya tiene ubicación o una lectura sin ubicación no
 * cambian.
 */
const FILL_LOCATION_CONDITION = sql.raw(`"readings"."source" = 'api' AND "excluded"."source" = 'api'
  AND "readings"."latitude" IS NULL AND "readings"."longitude" IS NULL AND "readings"."location_address" IS NULL
  AND (("excluded"."latitude" IS NOT NULL AND "excluded"."longitude" IS NOT NULL)
    OR "excluded"."location_address" IS NOT NULL)`);

/**
 * Upsert de lecturas por (`device_id`, `entry_time`) (R3 de #6). Desde #24 (R8–R10), en la misma
 * sentencia completa la ubicación de una lectura api guardada sin ella: `latitude`, `longitude`,
 * `location_address`, `location_method` y `raw` salen juntas de la lectura recibida. Solo una
 * inserción real devuelve `'inserted'` (`xmax = 0`); un relleno o un duplicado, `'duplicate'`.
 */
export class DrizzleReadingStore implements ReadingStore {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async upsert(reading: NormalizedReading): Promise<'inserted' | 'duplicate'> {
    const rows = await this.db
      .insert(readings)
      .values({
        deviceId: reading.deviceId,
        entryTime: reading.entryTime,
        shipmentId: reading.shipmentId,
        source: reading.source,
        temperatureCelsius: num(reading.temperatureCelsius),
        temperatureFahrenheit: num(reading.temperatureFahrenheit),
        humidityPercent: num(reading.humidityPercent),
        pressurePsi: num(reading.pressurePsi),
        lightLux: num(reading.lightLux),
        batteryPercent: num(reading.batteryPercent),
        isCharging: reading.isCharging,
        latitude: num(reading.latitude),
        longitude: num(reading.longitude),
        locationAddress: reading.locationAddress,
        locationMethod: reading.locationMethod,
        raw: reading.raw,
      })
      .onConflictDoUpdate({
        target: [readings.deviceId, readings.entryTime],
        set: {
          latitude: sql.raw(`"excluded"."latitude"`),
          longitude: sql.raw(`"excluded"."longitude"`),
          locationAddress: sql.raw(`"excluded"."location_address"`),
          locationMethod: sql.raw(`"excluded"."location_method"`),
          raw: sql.raw(`"excluded"."raw"`),
        },
        setWhere: FILL_LOCATION_CONDITION,
      })
      .returning({ inserted: sql<boolean>`(xmax = 0)` });
    return rows[0]?.inserted === true ? 'inserted' : 'duplicate';
  }
}
