---
feature: "dashboard-filters"
status: draft
tags: [harness, spec]
---

# Diseño — [[dashboard-filters]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.

## Decisiones técnicas

- **Extensión de consultas sobre `incidents` / `dashboard`**:
  Extiende el puerto de lectura de #11 (`GET /api/dashboard/incidents`) con `IncidentFilter` (`status`, `alertType`, `severity`, `deviceId`, `shipmentId`, `from`, `to` sobre `incidents.opened_at`, `q` sobre `device_id`/`shipment_id`/`id`/`alert_id`/`location_address`, `view`, `actorUserId` para `view=mine` definido como último evento `attended` o `resolved` del actor) y añade `GET /api/dashboard/kpis`. El cursor codifica `(opened_at, id)` más un hash de los filtros activos para rechazar cursores de otro filtro con `400`. → R1, R2, R7
- **Fuente única de severidad (#12) y regla única de simulación**:
  Severidad resuelta mediante la regla única de #12 (catálogo `alert_catalog` + campo personalizado opcional + defecto `relevante`). Exclusión de simulaciones mediante una única función/expresión SQL compartida con #15 y #13 (`COALESCE((raw->>'IsSimulation')::boolean, false)` provisional hasta #4). → R1, R2
- **KPIs en SQL agregado coherente con filtros**:
  Una única consulta SQL agregada con `FILTER (WHERE ...)` sobre la misma cláusula `WHERE` de filtros calcula `openCount` (`status IN ('open', 'in_progress')`), `criticalCount`, `criticalUnattendedCount` (`status = 'open'`), `relevantCount`, `ordinaryCount`, `resolvedInShiftCount` (eventos `resolved` en el turno actual en `America/Mexico_City`) y selecciona la incidencia `open` más antigua con su `response_target_minutes` de #12. → R2
- **Exportador `.xlsx` en `GET /api/incidents/export` (fuera de `/api/dashboard/*`)**:
  - Protegido por `requireAuth` + `requirePermission('incidents:export')` (permiso añadido en `auth/domain/auth-types.ts` para `monitorista` y `admin`).
  - Columnas fijas: `ID de incidencia`, `Estado`, `Severidad`, `Tipo de alerta`, `Dispositivo`, `Envío`, `Apertura (Hora de México)`, `Cierre del sensor (Hora de México)`, `Atendida por`, `Resolución (Hora de México)`, `Resultado de cierre`, `Notas de cierre`, `Última observación`.
  - Límite `EXPORT_MAX_ROWS` (defecto `5000`, configurable vía `loadDashboardExportConfig(env)` en `config.ts`).
  - Sanitizador puro `sanitizeSpreadsheetCell(value)` que antepone `'` a strings que empiecen por `=`, `+`, `-`, `@`, `\t` o `\r`.
  - Formateo de fechas en `America/Mexico_City`.
  - Auditoría vía `AuditLogger` (`action = 'incidents:export'`, `detail` con filtros, `rowCount`, `truncated`). → R4, R5, R6, R10
- **Migración Drizzle de índices compartidos (propiedad de #14)**:
  Añadir índices btree en `apps/api/src/db/schema.ts` sobre `incidents(opened_at)`, `incidents(status, opened_at)` e `incidents(device_id, opened_at)` (`CREATE INDEX IF NOT EXISTS` en la migración de #14); #15 los reutiliza sin duplicarlos. → R7
- **UI en `apps/web/` (`Main.dc.html` + vista «Histórico»)**:
  Sincroniza todos los filtros, búsqueda y chip activo en `URLSearchParams` (compartible y compatible con atrás/adelante), muestra la franja de KPIs y habilita «Mías» y «Exportar Excel» (`GET /api/incidents/export`) solo cuando hay sesión. Responsive en `360 px` y navegable por teclado. → R3, R8, R9

## Archivos afectados

- `apps/api/src/db/schema.ts` y `apps/api/drizzle/` — índices btree compartidos en `incidents` y migración Drizzle de #14. **infrastructure**.
- `apps/api/src/auth/domain/auth-types.ts` — permiso `'incidents:export'` en `Permission`, `ROLE_PERMISSIONS.monitorista` y `ROLE_PERMISSIONS.admin`. **domain**.
- `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` — `loadDashboardExportConfig` y `EXPORT_MAX_ROWS`.
- `apps/api/src/dashboard/` y `apps/api/src/incidents/` — casos de uso de consulta filtrada, KPIs y exportación `.xlsx` (`/api/incidents/export`), sanitizador de fórmulas, repositorio Drizzle y rutas Hono.
- `apps/api/package.json` — dependencia exacta del generador `.xlsx` (Pregunta 1).
- `apps/web/` — barra de filtros, búsqueda, chips de vista, franja KPIs, vista «Histórico» y botón «Exportar Excel» + tests Playwright.

## Alternativas descartadas

- **Montar el Excel en `/api/dashboard/incidents/export`**: choca con `GET /api/dashboard/incidents/{id}` (#11) y viola la regla de que `/api/dashboard/*` es público (#9).
- **Exportar CSV en lugar de `.xlsx`**: el criterio de aceptación de `feature_list.json` #14 exige explícitamente `.xlsx`.
- **Filtrar en el cliente sobre los primeros 25–100 resultados**: daría KPIs y exportaciones incompletas; filtros, búsqueda y KPIs deben ejecutarse en Postgres.
