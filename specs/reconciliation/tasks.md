---
feature: "reconciliation"
status: draft
tags: [harness, spec]
---

# Tareas — [[reconciliation]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

## R1 — Exclusión mutua con advisory lock de Postgres y `ReconciliationTrigger`

- [ ] (1) Escribir test de integración que falla para R1 (`pg_try_advisory_lock` impide dos rondas simultáneas, devuelve `'busy'` y libera al terminar)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Recuperación de envíos activos (o envío puntual) y ventana `(checkpoint − 30 min)`

- [ ] (1) Escribir test unitario que falla para R2 (transporte falso de #5, envíos activos y alcance puntual, ventana con solape de 30 min)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Consulta final al completarse un envío

- [ ] (1) Escribir test unitario que falla para R3 (envío pasa a `Completed`, ejecuta consulta final y marca cierre de conciliación)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Normalización REST, `source = 'api'` en lecturas/alertas, cero duplicados y cruce con #4

- [ ] (1) Escribir test de integración que falla para R4 (mismo evento por webhook y API no duplica `readings`/`alerts`/`incidents`, `is_closed` desde `reasons`, registro de discrepancia de IDs)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Conteo de recuperados, checkpoint por envío y tope de fallos consecutivos

- [ ] (1) Escribir test unitario y de integración que falla para R5 (envíos sanos avanzan aunque uno falle; tope `RECONCILIATION_MAX_SHIPMENT_FAILURES` aparta envío fallido)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Bucle automático cada 15 min (sin ronda inmediata al arrancar) y `loadReconciliationConfig`

- [ ] (1) Escribir test unitario que falla para R6 (`RECONCILIATION_*`, `CONFIG_ENV_VARS`, `.env.example`, bucle con reloj falso y parada limpia)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Disparo manual asíncrono `POST /api/reconciliation/run` (`202`) y `GET /api/reconciliation/status` (`admin` + `audit_log`)

- [ ] (1) Escribir test HTTP y de integración que falla para R7 (`admin` `202` inmediato + `audit_log`, `status` con `incidentsAffected` y `parkedShipments`, `409` en curso, `401` anónimo, `403` `monitorista`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — UI «Administración → Conciliación» en `apps/web/`

- [ ] (1) Escribir test Playwright que falla para R8 (métricas en hora de México, «Conciliar ahora» con `202` y sondeo, oculto para no-admin)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Arquitectura Clean Architecture, compatibilidad con #3/#6 e higiene de secretos

- [ ] (1) Escribir test que falla para R9 (capas limpias en `reconciliation/`, `architecture.test.ts` y ausencia de secretos)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Instantánea persistida de envíos activos e intervalos de reporte

- [ ] (1) Escribir pruebas rojas con Postgres, reloj y transporte falso de #5. Cubrir ausencia inicial, lista vacía, lista multipágina compartida con R2, ronda puntual sin ampliar la recuperación, deduplicación de dispositivos, intervalo omitido o inválido, error de una consulta individual, y fallo de paginación que conserva la fila y hora previas. Comprobar que todas las llamadas pasan por el limitador de #5.
- [ ] (2) Crear la migración, refrescar la proyección en cada ronda admitida, guardar la hora y las asociaciones y conectar el lector local para #8.
- [ ] (3) Refactorizar el mapeo y verificar publicación atómica, conservación de la referencia de asociación, reinicio al confirmar una desvinculación y regresión del alcance de checkpoints.
