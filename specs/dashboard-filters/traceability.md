---
feature: "dashboard-filters"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[dashboard-filters]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/alert-catalog/infrastructure/alert-catalog-severity-sql.integration.test.ts::R1: severitySqlPredicate coincide con ResolveAlertCatalogEntry` (+ `GET /api/dashboard/incidents` en C3) | C2 feat(alert-catalog): expresión SQL de severidad equivalente (R1,R2) + C3 feat(dashboard): filtros, búsqueda y vistas (R1) |
| R2 | `apps/api/src/alert-catalog/infrastructure/alert-catalog-severity-sql.integration.test.ts::R1` (base de KPIs) + `GET /api/dashboard/kpis` en C4 | C2 feat(alert-catalog): expresión SQL de severidad equivalente (R1,R2) + C4 feat(dashboard): KPIs coherentes con filtros (R2) |
| R3 | pendiente | pendiente |
| R4 | pendiente | pendiente |
| R5 | pendiente | pendiente |
| R6 | pendiente | pendiente |
| R7 | `apps/api/src/db/dashboard-indexes.integration.test.ts::R7: la migración crea los índices compartidos sin duplicar` | C1 feat(dashboard): permiso incidents:export e índices compartidos (R7,R10) |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | `apps/api/src/auth/application/permissions.test.ts::R10: matriz de permisos con incidents:export` + `apps/api/src/architecture.test.ts` | C1 feat(dashboard): permiso incidents:export e índices compartidos (R7,R10) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
