import {
  bigint,
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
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
    index('tive_events_raw_status_received_idx').on(t.status, t.receivedAt),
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
    index('readings_device_id_idx').on(t.deviceId),
    index('readings_shipment_id_idx').on(t.shipmentId),
    index('readings_entry_time_idx').on(t.entryTime),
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
    index('alerts_device_id_idx').on(t.deviceId),
    index('alerts_shipment_id_idx').on(t.shipmentId),
    index('alerts_occurred_at_idx').on(t.occurredAt),
  ],
);

// Incidencias operativas (ver R8).
export const incidents = pgTable(
  'incidents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    status: text('status').notNull().default('open'),
    deviceId: text('device_id').notNull(),
    shipmentId: text('shipment_id'),
    alertId: text('alert_id'),
    openedAt: timestamp('opened_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    closedAt: timestamp('closed_at', { withTimezone: true, mode: 'date' }),
  },
  (t) => [
    check('incidents_status_check', sql`${t.status} IN ('open', 'in_progress', 'resolved')`),
    uniqueIndex('incidents_alert_id_unique').on(t.alertId).where(sql`${t.alertId} IS NOT NULL`),
    index('incidents_shipment_id_idx').on(t.shipmentId),
    index('incidents_status_idx').on(t.status),
    index('incidents_opened_at_idx').on(t.openedAt),
    index('incidents_status_opened_at_idx').on(t.status, t.openedAt),
    index('incidents_device_opened_at_idx').on(t.deviceId, t.openedAt),
  ],
);

// Eventos de la vida de una incidencia (ver R8).
export const incidentEvents = pgTable(
  'incident_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    incidentId: uuid('incident_id')
      .notNull()
      .references(() => incidents.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' }),
    detail: jsonb('detail'),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'restrict' }),
  },
  (t) => [index('incident_events_incident_occurred_idx').on(t.incidentId, t.occurredAt)],
);

// Usuarios del tablero (ver R9).
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('monitorista'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true, mode: 'date' }),
  },
  (t) => [
    check('users_role_check', sql`${t.role} IN ('admin', 'monitorista')`),
    uniqueIndex('users_email_lower_unique').on(sql`lower(${t.email})`),
  ],
);

// Catálogo de severidad y protocolos por tipo de alerta (ver R1 de #12):
// lo edita solo `admin` (permiso `catalog:manage`), lo lee todo el mundo.
export const alertCatalog = pgTable(
  'alert_catalog',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    alertType: text('alert_type').notNull().unique(),
    alertTypeId: integer('alert_type_id'),
    label: text('label').notNull(),
    severity: text('severity').notNull(),
    protocolSteps: jsonb('protocol_steps')
      .notNull()
      .default(sql`'[]'::jsonb`),
    responseTargetMinutes: integer('response_target_minutes').notNull(),
    isDefaultPending: boolean('is_default_pending').notNull().default(false),
    updatedByUserId: uuid('updated_by_user_id').references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check('alert_catalog_severity_check', sql`${t.severity} IN ('critica', 'relevante', 'ordinaria')`),
    check('alert_catalog_target_check', sql`${t.responseTargetMinutes} > 0`),
  ],
);

// Recibos idempotentes de acciones humanas (ver R4/R6 de #10): una fila por
// (incidencia, actor, clave). Guarda el resultado original para reenvíos y el
// estado de sincronización cuando no hay trabajo ejecutable.
export const incidentActionReceipts = pgTable(
  'incident_action_receipts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    incidentId: uuid('incident_id')
      .notNull()
      .references(() => incidents.id, { onDelete: 'cascade' }),
    actorUserId: uuid('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    idempotencyKey: uuid('idempotency_key').notNull(),
    action: text('action').notNull(),
    contentHash: text('content_hash').notNull(),
    expectedStatus: text('expected_status'),
    resultStatus: integer('result_status'),
    resultBody: jsonb('result_body'),
    syncStatus: text('sync_status'),
    syncReason: text('sync_reason'),
    occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique('incident_action_receipts_actor_key_unique').on(t.incidentId, t.actorUserId, t.idempotencyKey),
    index('incident_action_receipts_incident_occurred_idx').on(t.incidentId, t.occurredAt),
  ],
);

// Outbox durable hacia Tive (ver R9–R11 de #10): un trabajo por recibo como
// máximo, objetivo restringido a 1|2, reintentos con backoff y reclamación
// recuperable. `superseded` retira objetivos anteriores sin borrar historial.
export const incidentTiveOutbox = pgTable(
  'incident_tive_outbox',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    receiptId: uuid('receipt_id')
      .notNull()
      .unique()
      .references(() => incidentActionReceipts.id, { onDelete: 'cascade' }),
    incidentId: uuid('incident_id')
      .notNull()
      .references(() => incidents.id, { onDelete: 'cascade' }),
    shipmentId: text('shipment_id').notNull(),
    alertId: text('alert_id').notNull(),
    targetStatus: integer('target_status').notNull(),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    state: text('state').notNull().default('pending'),
    claimedBy: text('claimed_by'),
    claimedAt: timestamp('claimed_at', { withTimezone: true, mode: 'date' }),
    lastErrorCode: text('last_error_code'),
    syncedAt: timestamp('synced_at', { withTimezone: true, mode: 'date' }),
    requeuedFromJobId: uuid('requeued_from_job_id'),
    seq: bigserial('seq', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check('incident_tive_outbox_target_check', sql`${t.targetStatus} IN (1, 2)`),
    check(
      'incident_tive_outbox_state_check',
      sql`${t.state} IN ('pending', 'retrying', 'synced', 'failed', 'superseded')`,
    ),
    index('incident_tive_outbox_eligible_idx').on(t.state, t.nextAttemptAt),
    index('incident_tive_outbox_incident_created_idx').on(t.incidentId, t.createdAt),
  ],
);

// Registro de altas para avisos audibles (#13): una fila por incidencia creada,
// escrita por trigger en la misma transacción. `seq` lo asigna el contador
// (bloqueado hasta el commit) para no exponer huecos entre transacciones.
export const incidentAudioArrivals = pgTable('incident_audio_arrivals', {
  seq: bigint('seq', { mode: 'number' }).primaryKey(),
  incidentId: uuid('incident_id')
    .notNull()
    .unique()
    .references(() => incidents.id, { onDelete: 'cascade' }),
  recordedAt: timestamp('recorded_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});

export const incidentAudioArrivalCounter = pgTable('incident_audio_arrival_counter', {
  id: integer('id').primaryKey(),
  nextSeq: bigint('next_seq', { mode: 'number' }).notNull(),
});

// Cursores de conciliación (ver R10).
export const syncCheckpoints = pgTable('sync_checkpoints', {
  key: text('key').primaryKey(),
  cursorAt: timestamp('cursor_at', { withTimezone: true, mode: 'date' }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  note: text('note'),
});

// Instantánea de envíos activos por cuenta para #8 (una fila por cuenta, R10).
export const reconciliationActiveShipmentContext = pgTable('reconciliation_active_shipment_context', {
  accountId: text('account_id').primaryKey(),
  observedAt: timestamp('observed_at', { withTimezone: true, mode: 'date' }).notNull(),
  snapshot: jsonb('snapshot').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});

// Auditoría de acciones administrativas (ver R6 de #9): la escribe #9,
// la reutiliza #7 para la conciliación manual.
export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    actorUserId: uuid('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    action: text('action').notNull(),
    targetId: text('target_id'),
    detail: jsonb('detail'),
    occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('audit_log_actor_occurred_idx').on(t.actorUserId, t.occurredAt),
    index('audit_log_occurred_id_idx').on(t.occurredAt, t.id),
  ],
);
