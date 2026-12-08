# review: analytics
Fecha: 2026-12-08
Veredicto: APROBADO

## Checklist C2 — Estado coherente
- [x] Solo 1 feature `in_progress` (`analytics` id 15 en `feature_list.json`)
- [x] `progress/current.md` actualizado

## Checklist C3 — Arquitectura
- [x] `apps/api/src/analytics/domain/` sin imports de `hono`, `pg`, `drizzle` ni `infrastructure/`
- [x] Puerto `AnalyticsRepository` en `domain/` es una interfaz pura
- [x] `application/get-analytics.use-case.ts` (`GetAnalytics`) depende únicamente de `AnalyticsRepository`
- [x] `infrastructure/` (`DrizzleAnalyticsRepository`, `analytics.routes.ts`) sin lógica de negocio de dominio; reutiliza `simulationSqlPredicate` (`apps/api/src/simulation/domain/simulation.ts`) y `severitySqlPredicate` (`apps/api/src/alert-catalog/domain/alert-catalog-severity-sql.ts`) sin duplicarlos y sin migración nueva (reutiliza los índices de `0012_dashboard-filters-indexes.sql`)

## Checklist C4 — TDD
- [x] Cada `R1`–`R10` tiene al menos un test que lo nombra (`analytics-config.test.ts::R5`, `analytics-period.test.ts::R1`, `get-analytics.use-case.test.ts::R1`, `analytics.routes.test.ts::R1`, `analytics-mount.integration.test.ts::R1`, `analytics-module.test.ts::R10`, `drizzle-analytics-repository.integration.test.ts::R2/R3/R4/R5/R6/R7`, `analytics.spec.ts::R8`, `analytics-a11y.spec.ts::R9`)
- [x] Historial de commits `main..HEAD` incremental (`0f08407`, `3f054c9`, `eeb786c`, `49bdbe3`, `dd2f23d`, `40f2a08`, `d26ca27`)

## Checklist C5 — Trazabilidad
- [x] `specs/analytics/traceability.md` sin filas `"pendiente"` (`R1`–`R10` completas con hashes existentes en `git log main..HEAD`)
- [x] Commits siguen la convención con R-ids

## Checklist C6 — Spec aprobada
- [x] `specs/analytics/requirements.md` con `status: approved` y `- [x] Aprobado por humano (fecha: 2026-12-07)`

## Checklist C7 — Sin código huérfano
- [x] N/A — esta feature no reemplaza nada existente

## Verificación independiente de requisitos
- **R1 (endpoint público, periodos y rango libre)**: `GET /api/analytics` montado sin `requireAuth`, `Cache-Control: no-store`, sin observaciones/notas/operadores/audit_log/secretos; soporta `today`, `7d` (defecto), `30d` y rango libre `from`/`to` hasta `90` días en `America/Mexico_City`, devolviendo `400 { code: 'invalid_request' }` ante entradas inválidas.
- **R2 (KPIs y atención de #10)**: `meanAttentionMinutes` y `attentionRateWithinTarget` calculados en SQL desde `incident_events` (`kind IN ('attended', 'resolved')`) y metas de `alert_catalog` (defecto `10`), devolviendo `null` («sin datos») cuando no hay eventos ni incidencias `open` vencidas; `repeatDeviceCount` cuenta dispositivos distintos.
- **R3–R7 (agregados SQL, serie horaria MX con DST y configuración)**: `generate_series` por hora UTC con etiquetas `America/Mexico_City` (`mxHourLabel`, 168 puntos en 7d y 720 en 30d, preservando cubos en días de 23 h / 25 h); `topDevices` limitado a `10`; `repeatDevices` con `ANALYTICS_REPEAT_THRESHOLD=3` configurable vía `loadAnalyticsConfig` y documentado en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`. Consultas parametrizadas con Drizzle `sql`.
- **R8–R9 (interfaz pública y accesibilidad)**: `apps/web/src/pages/Analytics.svelte` muestra selector de periodo, rango libre, 4 KPIs («sin datos»), gráfica uPlot («Hora (Hora de México)») y tablas sin sesión y sin `{@html` en `apps/web/src`.

## Observaciones
Sin observaciones bloqueantes.

## Output de ./init.sh
```
Comando: ./init.sh (sin argumentos, en .worktrees/impl-analytics/)
Código de salida: 0 (Duration: 3m34s)
Tests: ✅ Tests pasados (209 s)
  - apps/api integration: 164/164 pass (suites 78, fail 0, skipped 0)
  - root integration: 4/4 pass (suites 2, fail 0, skipped 0)
  - Playwright E2E: 66 passed (2.8m)
Typecheck: ✅ Typecheck sin errores (tsc --noEmit + svelte-check found 0 errors and 0 warnings)
```
