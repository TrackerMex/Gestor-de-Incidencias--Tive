---
feature: "analytics"
status: draft
tags: [harness, spec]
---

# Tareas — [[analytics]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

## R1 — Endpoint público `GET /api/analytics`, periodos fijos y rango libre en `America/Mexico_City`

- [ ] (1) Escribir test HTTP y de integración que falla para R1 (`today`/`7d`/`30d` y rango libre `from`/`to` máx. 90 días en hora de México, `400` inválido, sin sesión ni datos privados)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — KPIs del periodo, tiempo de atención y tasa con vencidas sin atender

- [ ] (1) Escribir test de integración que falla para R2 (cálculo desde `attended`/`resolved`, incidencias `open` vencidas fuera de meta, `repeatDeviceCount` distinto, y `null` sin datos)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Distribución por tipo de alerta y por severidad (regla única de #12)

- [ ] (1) Escribir test de integración que falla para R3 (`byType` ordenado y `bySeverity` usando la regla única de #12)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Evolución por hora en `America/Mexico_City` y cambios de horario

- [ ] (1) Escribir test de integración que falla para R4 (serie continua con ceros y prueba sobre transición de horario 23 h / 25 h)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Top 10 de dispositivos y reincidentes (`ANALYTICS_REPEAT_THRESHOLD`)

- [ ] (1) Escribir test unitario y de integración que falla para R5 (`topDevices` máx. 10, `repeatDevices` `>= umbral` mismo tipo, `loadAnalyticsConfig`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Exclusión de simulaciones con regla compartida

- [ ] (1) Escribir test de integración que falla para R6 (filas marcadas como simulación excluidas de KPIs, series y rankings)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Consultas SQL agregadas reutilizando índices de #14

- [ ] (1) Escribir test de integración que falla para R7 (consultas agregadas sobre índices de #14 / `IF NOT EXISTS`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Vista pública «Analítica» en `apps/web/`

- [ ] (1) Escribir test Playwright que falla para R8 (selector de periodo y rango libre, KPIs, «sin datos», gráficas en hora de México y estados vacío/error)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Accesibilidad, responsive (`360 px`) y ausencia de datos privados en UI

- [ ] (1) Escribir test Playwright que falla para R9 (navegación por teclado, sin scroll horizontal en 360 px, sin observaciones ni controles de sesión)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Arquitectura Clean Architecture en `apps/api/src/analytics/`

- [ ] (1) Escribir test que falla para R10 (capas limpias en `analytics/`, `architecture.test.ts` e higiene)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
