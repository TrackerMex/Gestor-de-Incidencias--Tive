---
feature: "analytics"
status: draft
tags: [harness, spec]
---

# Diseño — [[analytics]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.

## Decisiones técnicas

- **Módulo `apps/api/src/analytics/` en Clean Architecture (`domain/` → `application/` → `infrastructure/`)**:
  - `domain/`: tipos (`AnalyticsPeriod`, `AnalyticsSummary`, `SeverityCounts`, `HourlyBucket`, `DeviceCount`, `RepeatDevice`), errores (`InvalidPeriodError`) y puerto `AnalyticsRepository`.
  - `application/`: caso de uso `GetAnalytics` que valida el periodo, calcula el rango `[from, to]` en `America/Mexico_City` y delega en `AnalyticsRepository`.
  - `infrastructure/`: `DrizzleAnalyticsRepository` con consultas SQL agregadas en Postgres y `analytics.routes.ts` (`GET /api/analytics`). → R1–R7, R10
- **Cálculo de límites de día y cubos horarios en `America/Mexico_City`**:
  Los límites de `today`, `7d` y `30d` se calculan en SQL/TypeScript sobre la zona IANA `America/Mexico_City` (`date_trunc('day', now() AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'America/Mexico_City'`). La serie horaria usa `generate_series(from_hour_utc, to_hour_utc, interval '1 hour')` y `LEFT JOIN` contra el `GROUP BY date_trunc('hour', opened_at)` para garantizar series continuas sin colisiones ni huecos en transiciones de horario de verano. → R1, R4
- **Atención y resolución desde #10 (`incident_events`) y meta desde #12 (`alert_catalog`)**:
  Un CTE/subconsulta calcula por incidencia `MIN(occurred_at) FILTER (WHERE kind IN ('attended', 'resolved'))` como primer instante humano de atención (`GREATEST(EXTRACT(EPOCH FROM (first_human_at - opened_at)) / 60.0, 0)`). Se cruza con `alert_catalog` (con fallback a `relevante` y meta `10` min de #12) para `bySeverity` y `attentionRateWithinTarget`. Si el conteo de incidencias atendidas/resueltas es `0`, ambos KPIs devuelven `null`. → R2, R3
- **Exclusión de simulaciones aislada en el repositorio**:
  `DrizzleAnalyticsRepository` aplica un predicado dedicado (por defecto excluyendo `IsSimulation = true` en `alerts.raw` hasta que #4 confirme la bandera real) en todas las consultas agregadas. → R6
- **Migración Drizzle de índices en `apps/api/drizzle/`**:
  Añadir índices btree sobre `incidents(opened_at)` e `incidents(device_id, opened_at)` en `apps/api/src/db/schema.ts` y generar la migración correspondiente tras el rebase sobre `main`. → R7
- **Configuración `loadAnalyticsConfig(env)`**:
  Lee `ANALYTICS_REPEAT_THRESHOLD` (entero `>= 2`, por defecto `3`) en `apps/api/src/config/config.ts`, registrándolo en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md` sin alterar `loadConfig`. → R5
- **Vista «Analítica» en `apps/web/` (`Analitica.dc.html`)**:
  Página pública accesible desde la cabecera (`Analítica`), con selector `Hoy` / `7 días` / `30 días`, 4 tarjetas KPI (mostrando «sin datos» cuando `null`), gráficas uPlot/barras para evolución horaria («Hora de México»), tipo, severidad y listas Top 10 y reincidentes. Diseño responsive (360 px) y accesible por teclado. → R8, R9

## Archivos afectados

- `apps/api/src/db/schema.ts` y `apps/api/drizzle/` — índices `incidents(opened_at)` e `incidents(device_id, opened_at)` y migración Drizzle. **infrastructure**.
- `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` — `loadAnalyticsConfig` y `ANALYTICS_REPEAT_THRESHOLD`.
- `apps/api/src/analytics/domain/` — tipos, errores y puerto `AnalyticsRepository`. **domain**.
- `apps/api/src/analytics/application/` — `GetAnalytics` + tests unitarios. **application**.
- `apps/api/src/analytics/infrastructure/` — `DrizzleAnalyticsRepository`, `analytics.routes.ts` + tests HTTP y de integración contra Postgres. **infrastructure**.
- `apps/api/src/app.ts` y `apps/api/src/main.ts` — montaje público de `GET /api/analytics`.
- `apps/web/` — vista pública «Analítica» + tests Playwright.

## Alternativas descartadas

- **Agregar métricas en memoria de Node cargando todas las filas**: no escala y duplica lógica que Postgres resuelve en una consulta agregada indexada.
- **Usar `closed_at` del sensor para calcular tiempo de atención**: incumple la decisión vinculante de que el cierre del sensor no resuelve la incidencia.
- **Exigir sesión en `GET /api/analytics`**: incumple la decisión vinculante de que los datos del webhook y la analítica son públicos.
