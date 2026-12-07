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
  Extiende el puerto de lectura de #11 (`GET /api/dashboard/incidents`) con `IncidentFilter` (`status`, `alertType`, `severity`, `deviceId`, `shipmentId`, `from`, `to`, `q`, `view`, `actorUserId` para `view=mine`) y añade `GET /api/dashboard/kpis` y `GET /api/dashboard/incidents/export`. El cursor codifica `(opened_at, id)` más un hash de los filtros activos para rechazar cursores de otro filtro con `400`. → R1, R2, R7
- **KPIs en SQL agregado coherente con filtros**:
  Una única consulta SQL agregada con `FILTER (WHERE ...)` sobre la misma cláusula `WHERE` de filtros calcula `openCount`, `criticalCount`, `criticalUnattendedCount`, `relevantCount`, `ordinaryCount`, `closedInShiftCount` y selecciona la incidencia `open` más antigua con su `response_target_minutes` de #12. → R2
- **Exportador `.xlsx` seguro y auditado**:
  - Protegido por `requireAuth` + `requirePermission('incidents:export')` (permiso añadido en `auth/domain/auth-types.ts` para `monitorista` y `admin`).
  - Límite `EXPORT_MAX_ROWS` (defecto `5000`, configurable vía `loadDashboardExportConfig(env)` en `config.ts`).
  - Sanitizador puro `sanitizeSpreadsheetCell(value)` que antepone `'` a strings que empiecen por `=`, `+`, `-`, `@`, `\t` o `\r`.
  - Formateo de fechas con `Intl.DateTimeFormat` en `America/Mexico_City`.
  - Auditoría vía `AuditLogger` (`action = 'incidents:export'`, `detail` con filtros, `rowCount`, `truncated`). → R4, R5, R6, R10
- **Migración Drizzle de índices**:
  Añadir índices btree en `apps/api/src/db/schema.ts` sobre `incidents(opened_at)`, `incidents(status, opened_at)` e `incidents(device_id, opened_at)` (coordinando al hacer rebase con #15 para no duplicar `incidents(opened_at)`). → R7
- **UI en `apps/web/` (`Main.dc.html` + vista «Histórico»)**:
  Sincroniza todos los filtros, búsqueda y chip activo en `URLSearchParams` (compartible y compatible con atrás/adelante), muestra la franja de KPIs y habilita «Mías» y «Exportar Excel» solo cuando hay sesión. Responsive en `360 px` y navegable por teclado. → R3, R8, R9

## Archivos afectados

- `apps/api/src/db/schema.ts` y `apps/api/drizzle/` — índices btree en `incidents` y migración Drizzle. **infrastructure**.
- `apps/api/src/auth/domain/auth-types.ts` — permiso `'incidents:export'` en `Permission`, `ROLE_PERMISSIONS.monitorista` y `ROLE_PERMISSIONS.admin`. **domain**.
- `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` — `loadDashboardExportConfig` y `EXPORT_MAX_ROWS`.
- `apps/api/src/dashboard/` (o `incidents/`) — casos de uso de consulta filtrada, KPIs y exportación `.xlsx`, sanitizador de fórmulas, repositorio Drizzle y rutas Hono.
- `apps/api/package.json` — dependencia exacta del generador `.xlsx` (si se aprueba Pregunta 1).
- `apps/web/` — barra de filtros, búsqueda, chips de vista, franja KPIs, vista «Histórico» y botón «Exportar Excel» + tests Playwright.

## Alternativas descartadas

- **Exportar CSV en lugar de `.xlsx`**: el criterio de aceptación de `feature_list.json` #14 exige explícitamente `.xlsx`.
- **Filtrar en el cliente sobre los primeros 25–100 resultados**: daría KPIs y exportaciones incompletas; filtros, búsqueda y KPIs deben ejecutarse en Postgres.
- **Permitir exportación anónima**: incumple el criterio de #14 y la decisión vinculante del humano.
