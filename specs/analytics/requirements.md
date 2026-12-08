---
feature: "analytics"
status: approved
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

- **R1**: WHEN cualquier visitante (con o sin sesión) consulta `GET /api/analytics` con `period=today|7d|30d` (por defecto `7d`) o con un rango libre `from` y `to` en ISO 8601 UTC (correspondientes a límites en `America/Mexico_City`, con `from < to` y máximo `90` días de amplitud), THE SYSTEM SHALL responder `200` JSON sin exigir sesión ni exponer observaciones, notas de cierre, identidad de operadores, credenciales ni `audit_log`, calculando los límites de día de `today`/`7d`/`30d` en `America/Mexico_City` y manejando correctamente cambios de horario (días de 23 h o 25 h); IF `period` es inválido, falta uno de `from`/`to`, `from >= to` o el rango supera `90` días, THEN THE SYSTEM SHALL responder `400` (`invalid_request`). Verificable con tests HTTP y de integración contra Postgres en fechas con cambio de horario y cruce de medianoche UTC/México.
- **R2**: WHEN `GET /api/analytics` calcula los KPIs del periodo, THE SYSTEM SHALL devolver: `totalIncidents`, `meanAttentionMinutes` (promedio en minutos entre `incidents.opened_at` y el primer evento humano `kind IN ('attended', 'resolved')` de `incident_events` en #10, acotado `>= 0`), `attentionRateWithinTarget` (porcentaje sobre el conjunto `(incidencias atendidas o resueltas en el periodo) ∪ (incidencias en status = 'open' cuya meta de #12 ya venció: now - opened_at > response_target_minutes)`, contando dentro de meta solo las atendidas/resueltas con tiempo `<= response_target_minutes` y contando como **fuera de meta** las sin atender ya vencidas; las sin atender aún dentro de plazo no penalizan el denominador) y `repeatDeviceCount` (número de **dispositivos distintos** con al menos `ANALYTICS_REPEAT_THRESHOLD` incidencias del mismo `alert_type` según R5); IF ninguna incidencia del periodo tiene eventos `attended`/`resolved` ni meta vencida, THEN THE SYSTEM SHALL devolver `meanAttentionMinutes: null` y `attentionRateWithinTarget: null` para que la UI muestre «sin datos». Verificable con tests de integración contra Postgres con y sin eventos de #10 y con incidencias vencidas sin atender.
- **R3**: WHEN `GET /api/analytics` agrega incidencias del periodo, THE SYSTEM SHALL devolver `byType` (array `{ alertType, label, count }` ordenado descendente por `count`) y `bySeverity` (conteos para `critica`, `relevante` y `ordinaria` resueltos exclusivamente mediante la regla única de #12 `ResolveAlertCatalogEntry` / vista compartida de catálogo + campo personalizado opcional + defecto `relevante`, con `0` cuando una severidad no tenga incidencias). Verificable con tests de integración contra Postgres.
- **R4**: WHEN `GET /api/analytics` calcula la evolución por hora del periodo, THE SYSTEM SHALL agrupar `incidents.opened_at` por hora en `America/Mexico_City` generando la serie continua completa (con `0` en las horas sin incidencias) mediante `generate_series` en instantes UTC convertidos a `America/Mexico_City`, garantizando que en un día con cambio de horario (23 h o 25 h) no se pierdan ni colisionen cubos horarios. Verificable con un test de integración contra Postgres sobre una transición de horario.
- **R5**: WHEN `GET /api/analytics` calcula los rankings de dispositivos del periodo, THE SYSTEM SHALL devolver `topDevices` (hasta `10` dispositivos con mayor total de incidencias en orden descendente) y `repeatDevices` (dispositivos con `>= ANALYTICS_REPEAT_THRESHOLD` incidencias del mismo `alert_type` en el periodo, por defecto `3`, configurable en `loadAnalyticsConfig(env)` de `apps/api/src/config/config.ts` y documentado en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`), incluyendo `deviceId`, `alertType`, `count` y `lastOpenedAt` en ISO UTC. Verificable con tests unitarios de config y de integración contra Postgres con umbral configurable.

### Exclusión de simulaciones y eficiencia SQL

- **R6**: WHEN `GET /api/analytics` consulta incidencias en Postgres, THE SYSTEM SHALL excluir las filas identificables como simulaciones o pruebas de Tive usando la única regla compartida con #14 y #13 (aislada en una expresión/función común sobre `alerts.raw`, provisional hasta que #4 confirme el discriminador real), asegurando que las simulaciones no alteren KPIs, gráficas ni rankings. Verificable con un test de integración que siembra incidencias reales y marcadas como simulación y comprueba que solo cuentan las reales.
- **R7**: THE SYSTEM SHALL calcular todas las métricas de R2–R6 mediante consultas SQL agregadas en Postgres (`COUNT`, `AVG`, `FILTER`, `GROUP BY`, `HAVING`, `LIMIT 10`) sin cargar todas las incidencias del periodo en memoria de Node, reutilizando los índices `incidents(opened_at)` e `incidents(device_id, opened_at)` creados por #14 (con `CREATE INDEX IF NOT EXISTS` en caso de verificación independiente). Verificable con un test de integración contra Postgres con datos sembrados.

### Interfaz pública en `apps/web/` y arquitectura

- **R8**: WHEN cualquier visitante (con o sin sesión) abre la vista «Analítica» en `apps/web/` ([[../../docs/design/maqueta|maqueta]] `Analitica.dc.html`), THE SYSTEM SHALL presentar el selector de periodo (`Hoy`, `7 días`, `30 días` y rango libre `Desde` / `Hasta`), los 4 KPIs (mostrando «sin datos» cuando `meanAttentionMinutes` o `attentionRateWithinTarget` sea `null`), las gráficas/tablas de incidencias por tipo, evolución por hora en `America/Mexico_City` (etiqueta visible «Hora de México»), distribución por severidad (`Crítica`, `Relevante`, `Ordinaria`), Top 10 de dispositivos y dispositivos reincidentes, con estados «Cargando…», «Sin incidencias en el periodo» y «No se pudo cargar · Reintentar». Verificable con tests Playwright sobre fixtures locales.
- **R9**: WHILE el visitante usa la vista «Analítica» con teclado o en un viewport de `360 px` de ancho, THE SYSTEM SHALL permitir cambiar de periodo o rango libre y recorrer los paneles sin desplazamiento horizontal ni pérdida de foco visible, y SHALL omitir observaciones, notas de cierre, identidad de operadores o controles exclusivos de sesión. Verificable con tests Playwright.
- **R10**: THE SYSTEM SHALL organizar `apps/api/src/analytics/` según [[../../docs/architecture|architecture]]: tipos de dominio, errores y puerto `AnalyticsRepository` en `domain/` sin imports de `hono`, `pg`, `drizzle` ni `infrastructure/`; caso de uso `GetAnalytics` en `application/` dependiendo solo de `AnalyticsRepository`; y adaptadores (`DrizzleAnalyticsRepository`, `analytics.routes.ts`) en `infrastructure/`, cumpliendo `apps/api/src/architecture.test.ts` y un test de presencia del módulo, sin filtrar secretos ni observaciones en las respuestas.

## Fuera de alcance

- Exportación a Excel (`.xlsx`), filtros avanzados y búsqueda operativa de la consola (feature #14 `dashboard-filters`).
- Acciones humanas de atender, resolver u observaciones (feature #10 `alert-status-sync`) o edición del catálogo de severidad (feature #12 `alert-catalog`).
- Captura de payloads reales de Tive para confirmar la bandera exacta de simulación (feature #4 `webhook-live-test`).
- Autenticación, roles y `audit_log` (ya cubiertos en #9 `auth-roles`; la analítica es pública y de solo lectura).

## Decisiones tomadas (2026-12-07)

> Decisiones vinculantes del humano (2026-12-07), incorporadas sin reabrirse:

1. **Analítica pública (datos del webhook)**: sin sesión solo se lee; todo lo que llega por webhook es público (la analítica agregada en `GET /api/analytics` y la vista «Analítica» no requieren sesión); todo lo que usa la API de Tive exige sesión. Las cifras agregadas de atención (#10) no exponen autores ni notas, por lo que son compatibles con esta regla.
2. **Roles (`monitorista` y `admin`)**: `monitorista` = cambiar estado de incidencias o alertas, escribir observaciones, consultar Tive en vivo y exportar a Excel; `admin` = lo mismo + conciliación manual + usuarios + catálogo de severidad. Las acciones de admin y las exportaciones quedan en `audit_log` (#9).
3. **Observaciones y resolución**: las observaciones se guardan solo en nuestro sistema y se ven solo con sesión (nunca aparecen en analítica pública); el cierre del sensor (`closed_at`) no resuelve la incidencia: la resuelve una persona (#10).
4. **Fuente única de severidad (#12) y atención (#10)**: la severidad (`Crítica`, `Relevante`, `Ordinaria`) y las metas salen exclusivamente de la regla de #12 (catálogo + campo personalizado opcional + defecto `relevante`), compartida con #13 y #14; el tiempo medio de atención y la tasa dentro de meta salen de los eventos humanos de #10 (`attended` / `resolved`), mostrando «sin datos» si no hay datos ni metas vencidas.
5. **Zona horaria**: los límites de periodo (`hoy`, `7d`, `30d`, rango libre) y la evolución por hora se calculan y muestran en hora de México (`America/Mexico_City`).
6. **Índices compartidos con #14**: #14 crea `incidents(opened_at)` e `incidents(device_id, opened_at)` con `CREATE INDEX IF NOT EXISTS`; #15 los reutiliza sin duplicar migraciones.

## Respuestas del humano (2026-12-07)

> El humano aprobó la spec y aceptó todas las recomendaciones. Estas respuestas son vinculantes y prevalecen sobre cualquier redacción anterior de esta spec.

1. **Regla única de simulación (compartida por #8, #13, #14 y #15).** Vive en un solo módulo: una función de dominio y una expresión SQL equivalente, con un test que compruebe que dan lo mismo. La crea la primera de #13, #14 o #15 que se implemente y las demás la reutilizan. Hasta que #4 confirme el campo real, una alerta es simulación solo si `raw.IsSimulation` es `true`. En cualquier otro caso (falso, ausente o indeterminado) se trata como real: se muestra, se cuenta y suena. Cuando #4 lo confirme, se cambia solo en ese módulo.
2. Serie horaria continua: 168 puntos en 7 días y 720 en 30, calculados en `America/Mexico_City` respetando los cambios de horario.
3. Reincidentes: `ANALYTICS_REPEAT_THRESHOLD = 3` incidencias del mismo tipo en el periodo, configurable y contando dispositivos distintos.
4. Periodos: Hoy, 7 días y 30 días, más un rango libre Desde/Hasta de hasta 90 días.
5. **Severidad en SQL.** La primera de #14 o #15 que se implemente crea la expresión o vista SQL de severidad dentro del módulo de #12 (`alert-catalog`), con un test que la compare con la regla de dominio de #12. La otra la reutiliza.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-07)
