import { readings } from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import type { NormalizedReading } from '@/processing/domain/normalize.ts';
import type { ReadingStore } from '@/processing/domain/reading-store.ts';

const num = (value: number | null): string | null => (value === null ? null : String(value));

/** Upsert de lecturas por (`device_id`, `entry_time`) (R3). */
export class DrizzleReadingStore implements ReadingStore {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  async upsert(reading: NormalizedReading): Promise<'inserted' | 'duplicate'> {
    const inserted = await this.db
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
      .onConflictDoNothing({ target: [readings.deviceId, readings.entryTime] })
      .returning({ id: readings.id });
    return inserted.length === 1 ? 'inserted' : 'duplicate';
  }
}
