import {
  bigserial,
  boolean,
  check,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Esquema Drizzle de #2 (tablas, columnas, constraints e índices). Cada
// commit de la feature extiende estas definiciones y regenera la migración
// con `drizzle-kit generate`; nunca se edita el SQL a mano.

// Cola cruda de eventos de Tive (ver R4/R5).
export const tiveEventsRaw = pgTable(
  'tive_events_raw',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    receiptId: uuid('receipt_id').notNull().unique(),
    receivedAt: timestamp('received_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    source: text('source').notNull().default('webhook'),
    status: text('status').notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    payload: jsonb('payload').notNull(),
  },
  (t) => [
    check('tive_events_raw_source_check', sql`${t.source} IN ('webhook', 'api')`),
    check(
      'tive_events_raw_status_check',
      sql`${t.status} IN ('pending', 'processing', 'done', 'error')`,
    ),
  ],
);

// Lecturas de telemetría normalizadas (ver R6).
export const readings = pgTable(
  'readings',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    deviceId: text('device_id').notNull(),
    entryTime: timestamp('entry_time', { withTimezone: true, mode: 'date' }).notNull(),
    shipmentId: text('shipment_id'),
    source: text('source').notNull().default('webhook'),
    temperatureCelsius: numeric('temperature_celsius'),
    temperatureFahrenheit: numeric('temperature_fahrenheit'),
    humidityPercent: numeric('humidity_percent'),
    pressurePsi: numeric('pressure_psi'),
    lightLux: numeric('light_lux'),
    batteryPercent: numeric('battery_percent'),
    isCharging: boolean('is_charging'),
    latitude: numeric('latitude'),
    longitude: numeric('longitude'),
    locationAddress: text('location_address'),
    locationMethod: text('location_method'),
    raw: jsonb('raw')
      .notNull()
      .default(sql`'{}'::jsonb`),
  },
  (t) => [
    check('readings_source_check', sql`${t.source} IN ('webhook', 'api')`),
    unique('readings_device_entry_unique').on(t.deviceId, t.entryTime),
  ],
);

// Alertas normalizadas (ver R7).
export const alerts = pgTable(
  'alerts',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    alertId: text('alert_id').notNull(),
    isClosed: boolean('is_closed').notNull(),
    deviceId: text('device_id').notNull(),
    shipmentId: text('shipment_id'),
    occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' }),
    source: text('source').notNull().default('webhook'),
    alertType: text('alert_type'),
    raw: jsonb('raw')
      .notNull()
      .default(sql`'{}'::jsonb`),
  },
  (t) => [
    check('alerts_source_check', sql`${t.source} IN ('webhook', 'api')`),
    unique('alerts_id_closed_unique').on(t.alertId, t.isClosed),
  ],
);

// Incidencias operativas (ver R8).
export const incidents = pgTable('incidents', {
  id: uuid('id').primaryKey().defaultRandom(),
});

// Eventos de la vida de una incidencia (ver R8).
export const incidentEvents = pgTable('incident_events', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
});

// Usuarios del tablero (ver R9).
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
});

// Cursores de conciliación (ver R10).
export const syncCheckpoints = pgTable('sync_checkpoints', {
  key: bigserial('key', { mode: 'number' }).primaryKey(),
});
