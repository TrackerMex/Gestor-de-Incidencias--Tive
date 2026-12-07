---
feature: "event-worker"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[event-worker]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden. Unitarios con puertos
> falsos y fixtures JSON fijas; integración contra Postgres de Compose con
> base scratch derivada de `DATABASE_URL` (patrón de #2). Cada `describe`
> empieza por su R-id.

## R1 — Reclamar lote FIFO con SKIP LOCKED sin solapes

- [ ] (1) Escribir test que falla para R1 (dos reclamaciones concurrentes devuelven conjuntos disjuntos en orden de `id`; respeta el tope del lote)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Clasificar alerta / lectura / forma desconocida

- [ ] (1) Escribir test que falla para R2 (payload con `Alert` → alerta; con `DeviceId` sin `Alert` → lectura; sin ambos → `error` con código y cero escrituras)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Upsert de lecturas con mapeo de telemetría y fallback de fecha

- [ ] (1) Escribir test que falla para R3 (mapeo campo a campo, `EntryTimeEpoch` → `EntryTimeUtc` → `received_at`, fuera de orden correcto, doble inserción sin duplicar, precisión de ms)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Upsert de alertas por (alert_id, is_closed) con fallback de ocurrido

- [ ] (1) Escribir test que falla para R4 (apertura + cierre → dos filas; misma fase dos veces → una; cierre antes que apertura consistente; `RealDate` → `AlertDate` → `received_at`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Parser tolerante de fechas mezcladas

- [ ] (1) Escribir test que falla para R5 (epoch 13/10 dígitos, ISO con `Z`, con `+00:00`, sin zona = UTC, 7 decimales, `0001-01-01T00:00:00`; no parseable → `null` o fallback `received_at`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Abrir incidencia ante alerta nueva, sin reabrir ante tardías ni duplicar

- [ ] (1) Escribir test que falla para R6 (apertura crea `opened_at` + evento `opened`; apertura tardía corrige `opened_at` al menor y solo añade `opened` si no existe; reproceso sin cambios)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Cierre fija closed_at con evento, sin resolver y sin limpiar tardíos

- [ ] (1) Escribir test que falla para R7 (cierre fija `closed_at` + evento `closed` sin tocar `status`; cierre-antes-que-apertura consistente; apertura tardía no limpia `closed_at`; reproceso sin cambios)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Permanentes a error directo; transitorios con reintentos y tope

- [ ] (1) Escribir test que falla para R8 (éxito → `done`; validación permanente → `error` directo; transitorio → `pending` con `attempts + 1` y a `error` al superar el umbral; veneno no aborta el lote)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Reprocesar dos veces no duplica nada

- [ ] (1) Escribir test que falla para R9 (mismo lote procesado dos veces: conteos idénticos en las 5 tablas)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Arranque con processing pendientes los devuelve a pending

- [ ] (1) Escribir test que falla para R10 (filas en `processing` → `pending` conservando `attempts` antes del primer ciclo)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R11 — Ciclo acotado con conteos y bucle siempre activo hasta parada

- [ ] (1) Escribir test que falla para R11 (lote respeta el tope FIFO y devuelve `{claimed, done, errored}`; bucle con reloj falso ejecuta al arrancar y cada intervalo hasta `stop`; apagado con `WORKER_ENABLED=false` no arranca el bucle)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R12 — Desconocidos ignorados, faltantes a null, raw íntegro

- [ ] (1) Escribir test que falla para R12 (claves inventadas y `null`s: columnas nulas, nada en columnas no mapeadas, `raw` deep-equal al payload)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R13 — Módulos processing/ e incidents/ con capas limpias

- [ ] (1) Escribir test que falla para R13 (presencia de `domain/`, `application/` e `infrastructure/` en ambos módulos, y ningún import prohibido en `domain/` ni `application/`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
