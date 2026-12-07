---
feature: "dashboard-filters"
status: draft
tags: [harness, spec]
---

# Requisitos — [[dashboard-filters]]

> Feature #14 · issue TIV-14 · prioridad P3.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas, [[../../docs/architecture|architecture]]
> para las reglas de arquitectura, [[../../docs/design/maqueta|maqueta]] para la
> referencia visual, y [[../web-dashboard/requirements|web-dashboard]] (#11),
> [[../alert-catalog/requirements|alert-catalog]] (#12),
> [[../alert-status-sync/requirements|alert-status-sync]] (#10) y
> [[../auth-roles/requirements|auth-roles]] (#9) para los contratos base.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Filtros y búsqueda combinables en la lista | R1, R3, R7 |
| KPIs visibles y coherentes con los filtros | R2, R3 |
| Monitorista y admin exportan a Excel lo filtrado; la exportación queda auditada | R4, R5, R6, R8 |
| (Accesibilidad, responsive y arquitectura) | R9, R10 |

## Requisitos funcionales

### Filtros combinables, búsqueda y KPIs públicos

- **R1**: WHEN cualquier visitante (con o sin sesión) consulta `GET /api/dashboard/incidents` con filtros combinables opcionales (`status` en `open|in_progress|resolved`, `alertType`, `severity` en `critica|relevante|ordinaria` resuelta mediante la regla única de #12 `ResolveAlertCatalogEntry` / vista compartida de catálogo + campo personalizado + defecto `relevante`, `deviceId`, `shipmentId`, `from` y `to` en ISO 8601 UTC sobre `incidents.opened_at` correspondientes a límites en `America/Mexico_City`, `q` de búsqueda textual por `device_id`, `shipment_id`, `id`/`alert_id` o `location_address` de la última lectura/alerta, y `view` en `all|critical|unattended|mine|simulations`), THE SYSTEM SHALL aplicar todos los filtros en Postgres manteniendo la paginación por cursor (`opened_at DESC, id DESC`, `limit` 1..100, defecto 25, `nextCursor` ligado al conjunto de filtros) y responder `200` sin exigir sesión para las vistas públicas; las vistas `all`/`critical`/`unattended` excluyen simulaciones usando la regla única compartida con #15 y #13 (mientras #4 no confirme un discriminador real de simulación, ninguna fila real queda oculta) y `view=simulations` muestra solo las filas que cumplen esa regla; `view=mine` filtra las incidencias cuyo último evento `attended` o `resolved` (#10) tenga `actor_user_id` igual al usuario autenticado; IF `view=mine` se solicita sin sesión, THEN THE SYSTEM SHALL responder `401`; IF algún parámetro, rango o cursor es inválido, THEN THE SYSTEM SHALL responder `400` (`invalid_request`). Verificable con tests HTTP y de integración contra Postgres.
- **R2**: WHEN cualquier visitante (con o sin sesión) consulta `GET /api/dashboard/kpis` con los mismos filtros de R1, THE SYSTEM SHALL responder `200` JSON sin exigir sesión con: `openCount` (incidencias con `status IN ('open', 'in_progress')`, es decir, aún no resueltas por una persona aunque `closed_at` no sea nulo), `criticalCount` y `criticalUnattendedCount` (críticas según la regla única de #12 y cuántas están en `status = 'open'`), `relevantCount`, `ordinaryCount`, `oldestUnattended` (`{ id, openedAt, elapsedMinutes, targetMinutes, overTarget }` para la incidencia en `status = 'open'` más antigua respecto a la meta de #12, o `null` si no hay), y `resolvedInShiftCount` (incidencias resueltas por un operador mediante evento `resolved` de #10 en el turno actual en `America/Mexico_City`), calculados en SQL agregado coherente con los filtros activos y excluyendo simulaciones con la misma regla de R1. Verificable con tests de integración contra Postgres.
- **R3**: WHEN el visitante usa la consola o la vista «Histórico» en `apps/web/` ([[../../docs/design/maqueta|maqueta]]), THE SYSTEM SHALL mostrar los chips de vistas guardadas (`Todas`, `Críticas`, `Sin atender`, `Mías` visible solo con sesión, `Simulaciones`), los filtros combinables (estado, tipo, severidad, dispositivo, envío, rango de fechas en `America/Mexico_City`) y la búsqueda (`q`), sincronizando todos los filtros activos en la URL para que puedan compartirse y navegarse con el historial del navegador, y manteniendo los KPIs coherentes con la selección vigente. Verificable con tests Playwright.

### Exportación a Excel (`.xlsx`), seguridad y auditoría

- **R4**: WHEN un usuario autenticado con rol `monitorista` o `admin` (permiso `incidents:export`) solicita `GET /api/incidents/export` con los filtros de R1, THE SYSTEM SHALL generar y devolver `200` con `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` y un archivo `.xlsx` con las filas filtradas y las columnas exactas: `ID de incidencia`, `Estado`, `Severidad`, `Tipo de alerta`, `Dispositivo`, `Envío`, `Apertura (Hora de México)`, `Cierre del sensor (Hora de México)`, `Atendida por`, `Resolución (Hora de México)`, `Resultado de cierre`, `Notas de cierre` y `Última observación`, formateando todas las fechas en `America/Mexico_City` («Hora de México») y sin exponer credenciales ni secretos; IF la petición llega sin sesión válida, THEN THE SYSTEM SHALL responder `401` antes de consultar o exportar dato alguno; IF el rol no tiene permiso, THEN THE SYSTEM SHALL responder `403`. Verificable con tests HTTP y de integración.
- **R5**: WHEN se genera el `.xlsx` en R4, THE SYSTEM SHALL limitar la exportación a un máximo de `EXPORT_MAX_ROWS` filas (por defecto `5000`, configurable mediante `loadDashboardExportConfig(env)` en `apps/api/src/config/config.ts`, registrado en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`), y SHALL neutralizar toda celda de texto que comience con `=`, `+`, `-`, `@`, `\t` o `\r` anteponiendo `'` (o marcando tipo literal texto sin fórmula) para prevenir inyección de fórmulas en Excel. Verificable con tests unitarios que inspeccionan las celdas generadas del `.xlsx`.
- **R6**: WHEN se completa una exportación en R4, THE SYSTEM SHALL persistir un registro en `audit_log` (tabla de #9) mediante `AuditLogger` con `actorUserId = actor.userId`, `action = 'incidents:export'`, `targetId = null` y `detail` con los filtros aplicados, `rowCount` y `truncated` (sin secretos ni contenido de observaciones/notas). Verificable con un test de integración contra Postgres.

### Eficiencia SQL, UI de exportación, accesibilidad y arquitectura

- **R7**: THE SYSTEM SHALL ejecutar los filtros, búsqueda textual y KPIs en SQL parametrizado sobre Postgres sin cargar toda la tabla en memoria de Node, y SHALL crear en una migración Drizzle propia de #14 (con `CREATE INDEX IF NOT EXISTS`) los índices btree compartidos `incidents(opened_at)`, `incidents(status, opened_at)` e `incidents(device_id, opened_at)` (que reutilizará #15). Verificable con tests de integración sobre `pg_indexes` y paginación por cursor sin saltos ni duplicados.
- **R8**: WHEN un usuario con sesión (`monitorista` o `admin`) pulsa «Exportar Excel» en `apps/web/`, THE SYSTEM SHALL descargar el `.xlsx` desde `GET /api/incidents/export` con los filtros activos; WHILE el visitante no tenga sesión, THE SYSTEM SHALL ocultar o bloquear la acción de exportar (abriendo login ante `401`), y la lista pública y los KPIs nunca mostrarán observaciones ni notas de cierre. Verificable con tests Playwright.
- **R9**: WHILE el visitante utiliza filtros, búsqueda, chips de vista, KPIs y la vista «Histórico» con teclado o en un viewport de `360 px` de ancho, THE SYSTEM SHALL mantener los controles operables con teclado, foco visible y sin desplazamiento horizontal de la página. Verificable con tests Playwright.
- **R10**: THE SYSTEM SHALL organizar la nueva lógica en `apps/api/src/incidents/` (o `dashboard/`, respetando `domain/`, `application/` e `infrastructure/` de [[../../docs/architecture|architecture]]) sin imports de `hono`, `pg`, `drizzle` ni `infrastructure/` en `domain/` o `application/`, añadiendo el permiso `'incidents:export'` en `auth/domain/auth-types.ts` para `monitorista` y `admin`, cumpliendo `apps/api/src/architecture.test.ts` y sin filtrar secretos ni observaciones a visitantes sin sesión.

## Fuera de alcance

- Gráficas agregadas de analítica (evolución por hora, top 10, reincidentes — feature #15 `analytics`).
- Edición del catálogo de severidad (feature #12 `alert-catalog`) y acciones humanas de atender/resolver/observaciones (feature #10 `alert-status-sync`).
- Avisos audibles/voz en SSE (feature #13 `audible-alerts`).
- Captura de payloads reales de Tive para confirmar la marca de simulación (feature #4 `webhook-live-test`).

## Decisiones tomadas (2026-12-07)

> Decisiones vinculantes del humano (2026-12-07), incorporadas sin reabrirse:

1. **Acceso público vs sesión**: sin sesión solo se lee; todo lo que llega por webhook es público (lista filtrada, búsqueda, chips públicos y KPIs); todo lo que usa la API de Tive o exporta a Excel (`GET /api/incidents/export`) exige sesión. Las observaciones y notas de cierre se ven y exportan solo con sesión.
2. **Roles (`monitorista` y `admin`)**: `monitorista` = cambiar estado de incidencias o alertas, escribir observaciones, consultar Tive en vivo y exportar a Excel; `admin` = lo mismo + conciliación manual + usuarios + catálogo de severidad.
3. **Auditoría**: las acciones de admin y las exportaciones a Excel quedan persistidas en `audit_log` (#9, R6); las acciones operativas quedan en `incident_events` (#10).
4. **Cierre del sensor vs resolución**: el cierre del sensor (`closed_at`) no resuelve la incidencia; la resuelve una persona (#10). Por ello «abiertas» (`openCount`) cuenta `open` e `in_progress`, y `resolvedInShiftCount` mide resoluciones humanas.
5. **Zona horaria**: los rangos de fechas y las fechas del `.xlsx` se muestran e interpretan en hora de México (`America/Mexico_City`).
6. **Fuente única de severidad (#12)**: la severidad (`Crítica`, `Relevante`, `Ordinaria`) y la meta de atención salen exclusivamente de la regla de #12 (catálogo + campo personalizado opcional + defecto `relevante`), compartida con #13 y #15.

## Preguntas para el humano

1. **Librería para generar `.xlsx` en `apps/api`**:
   - **Recomendación**: Usar `exceljs` con versión exacta en `apps/api/package.json` (sin scripts nativos de `allowBuilds`), forzando celdas literales de texto tras neutralizar prefijos `=`, `+`, `-`, `@`, `\t`, `\r`.
2. **Definición de «turno actual» para `resolvedInShiftCount`**:
   - `docs/design/maqueta.md` menciona «cerradas en el turno» sin fijar horarios de turno.
   - **Recomendación**: Calcular por defecto desde las `00:00:00` del día actual en `America/Mexico_City` hasta ahora (día operativo en curso), dejando parametrizable el inicio de turno si posteriormente se definen turnos de 8 h.
3. **Comportamiento al superar `EXPORT_MAX_ROWS` (`5000`)**:
   - **Recomendación**: Exportar las primeras `EXPORT_MAX_ROWS` filas más recientes (`opened_at DESC, id DESC`), incluir la cabecera `X-Export-Truncated: true` y mostrar aviso en la UI para acotar el filtro, en vez de fallar la descarga.
4. **Confirmación de KPIs de la maqueta frente a `feature_list.json`**:
   - `feature_list.json` #14 menciona «abiertas, atendidas, tiempo de atención», mientras la maqueta (seguida en R2) muestra abiertas, críticas/sin atender, relevantes, ordinarias, más antigua sin atender y resueltas en el turno (el tiempo de atención está en #15).
   - **Recomendación**: Mantener los KPIs de la maqueta en R2 (`openCount`, `criticalCount`, `criticalUnattendedCount`, `relevantCount`, `ordinaryCount`, `oldestUnattended`, `resolvedInShiftCount`).
5. **Regla compartida provisional de simulación (hasta #4)**:
   - **Recomendación**: Usar la regla única compartida con #15 y #13 (`COALESCE((alerts.raw->>'IsSimulation')::boolean, false) = true`, actualizada en un único sitio cuando #4 confirme el discriminador real).

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__)
