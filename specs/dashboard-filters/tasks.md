---
feature: "dashboard-filters"
status: draft
tags: [harness, spec]
---

# Tareas — [[dashboard-filters]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden.

## R1 — Filtros combinables, búsqueda y vistas en `GET /api/dashboard/incidents`

- [ ] (1) Escribir test HTTP y de integración que falla para R1 (combinación de filtros, `q`, `view`, `mine` por último `attended`/`resolved` y 401 sin sesión, cursor ligado al filtro)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — KPIs públicos en `GET /api/dashboard/kpis` coherentes con filtros

- [ ] (1) Escribir test de integración que falla para R2 (`openCount` incluyendo `in_progress`, críticas/sin atender, relevantes, ordinarias, más antigua vs meta #12, `resolvedInShiftCount`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Chips de vistas, barra de filtros, URL compartible e Histórico en `apps/web/`

- [ ] (1) Escribir test Playwright que falla para R3 (sincronización con URL, chips, búsqueda, Histórico y actualización de KPIs)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — Exportación `.xlsx` en `GET /api/incidents/export` protegida por sesión (`monitorista`/`admin`)

- [ ] (1) Escribir test HTTP que falla para R4 (`200` `.xlsx` con las 13 columnas y fechas en hora de México para `monitorista`/`admin`, `401` anónimo, `403` sin permiso)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — Límite `EXPORT_MAX_ROWS` y prevención de inyección de fórmulas en Excel

- [ ] (1) Escribir test unitario que falla para R5 (tope `EXPORT_MAX_ROWS`, `loadDashboardExportConfig` y escape de `=`, `+`, `-`, `@`, `\t`, `\r`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Auditoría persistente de exportaciones en `audit_log`

- [ ] (1) Escribir test de integración que falla para R6 (fila en `audit_log` con `incidents:export`, actor, filtros y `rowCount`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Consultas SQL agregadas e índices compartidos en `incidents`

- [ ] (1) Escribir test de integración que falla para R7 (migración con `CREATE INDEX IF NOT EXISTS` en `pg_indexes` y paginación estable con filtros)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Botón «Exportar Excel» y visibilidad condicional en `apps/web/`

- [ ] (1) Escribir test Playwright que falla para R8 (descarga con sesión desde `/api/incidents/export`, oculto/bloqueado sin sesión, sin observaciones públicas)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Accesibilidad por teclado y responsive (`360 px`)

- [ ] (1) Escribir test Playwright que falla para R9 (navegación por teclado, foco visible y sin scroll horizontal en 360 px)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — Arquitectura Clean Architecture y permiso `incidents:export`

- [ ] (1) Escribir test que falla para R10 (capas limpias, `architecture.test.ts` y permiso `incidents:export` en `monitorista` y `admin`)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
