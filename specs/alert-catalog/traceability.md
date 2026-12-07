---
feature: "alert-catalog"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[alert-catalog]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/alert-catalog/infrastructure/alert-catalog-schema.integration.test.ts::R1: tabla alert_catalog con columnas y constraints` | C1 feat(alert-catalog): tabla alert_catalog y permiso catalog:manage (R1,R10) |
| R2 | `apps/api/src/alert-catalog/application/list-alert-catalog.use-case.test.ts::R2: initialCatalogEntries trae las 10 categorías con metas de la maqueta` + `apps/api/src/alert-catalog/infrastructure/seed-catalog.integration.test.ts::R2: seedAlertCatalog idempotente con valores de la maqueta` | C2 feat(alert-catalog): casos de uso y seed inicial (R2,R3,R4,R6,R7) |
| R3 | `apps/api/src/alert-catalog/application/resolve-alert-catalog.use-case.test.ts::R3: ResolveAlertCatalogEntry materializa tipos desconocidos como pendientes` | C2 feat(alert-catalog): casos de uso y seed inicial (R2,R3,R4,R6,R7) |
| R4 | `apps/api/src/alert-catalog/application/resolve-alert-catalog.use-case.test.ts::R4: el campo personalizado prioriza la severidad manteniendo protocolo y meta` | C2 feat(alert-catalog): casos de uso y seed inicial (R2,R3,R4,R6,R7) |
| R5 | pendiente | pendiente |
| R6 | `apps/api/src/alert-catalog/application/upsert-alert-catalog.use-case.test.ts::R6: UpsertAlertCatalogEntry valida y persiste con is_default_pending = false` | C2 feat(alert-catalog): casos de uso y seed inicial (R2,R3,R4,R6,R7) |
| R7 | `apps/api/src/alert-catalog/application/upsert-alert-catalog.use-case.test.ts::R7: crear o editar audita actor, acción, objetivo y resumen sin secretos` | C2 feat(alert-catalog): casos de uso y seed inicial (R2,R3,R4,R6,R7) |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | `apps/api/src/alert-catalog/alert-catalog-module.test.ts::R10: módulo alert-catalog en Clean Architecture con audit_log reutilizado` (dominio y matriz; se extiende con infra en C3) | C1 feat(alert-catalog): tabla alert_catalog y permiso catalog:manage (R1,R10) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
