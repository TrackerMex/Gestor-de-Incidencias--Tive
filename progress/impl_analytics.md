# impl: analytics
Fecha: 2026-12-08
Rama: TIV-15-analytics (worktree .worktrees/impl-analytics)

## Archivos creados
- apps/api/src/config/analytics-config.test.ts — `loadAnalyticsConfig` defecto 3, personalizado, inválidos y registro (R5)
- apps/api/src/analytics/domain/analytics-types.ts — tipos del resumen (periodos, KPIs, byType/bySeverity, hourly, rankings)
- apps/api/src/analytics/domain/analytics-errors.ts — `InvalidAnalyticsInputError` (R1)
- apps/api/src/analytics/domain/analytics-repository.ts — puerto `AnalyticsRepository`
- apps/api/src/analytics/domain/analytics-period.ts — límites MX (midnights iterativos DST, +`mxHourLabel`) y validación de rango 90 días (R1, R4)
- apps/api/src/analytics/domain/analytics-period.test.ts — today/7d/30d, cruce de medianoche UTC/MX, DST 23 h/25 h 2021, rango libre y 400s (R1)
- apps/api/src/analytics/application/get-analytics.use-case.ts — `GetAnalytics` valida y delega (R1)
- apps/api/src/analytics/application/get-analytics.use-case.test.ts — delegación con rango MX y rechazos (R1)
- apps/api/src/analytics/analytics-module.test.ts — presencia del módulo (R10)
- apps/api/src/analytics/infrastructure/drizzle-analytics-repository.ts — agregados SQL (KPIs, byType, bySeverity, top/repeat, hourly) con `simulationSqlPredicate` y `severitySqlPredicate` compartidos (R2–R7)
- apps/api/src/analytics/infrastructure/drizzle-analytics-repository.integration.test.ts — KPIs/«sin datos», tipos+severidad, exclusión sims, índices #14, serie 24 cubos + DST (R2, R3, R4, R6, R7)
- apps/api/src/analytics/infrastructure/analytics.routes.ts — `GET /api/analytics` público + stub 503 (R1)
- apps/api/src/analytics/infrastructure/analytics.routes.test.ts — 200 sin secretos, 400s, rango libre, 503 sin detalles (R1)
- apps/api/src/analytics/infrastructure/analytics-mount.integration.test.ts — montaje real en `createApp` y 503 sin deps (R1)
- apps/web/src/pages/Analytics.svelte — periodos Hoy/7d/30d + rango Desde/Hasta MX, 4 KPIs («sin datos»), uPlot horaria («Hora de México»), tablas tipo/severidad/top10/reincidentes, estados Cargando/Sin incidencias/error (R8)
- apps/web/tests/analytics.spec.ts — periodos+KPIs+gráficas, «sin datos» y error/reintento sin sesión (R8)
- apps/web/tests/analytics-a11y.spec.ts — teclado, 360 px sin scroll, sin datos privados (R9)

## Archivos modificados
- apps/api/src/config/config.ts — `loadAnalyticsConfig` + `ANALYTICS_REPEAT_THRESHOLD` en `CONFIG_ENV_VARS` (R5)
- apps/api/src/app.ts — monta `/api/analytics` (real o stub 503) independiente del resto (R1)
- apps/api/src/main.ts — cablea `analytics` con `dashboardDb` y umbral de env (R1, R5)
- apps/web/src/lib/api.ts — tipos `AnalyticsSummary` + `getAnalytics` (R8)
- apps/web/src/App.svelte — ruta `/analytics` + nav de pie «Monitoreo/Analítica» (fuera de cabecera para no alterar el orden de tab de #11/#13) (R8)
- .env.example + docs/conventions.md — `ANALYTICS_REPEAT_THRESHOLD` documentada (R5)
- specs/analytics/traceability.md — filas R1–R10 sin pendientes

## Requisitos cubiertos
- R1: `analytics-period.test.ts::R1` + `get-analytics.use-case.test.ts::R1` + `analytics.routes.test.ts::R1` + `analytics-mount.integration.test.ts::R1`, C2 `3f054c9` + C5 `dd2f23d`
- R2: `drizzle-analytics-repository.integration.test.ts::R2`, C3 `eeb786c`
- R3: `drizzle-analytics-repository.integration.test.ts::R3`, C3 `eeb786c`
- R4: `drizzle-analytics-repository.integration.test.ts::R4`, C4 `49bdbe3`
- R5: `analytics-config.test.ts::R5` + integración `::R5` (umbral en rankings y `repeatDeviceCount`), C1 `0f08407` + C3 `eeb786c`
- R6: `drizzle-analytics-repository.integration.test.ts::R6`, C3 `eeb786c`
- R7: `drizzle-analytics-repository.integration.test.ts::R7`, C3 `eeb786c`
- R8: `analytics.spec.ts::R8`, C6 `40f2a08`
- R9: `analytics-a11y.spec.ts::R9`, C6 `40f2a08`
- R10: `analytics-module.test.ts::R10` + `architecture.test.ts` (verde), C2 `3f054c9`

## Decisiones de diseño
- Ventanas medio-abiertas `[from, to)` con límites a medianoche MX: today=24, 7d=168, 30d=720 cubos UTC exactos; etiquetas MX vía `Intl` (días DST etiquetan con salto/repetición sin colisionar cubos, según design).
- Base CTE común con lateral de alerta (patrón #14) + `simulationSqlPredicate` de `simulation/` y `severitySqlPredicate` de `alert-catalog/`: reutilización sin duplicar; sin migración nueva (reutiliza índices 0012 de #14).
- Tasa: denominador = atendidas/resueltas ∪ open vencidas (`status='open'`, literal de spec); meta = catálogo o defecto 10 (= `DEFAULT_CATALOG_ENTRY`); `GREATEST(...,0)` acota; `null`→«sin datos».
- Top 10 y reincidentes agrupados por (device, tipo); `repeatDeviceCount` = dispositivos distintos de los grupos ≥ umbral.
- Nav de Analítica en el pie (no en cabecera): dos botones extra en cabecera rompían el test r12 de #11 (10 tabs hasta «Abiertas»); el chip «Todas» no se reutilizó por colisión de subcadena con el modo de audio de #13.
- Tests web con fechas relativas a `Date.now()`: inmunes al reloj (los periodos fijos dependen de hoy).

## Verificación de la entrega
```
./init.sh → ✅ Todo verde. Listo para trabajar. (typecheck tsc + svelte-check 0/0)
API unitarios: 400 pass / 0 fail
Playwright dirigido (R8+R9): 4 pass
R12/R11/R7/audible (regresión tab/nombres): 24 pass en subset previo al init.sh final
```

## Notas para el reviewer
- R2 interpreta «en status = open» literalmente para vencidas (las `in_progress` sin atender no penalizan; decisión documentada).
- `byType` incluye grupo «Sin tipo» si hay incidencias sin alerta; `bySeverity` no cuenta nulos (igual que la regla de display de #12/#14).
- El 403 no aplica: la analítica es pública por decisión vinculante; el test R1 verifica ausencia de sesión y de secretos en la respuesta.
