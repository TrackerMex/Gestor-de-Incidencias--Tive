---
feature: "analytics"
status: draft
tags: [harness, spec]
---

# Requisitos — [[analytics]]

> Feature #15 · issue TIV-15 · prioridad P3.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas, [[../../docs/architecture|architecture]]
> para las reglas de arquitectura, [[../../docs/design/maqueta|maqueta]] (`Analitica.dc.html`)
> para la referencia visual, y [[../alert-catalog/requirements|alert-catalog]] (#12) /
> [[../alert-status-sync/requirements|alert-status-sync]] (#10) para severidad y atención.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Gráficas por tipo, hora, severidad, top 10 y reincidentes | R3, R4, R5, R8 |
| Rango de fechas configurable y horas en zona de México | R1, R4, R8 |
| Tasa de atención a partir de los cambios de estado de #10 | R2 |
| (Exclusión de simulaciones, consultas agregadas e índices, accesibilidad y arquitectura) | R6, R7, R9, R10 |

## Requisitos funcionales

### API pública de analítica y cálculo de métricas

- **R1**: WHEN cualquier visitante (con o sin sesión) consulta `GET /api/analytics?period=today|7d|30d` (por defecto `7d`), THE SYSTEM SHALL responder `200` JSON sin exigir sesión ni exponer observaciones, notas de cierre, identidad de operadores, credenciales ni `audit_log`, calculando el intervalo `[from, to]` con límites de día en `America/Mexico_City` (`today`: desde las `00:00:00` locales de hoy hasta `to`; `7d`: últimos 7 días calendario locales incluido hoy; `30d`: últimos 30 días calendario locales incluido hoy), manejando correctamente cambios de horario (días de 23 h o 25 h); IF `period` tiene un valor distinto de `today`, `7d` o `30d`, THEN THE SYSTEM SHALL responder `400` (`invalid_request`). Verificable con tests HTTP y de integración contra Postgres en fechas con cambio de horario y cruce de medianoche UTC/México.
- **R2**: WHEN `GET /api/analytics` calcula los KPIs del periodo, THE SYSTEM SHALL devolver: `totalIncidents`, `meanAttentionMinutes` (promedio en minutos entre `incidents.opened_at` y el primer evento humano `kind IN ('attended', 'resolved')` de `incident_events` en #10, acotado `>= 0`), `attentionRateWithinTarget` (porcentaje de incidencias atendidas o resueltas cuyo tiempo de atención es `<= response_target_minutes` del catálogo de #12, o `10` min por defecto si el tipo aún no está en catálogo) y `repeatDeviceCount` (número de pares/dispositivos reincidentes según R5); IF ninguna incidencia del periodo tiene eventos `attended` ni `resolved` (#10 sin datos), THEN THE SYSTEM SHALL devolver `meanAttentionMinutes: null` y `attentionRateWithinTarget: null` para que la UI muestre «sin datos». Verificable con tests de integración contra Postgres con y sin eventos de #10.
- **R3**: WHEN `GET /api/analytics` agrega incidencias del periodo, THE SYSTEM SHALL devolver `byType` (array `{ alertType, label, count }` ordenado descendente por `count`) y `bySeverity` (conteos para `critica`, `relevante` y `ordinaria` resueltos contra `alert_catalog` de #12, usando `relevante` por defecto si el `alert_type` no está en catálogo y `0` cuando una severidad no tenga incidencias). Verificable con tests de integración contra Postgres.
- **R4**: WHEN `GET /api/analytics` calcula la evolución por hora del periodo, THE SYSTEM SHALL agrupar `incidents.opened_at` por hora en `America/Mexico_City` generando la serie continua completa (con `0` en las horas sin incidencias) mediante `generate_series` en instantes UTC convertidos a `America/Mexico_City`, garantizando que en un día con cambio de horario (23 h o 25 h) no se pierdan ni colisionen cubos horarios. Verificable con un test de integración contra Postgres sobre una transición de horario.
- **R5**: WHEN `GET /api/analytics` calcula los rankings de dispositivos del periodo, THE SYSTEM SHALL devolver `topDevices` (hasta `10` dispositivos con mayor total de incidencias en orden descendente) y `repeatDevices` (dispositivos con `>= ANALYTICS_REPEAT_THRESHOLD` incidencias del mismo `alert_type` en el periodo, por defecto `3`, configurable en `loadAnalyticsConfig(env)` de `apps/api/src/config/config.ts` y documentado en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`), incluyendo `deviceId`, `alertType`, `count` y `lastOpenedAt` en ISO UTC. Verificable con tests unitarios de config y de integración contra Postgres con umbral configurable.

### Exclusión de simulaciones y eficiencia SQL

- **R6**: WHEN `GET /api/analytics` consulta incidencias en Postgres, THE SYSTEM SHALL excluir las filas identificables como simulaciones o pruebas de Tive mediante un predicado explícito aislado en el repositorio (preparado para adaptarse en cuanto #4 confirme la marca exacta en el payload crudo, sin inventar campos obligatorios en el esquema), asegurando que las simulaciones no alteren KPIs, gráficas ni rankings. Verificable con un test de integración que siembra incidencias reales y marcadas como simulación y comprueba que solo cuentan las reales.
- **R7**: THE SYSTEM SHALL calcular todas las métricas de R2–R6 mediante consultas SQL agregadas en Postgres (`COUNT`, `AVG`, `FILTER`, `GROUP BY`, `HAVING`, `LIMIT 10`) sin cargar todas las incidencias del periodo en memoria de Node, y SHALL añadir una migración Drizzle propia en `apps/api/drizzle/` con índices btree sobre `incidents(opened_at)` e `incidents(device_id, opened_at)` para acelerar los filtros por periodo y agrupación por dispositivo. Verificable con un test de integración de migración e índices en `pg_indexes`.

### Interfaz pública en `apps/web/` y arquitectura

- **R8**: WHEN cualquier visitante (con o sin sesión) abre la vista «Analítica» en `apps/web/` ([[../../docs/design/maqueta|maqueta]] `Analitica.dc.html`), THE SYSTEM SHALL presentar el selector de periodo (`Hoy`, `7 días`, `30 días`), los 4 KPIs (mostrando «sin datos» cuando `meanAttentionMinutes` o `attentionRateWithinTarget` sea `null`), las gráficas/tablas de incidencias por tipo, evolución por hora en `America/Mexico_City` (etiqueta visible «Hora de México»), distribución por severidad (`Crítica`, `Relevante`, `Ordinaria`), Top 10 de dispositivos y dispositivos reincidentes, con estados «Cargando…», «Sin incidencias en el periodo» y «No se pudo cargar · Reintentar». Verificable con tests Playwright sobre fixtures locales.
- **R9**: WHILE el visitante usa la vista «Analítica» con teclado o en un viewport de `360 px` de ancho, THE SYSTEM SHALL permitir cambiar de periodo y recorrer los paneles sin desplazamiento horizontal ni pérdida de foco visible, y SHALL omitir observaciones, notas de cierre, identidad de operadores o controles exclusivos de sesión. Verificable con tests Playwright.
- **R10**: THE SYSTEM SHALL organizar `apps/api/src/analytics/` según [[../../docs/architecture|architecture]]: tipos de dominio, errores y puerto `AnalyticsRepository` en `domain/` sin imports de `hono`, `pg`, `drizzle` ni `infrastructure/`; caso de uso `GetAnalytics` en `application/` dependiendo solo de `AnalyticsRepository`; y adaptadores (`DrizzleAnalyticsRepository`, `analytics.routes.ts`) en `infrastructure/`, cumpliendo `apps/api/src/architecture.test.ts` y un test de presencia del módulo, sin filtrar secretos ni observaciones en respuestas o errores.

## Fuera de alcance

- Exportación a Excel (`.xlsx`), filtros avanzados y búsqueda operativa de la consola (feature #14 `dashboard-filters`).
- Acciones humanas de atender, resolver u observaciones (feature #10 `alert-status-sync`) o edición del catálogo de severidad (feature #12 `alert-catalog`).
- Captura de payloads reales de Tive para confirmar la bandera exacta de simulación (feature #4 `webhook-live-test`).
- Autenticación, roles y `audit_log` (ya cubiertos en #9 `auth-roles`; la analítica es pública y de solo lectura).

## Decisiones tomadas (2026-12-07)

> Decisiones vinculantes del humano (2026-12-07), incorporadas sin reabrirse:

1. **Analítica pública (datos del webhook)**: sin sesión solo se lee; todo lo que llega por webhook es público (la analítica agregada en `GET /api/analytics` y la vista «Analítica» no requieren sesión); todo lo que usa la API de Tive exige sesión.
2. **Roles (`monitorista` y `admin`)**: `monitorista` = cambiar estado de incidencias o alertas, escribir observaciones, consultar Tive en vivo y exportar a Excel; `admin` = lo mismo + conciliación manual + usuarios + catálogo de severidad. Las acciones de admin y las exportaciones quedan en `audit_log` (#9).
3. **Observaciones y resolución**: las observaciones se guardan solo en nuestro sistema y se ven solo con sesión (nunca aparecen en analítica pública); el cierre del sensor (`closed_at`) no resuelve la incidencia: la resuelve una persona (#10).
4. **Fuente de severidad y atención**: la severidad (`Crítica`, `Relevante`, `Ordinaria`) sale del catálogo de #12; el estado de atención, el tiempo medio de atención y la tasa dentro de la meta salen de los eventos humanos de #10 (`attended` / `resolved`), mostrando «sin datos» si #10 aún no tiene eventos.
5. **Zona horaria**: los límites de periodo (`hoy`, `7d`, `30d`) y la evolución por hora se calculan y muestran en hora de México (`America/Mexico_City`).

## Preguntas para el humano

1. **Cómo identifica Tive una simulación o evento de prueba en el payload crudo**:
   - `docs/tive/webhook.md` no documenta ningún campo de simulación todavía (pendiente de #4 `webhook-live-test`), pero `docs/design/maqueta.md` menciona la etiqueta «Simulación».
   - **Recomendación**: Aislar la condición de exclusión en `DrizzleAnalyticsRepository` comprobando por defecto `COALESCE((raw->>'IsSimulation')::boolean, false) = false` en `alerts` y ajustar la clave exacta en cuanto #4 capture un evento real de simulación de Tive.
2. **Granularidad de la serie horaria en `7d` y `30d`**:
   - Para `today` son 24 cubos horarios en `America/Mexico_City`; para `7d` (168 h) y `30d` (720 h) puede devolverse cada hora cronológica o agrupar por hora del día (`00..23`).
   - **Recomendación**: Devolver la serie cronológica continua por hora en `today` y `7d` (168 puntos) y mantener también cubos horarios continuos en `30d` (720 puntos, manejable en JSON y uPlot) usando `generate_series` en instantes UTC convertidos a `America/Mexico_City` para preservar cambios de horario.
3. **Umbral de dispositivos reincidentes (`ANALYTICS_REPEAT_THRESHOLD`)**:
   - **Recomendación**: Fijar `ANALYTICS_REPEAT_THRESHOLD = 3` incidencias del mismo `alert_type` en el periodo como variable de entorno en `loadAnalyticsConfig(env)` (`config.ts`, `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`).

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__)
