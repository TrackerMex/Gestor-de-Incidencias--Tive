---
feature: "data-model"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[data-model]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden. Los tests de
> integración (`*.integration.test.ts`) van a `pnpm test:integration` con el
> Postgres de Compose levantado (R13 de #1); los unitarios van a `pnpm test`
> sin base de datos.

## R1 — Migraciones crean las 7 tablas desde una base vacía

- [ ] (1) Escribir test que falla para R1 (base scratch vacía sin las tablas)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Diario de migraciones íntegro con su SQL

- [ ] (1) Escribir test que falla para R2 (diario sin su SQL o viceversa)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Reejecutar la migración no cambia el esquema y sale 0

- [ ] (1) Escribir test que falla para R3
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — `tive_events_raw` con `receipt_id` único y ciclo pending → processing → done/error

- [ ] (1) Escribir test que falla para R4 (sin `receipt_id`, sin defecto `webhook`, doble `receipt_id` duplica)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Payload con campos desconocidos se guarda íntegro

- [ ] (1) Escribir test que falla para R5
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — `readings` únicas por (device_id, entry_time), doble INSERT deja 1 fila y 0 afectadas

- [ ] (1) Escribir test que falla para R6
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — `alerts` únicas por (alert_id, is_closed), apertura y cierre conviven

- [ ] (1) Escribir test que falla para R7 (misma fase duplica, `is_closed` sin derivar de `reasons`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Incidencias (una por alerta, índice parcial), eventos en cascada, nulabilidades fijadas

- [ ] (1) Escribir test que falla para R8 (segunda incidencia con el mismo `alert_id`, `device_id` nulo aceptado)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — `users` con id uuid, roles admin|monitorista, email único por lower()

- [ ] (1) Escribir test que falla para R9 (sin PK uuid, email duplicado con distinta capitalización aceptado)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — `sync_checkpoints` clave-valor con cursor

- [ ] (1) Escribir test que falla para R10
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R11 — Índices por device_id, shipment_id y fecha (+ parcial de incidencias, sin GIN)

- [ ] (1) Escribir test que falla para R11
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R12 — Todas las fechas en timestamptz

- [ ] (1) Escribir test que falla para R12
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R13 — Drizzle fijado con versiones exactas y script `db:migrate`, sin variables nuevas

- [ ] (1) Escribir test que falla para R13
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R14 — Esquema y cliente fijos en `apps/api/src/db/`, test de presencia

- [ ] (1) Escribir test que falla para R14 (falta `schema.ts` o `client.ts`, o `domain/` los importa)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
