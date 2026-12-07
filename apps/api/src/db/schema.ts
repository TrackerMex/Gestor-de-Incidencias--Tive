import { bigserial, pgTable, uuid } from 'drizzle-orm/pg-core';

// Esquema Drizzle de #2 (tablas, columnas, constraints e índices). Cada
// commit de la feature extiende estas definiciones y regenera la migración
// con `drizzle-kit generate`; nunca se edita el SQL a mano.

// Cola cruda de eventos de Tive (ver R4/R5).
export const tiveEventsRaw = pgTable('tive_events_raw', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
});

// Lecturas de telemetría normalizadas (ver R6).
export const readings = pgTable('readings', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
});

// Alertas normalizadas (ver R7).
export const alerts = pgTable('alerts', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
});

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
