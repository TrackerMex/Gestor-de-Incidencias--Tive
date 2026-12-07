---
feature: "alert-catalog"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[alert-catalog]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/alert-catalog/infrastructure/alert-catalog-schema.integration.test.ts::R1: tabla alert_catalog con columnas y constraints` | `c6c464c` feat(alert-catalog): tabla alert_catalog y permiso catalog:manage (R1,R10) |
| R2 | `apps/api/src/alert-catalog/application/list-alert-catalog.use-case.test.ts::R2: initialCatalogEntries trae las 10 categorías con metas de la maqueta` + `apps/api/src/alert-catalog/infrastructure/seed-catalog.integration.test.ts::R2: seedAlertCatalog idempotente con valores de la maqueta` | `c86d42a` feat(alert-catalog): casos de uso y seed inicial (R2,R3,R4,R6,R7) |
| R3 | `apps/api/src/alert-catalog/application/resolve-alert-catalog.use-case.test.ts::R3: ResolveAlertCatalogEntry materializa tipos desconocidos como pendientes` + `apps/api/src/alert-catalog/infrastructure/drizzle-alert-catalog-repository.integration.test.ts::R3: DrizzleAlertCatalogRepository materializa pendientes sin sobrescribir` | `c86d42a` + `7272c42` + `dcef7d6` feat(alert-catalog): infraestructura, rutas y enriquecimiento (R3,R5,R6,R7,R10) |
| R4 | `apps/api/src/alert-catalog/application/resolve-alert-catalog.use-case.test.ts::R4: el campo personalizado prioriza la severidad manteniendo protocolo y meta` | `c86d42a` feat(alert-catalog): casos de uso y seed inicial (R2,R3,R4,R6,R7) |
| R5 | `apps/api/src/alert-catalog/application/list-alert-catalog.use-case.test.ts::R5: ListAlertCatalog devuelve las entradas ordenadas por alert_type` + `apps/api/src/alert-catalog/infrastructure/alert-catalog-routes.test.ts::R5: GET /api/alert-catalog es público y sin secretos` + `apps/api/src/dashboard/infrastructure/dashboard-catalog.integration.test.ts::R5: el tablero enriquece con el catálogo sin sesión` | `c86d42a` + `7272c42` + `dcef7d6` feat(alert-catalog): infraestructura, rutas y enriquecimiento (R3,R5,R6,R7,R10) |
| R6 | `apps/api/src/alert-catalog/application/upsert-alert-catalog.use-case.test.ts::R6: UpsertAlertCatalogEntry valida y persiste con is_default_pending = false` + `apps/api/src/alert-catalog/infrastructure/alert-catalog-routes.test.ts::R6: POST crea (201, 409 si existe) y PUT edita o crea (200)` | `c86d42a` + `7272c42` + `dcef7d6` feat(alert-catalog): infraestructura, rutas y enriquecimiento (R3,R5,R6,R7,R10) |
| R7 | `apps/api/src/alert-catalog/application/upsert-alert-catalog.use-case.test.ts::R7: crear o editar audita actor, acción, objetivo y resumen sin secretos` + `apps/api/src/alert-catalog/infrastructure/alert-catalog-audit.integration.test.ts::R7: la escritura del catálogo queda en audit_log sin secretos` | `c86d42a` + `7272c42` + `dcef7d6` feat(alert-catalog): infraestructura, rutas y enriquecimiento (R3,R5,R6,R7,R10) |
| R8 | `apps/web/tests/catalog-severity.spec.ts::R8: severidad y protocolo en el tablero` (Playwright: distintivo en cola, marca pendiente, checklist sin persistencia, meta y hora de México) | `4a73b00` feat(web): severidad, protocolo y administración del catálogo (R8,R9) |
| R9 | `apps/web/tests/admin-catalog.spec.ts::R9: administración del catálogo` (Playwright: admin edita con confirmación, monitorista/anónimo ocultos y bloqueados, 401 reabre login, 403 avisa) | `4a73b00` feat(web): severidad, protocolo y administración del catálogo (R8,R9) |
| R10 | `apps/api/src/alert-catalog/alert-catalog-module.test.ts::R10: módulo alert-catalog en Clean Architecture con audit_log reutilizado` (dominio, matriz, infra, arquitectura y sin secretos) | C1 + `7272c42` + `dcef7d6` feat(alert-catalog): infraestructura, rutas y enriquecimiento (R3,R5,R6,R7,R10) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
