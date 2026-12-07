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
  - `domain/`: tipos (`AnalyticsPeriod`, `AnalyticsRange`, `AnalyticsSummary`, `SeverityCounts`, `HourlyBucket`, `DeviceCount`, `RepeatDevice`), errores (`InvalidPeriodError`, `InvalidDateRangeError`) y puerto `AnalyticsRepository`.
  - `application/`: caso de uso `GetAnalytics` que valida `period` o el par `from`/`to` (máx. 90 días), calcula los límites en `America/Mexico_City` y delega en `AnalyticsRepository`.
  - `infrastructure/`: `DrizzleAnalyticsRepository` con consultas SQL agregadas en Postgres y `analytics.routes.ts` (`GET /api/analytics`). → R1–R7, R10
- **Cálculo de límites de día y cubos horarios en `America/Mexico_City`**:
  Los límites de `today`, `7d`, `30d` y rango libre `from`/`to` se evalúan en `America/Mexico_City`. La serie horaria usa `generate_series(from_hour_utc, to_hour_utc, interval '1 hour')` y `LEFT JOIN` contra el `GROUP BY date_trunc('hour', opened_at)` para garantizar series continuas sin colisiones ni huecos en transiciones de horario de verano. → R1, R4
- **Atención, tasa con vencidas sin atender y severidad única de #12**:
  Un CTE calcula por incidencia `MIN(occurred_at) FILTER (WHERE kind IN ('attended', 'resolved'))` como primer instante humano de atención (`GREATEST(EXTRACT(EPOCH FROM (first_human_at - opened_at)) / 60.0, 0)`). Se cruza con la regla única de severidad/meta de #12 (catálogo + campo personalizado + defecto `relevante` / `10` min). La tasa de atención incluye en el denominador las incidencias atendidas/resueltas **y** las `open` sin atender cuya meta ya venció (`now - opened_at > response_target_minutes`, contadas como fuera de meta). → R2, R3
- **Regla única de simulación e índices compartidos con #14**:
  `DrizzleAnalyticsRepository` reutiliza la misma expresión/función compartida de exclusión de simulaciones que #14 y #13, y reutiliza los índices `incidents(opened_at)` e `incidents(device_id, opened_at)` creados por la migración de #14 (sin duplicar migración en #15). → R6, R7
- **Configuración `loadAnalyticsConfig(env)`**:
  Lee `ANALYTICS_REPEAT_THRESHOLD` (entero `>= 2`, por defecto `3`) en `apps/api/src/config/config.ts`, registrándolo en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md` sin alterar `loadConfig`. → R5
- **Vista «Analítica» en `apps/web/` (`Analitica.dc.html`)**:
  Página pública accesible desde la cabecera (`Analítica`), con selector `Hoy` / `7 días` / `30 días` / rango libre `Desde`–`Hasta`, 4 tarjetas KPI (mostrando «sin datos» cuando `null`), gráficas uPlot/barras para evolución horaria («Hora de México»), tipo, severidad y listas Top 10 y reincidentes. Responsive en `360 px` y accesible por teclado. → R8, R9

## Archivos afectados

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
- **Duplicar en #15 la migración de índices de `incidents` de #14**: provocaría conflicto o duplicación; #14 crea los índices con `IF NOT EXISTS` y #15 los reutiliza.
