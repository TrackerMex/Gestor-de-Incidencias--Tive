---
feature: "dashboard-filters"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[dashboard-filters]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `alert-catalog-severity-sql.integration.test.ts::R1` + `incident-filters.integration.test.ts::R1` + `dashboard-cursor.test.ts::R1` | C2 + C3 `20c45cd` |
| R2 | severidad-sql `::R1` (base) + `dashboard-kpis.integration.test.ts::R2` | C2 + C4 `3350db4` |
| R3 | `dashboard-filters.spec.ts::R3` | C6 `c03b8ff` + fix `7701b04` |
| R4 | `incident-export.test.ts::R4` + `incident-export.integration.test.ts::R4` | C5 `d6f1d2f` |
| R5 | `dashboard-export-config.test.ts::R5` + `spreadsheet-cell.test.ts::R5` + `excel-export-workbook.test.ts::R5` | C5 `d6f1d2f` |
| R6 | `incident-export.integration.test.ts::R4` (fila `audit_log` con filtros, `rowCount`, `truncated`) | C5 `d6f1d2f` |
| R7 | `apps/api/src/db/dashboard-indexes.integration.test.ts::R7: la migración crea los índices compartidos sin duplicar` | C1 feat(dashboard): permiso incidents:export e índices compartidos (R7,R10) |
| R8 | `dashboard-export.spec.ts::R8` | C6 `c03b8ff` + fix `7701b04` |
| R9 | `dashboard-a11y.spec.ts::R9` | C6 `c03b8ff` + fix `7701b04` |
| R10 | `apps/api/src/auth/application/permissions.test.ts::R10: matriz de permisos con incidents:export` + `apps/api/src/architecture.test.ts` | C1 feat(dashboard): permiso incidents:export e índices compartidos (R7,R10) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
