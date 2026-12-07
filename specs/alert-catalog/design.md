---
feature: "alert-catalog"
status: draft
tags: [harness, spec]
---

# Diseño — [[alert-catalog]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.

## Decisiones técnicas

- **Módulo `apps/api/src/alert-catalog/` en Clean Architecture (`domain/` → `application/` → `infrastructure/`)**:
  - `domain/`: `AlertSeverity` (`'critica' | 'relevante' | 'ordinaria'`), `AlertCatalogEntry`, `ResolvedAlertCatalog`, errores (`InvalidCatalogEntryError`), constante `DEFAULT_CATALOG_ENTRY` (`severity: 'relevante'`, `responseTargetMinutes: 10`, pasos base, `isDefaultPending: true`) y puertos (`AlertCatalogRepository`, `SeverityOverrideReader`).
  - `application/`: `ListAlertCatalog`, `ResolveAlertCatalogEntry` (consulta catálogo; si falta, materializa automáticamente con `isDefaultPending = true` vía `ensureDefaultPending`; aplica `SeverityOverrideReader` para campo personalizado de #4), `UpsertAlertCatalogEntry` (valida, persiste con `isDefaultPending = false` y registra en `AuditLogger` de `auth/domain/`).
  - `infrastructure/`: `DrizzleAlertCatalogRepository` sobre `alert_catalog` (`ensureDefaultPending` con `INSERT ... ON CONFLICT (alert_type) DO NOTHING`), `RawCustomFieldSeverityReader` (lee eventual campo personalizado de `alerts.raw` sin depender de él), `seed-catalog.ts` (`ON CONFLICT DO NOTHING` con los valores de la maqueta: Crítica 5 min, Relevante 10 min, Ordinaria 30 min), `alert-catalog.routes.ts` (`/api/alert-catalog*` con lectura pública y escritura protegida por `requireAuth` + `requirePermission('catalog:manage')`). → R1–R7, R10
- **Tabla `alert_catalog` y migración propia en `apps/api/drizzle/`**:
  Se añade `alertCatalog` en `apps/api/src/db/schema.ts` y se genera la migración con `drizzle-kit generate` tras el rebase sobre `main`. `protocol_steps` en `jsonb` (`string[]`) y `severity` con CHECK SQL `IN ('critica', 'relevante', 'ordinaria')`. → R1
- **Permiso `'catalog:manage'` en `auth`**:
  Se añade `'catalog:manage'` a `Permission` y `ROLE_PERMISSIONS.admin` en `apps/api/src/auth/domain/auth-types.ts` (decisión 10). → R6, R10
- **Enriquecimiento de las proyecciones de #11 sin duplicar consultas**:
  `GET /api/dashboard/incidents` y `GET /api/dashboard/incidents/{id}` (#11) resuelven `severity`, `protocolSteps`, `responseTargetMinutes` y `catalogPending` mediante `ResolveAlertCatalogEntry` a partir de `alertType` (y opcionalmente `alerts.raw` para R4), manteniendo el acceso público sin sesión. → R4, R5
- **Integración UI en `apps/web/` (#11)**:
  - Cola de atención y detalle: sustituye cualquier severidad fija de prototipo por el distintivo dinámico (`Crítica`, `Relevante`, `Ordinaria` + marca si `catalogPending`) y muestra el protocolo sugerido como checklist visual de guía (sin persistir casillas; #10 guarda los pasos marcados al resolver) y la meta en minutos; horas en `America/Mexico_City`.
  - Vista «Administración → Catálogo de severidad»: visible y accesible solo para `admin`; destaca entradas con `isDefaultPending = true` y permite editar severidad, pasos ordenados y meta en minutos vía `PUT /api/alert-catalog/:alertType`. → R8, R9
- **Auditoría en `audit_log` (#9)**:
  Reutiliza `AuditLogger` de `apps/api/src/auth/` para persistir `'alert_catalog:create'` y `'alert_catalog:update'` con `actorUserId`, `targetId = alertType` y `detail` resumido (sin secretos). → R7

## Archivos afectados

- `apps/api/src/db/schema.ts` y `apps/api/drizzle/` — tabla `alert_catalog` y su migración Drizzle. **infrastructure**.
- `apps/api/src/auth/domain/auth-types.ts` — permiso `'catalog:manage'` en `Permission` y `ROLE_PERMISSIONS.admin`. **domain**.
- `apps/api/src/alert-catalog/domain/` — tipos, errores, `DEFAULT_CATALOG_ENTRY` (`relevante`, 10 min) y puertos `AlertCatalogRepository`, `SeverityOverrideReader`. **domain**.
- `apps/api/src/alert-catalog/application/` — casos de uso `ListAlertCatalog`, `ResolveAlertCatalogEntry`, `UpsertAlertCatalogEntry` + tests unitarios. **application**.
- `apps/api/src/alert-catalog/infrastructure/` — `DrizzleAlertCatalogRepository`, `seed-catalog.ts`, `alert-catalog.routes.ts` + tests HTTP y de integración. **infrastructure**.
- `apps/api/src/dashboard/` — enriquecimiento de `IncidentSummary` e `IncidentDetail` con `severity`, `protocolSteps`, `responseTargetMinutes`, `catalogPending`.
- `apps/api/src/app.ts` y `apps/api/src/main.ts` — montaje de `/api/alert-catalog` y composición.
- `apps/web/` — distintivos de severidad, checklist visual de protocolo en detalle y vista «Administración → Catálogo de severidad» + tests Playwright.

## Alternativas descartadas

- **Mantener severidad hardcodeada en el frontend**: incumple el requisito de catálogo editable por `admin` y auditoría en `audit_log`.
- **Rechazar alertas con `AlertType` desconocido hasta que `admin` lo dé de alta**: bloquearía incidencias reales en operación; en su lugar se inserta automáticamente como `is_default_pending = true` (`Relevante`, 10 min).
- **Comentar o sincronizar protocolos hacia Tive**: descartado por decisión vinculante del humano (solo nuestro sistema).
