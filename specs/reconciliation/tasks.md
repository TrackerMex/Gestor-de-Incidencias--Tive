---
feature: "reconciliation"
status: draft
tags: [harness, spec]
---

# Tareas — [[reconciliation]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

## R1 — Exclusión mutua con advisory lock de Postgres

- [ ] (1) Escribir test de integración que falla para R1 (`pg_try_advisory_lock` impide dos rondas simultáneas y libera al terminar)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Recuperación de envíos activos y ventana `(checkpoint − 30 min)`

- [ ] (1) Escribir test unitario que falla para R2 (transporte falso de #5, envíos activos, ventana con solape de 30 min)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Consulta final al completarse un envío

- [ ] (1) Escribir test unitario que falla para R3 (envío pasa a `Completed`, ejecuta consulta final y marca cierre de conciliación)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Normalización REST, `source = 'api'` y cero duplicados con webhook

- [ ] (1) Escribir test de integración que falla para R4 (mismo evento por webhook y API no duplica `readings`/`alerts`/`incidents`, `is_closed` desde `reasons`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Conteo de recuperados y avance condicional del checkpoint ante errores parciales

- [ ] (1) Escribir test unitario y de integración que falla para R5 (conteo exacto de insertados; fallo parcial no avanza checkpoint)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Bucle automático cada 15 min y `loadReconciliationConfig`

- [ ] (1) Escribir test unitario que falla para R6 (`RECONCILIATION_*`, `CONFIG_ENV_VARS`, `.env.example`, bucle con reloj falso y parada limpia)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Disparo manual `POST /api/reconciliation/run` y `GET /api/reconciliation/status` (`admin` + `audit_log`)

- [ ] (1) Escribir test HTTP y de integración que falla para R7 (`admin` 200 y `audit_log`, `409` en curso, `401` anónimo, `403` `monitorista`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — UI «Administración → Conciliación» en `apps/web/`

- [ ] (1) Escribir test Playwright que falla para R8 (métricas en hora de México, «Conciliar ahora», oculto para no-admin)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Arquitectura Clean Architecture, compatibilidad con #3/#6 e higiene de secretos

- [ ] (1) Escribir test que falla para R9 (capas limpias en `reconciliation/`, `architecture.test.ts` y ausencia de secretos)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
