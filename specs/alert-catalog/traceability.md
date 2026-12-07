---
feature: "alert-catalog"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[alert-catalog]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/alert-catalog/infrastructure/alert-catalog-schema.integration.test.ts::R1: tabla alert_catalog con columnas y constraints` | C1 feat(alert-catalog): tabla alert_catalog y permiso catalog:manage (R1,R10) |
| R2 | pendiente | pendiente |
| R3 | pendiente | pendiente |
| R4 | pendiente | pendiente |
| R5 | pendiente | pendiente |
| R6 | pendiente | pendiente |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | `apps/api/src/alert-catalog/alert-catalog-module.test.ts::R10: módulo alert-catalog en Clean Architecture con audit_log reutilizado` (dominio y matriz; se extiende con infra en C3) | C1 feat(alert-catalog): tabla alert_catalog y permiso catalog:manage (R1,R10) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
