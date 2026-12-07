import type { NormalizedReading } from './normalize.ts';

/** Puerto de lecturas: upsert idempotente por (`device_id`, `entry_time`) (R3). */
export interface ReadingStore {
  upsert(reading: NormalizedReading): Promise<'inserted' | 'duplicate'>;
}
