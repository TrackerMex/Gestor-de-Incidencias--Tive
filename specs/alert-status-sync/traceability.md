---
feature: "alert-status-sync"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[alert-status-sync]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | pendiente | pendiente |
| R2 | `apps/api/src/incidents/application/transition-policy.test.ts::R2: Atender avanza open a in_progress con objetivo 1` | C2 feat(incidents): política, casos de uso y validación (R2,R3,R5,R6,R13,R16) |
| R3 | `apps/api/src/incidents/application/transition-policy.test.ts::R3: Resolver admite open e in_progress con objetivo 2` | C2 feat(incidents): política, casos de uso y validación (R2,R3,R5,R6,R13,R16) |
| R4 | pendiente | pendiente |
| R5 | `apps/api/src/incidents/application/operator-validation.use-case.test.ts::R6: los comandos validan forma y actor antes de mutar` (observación válida/inválida sin mutar) | C2 feat(incidents): política, casos de uso y validación (R2,R3,R5,R6,R13,R16) |
| R6 | `apps/api/src/incidents/application/operator-validation.use-case.test.ts::R6: los comandos validan forma y actor antes de mutar` | C2 feat(incidents): política, casos de uso y validación (R2,R3,R5,R6,R13,R16) |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | pendiente | pendiente |
| R12 | pendiente | pendiente |
| R13 | `apps/api/src/incidents/application/resolve-protocol.use-case.test.ts::R13: el cierre guiado valida pasos contra el catálogo vigente` | C2 feat(incidents): política, casos de uso y validación (R2,R3,R5,R6,R13,R16) |
| R14 | pendiente | pendiente |
| R15 | `apps/api/src/incidents/infrastructure/incident-sync-schema.integration.test.ts::R15: tablas incident_action_receipts e incident_tive_outbox versionadas` | C1 feat(incidents): recibos y outbox con migración versionada (R15) |
| R16 | `apps/api/src/incidents/application/operator-validation.use-case.test.ts::R6: los comandos validan forma y actor antes de mutar` (requeue exige admin; monitorista 403 sin mutar) | C2 feat(incidents): política, casos de uso y validación (R2,R3,R5,R6,R13,R16) |

El implementer actualiza esta tabla tras cada commit. El reviewer verifica que cada test nombre su R-id y que no queden filas pendientes. Ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
