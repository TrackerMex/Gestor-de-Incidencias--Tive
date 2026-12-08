---
feature: "alert-status-sync"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[alert-status-sync]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/api/src/incidents/infrastructure/operator-routes.test.ts::R1: requireAuth y permiso protegen las rutas operativas` | C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |
| R2 | `apps/api/src/incidents/application/transition-policy.test.ts::R2: Atender avanza open a in_progress con objetivo 1` + `apps/api/src/incidents/infrastructure/operator-store.integration.test.ts::R2: Atender cambia a in_progress con objetivo 1 y conserva closed_at` | C2 + C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |
| R3 | `apps/api/src/incidents/application/transition-policy.test.ts::R3: Resolver admite open e in_progress con objetivo 2` + `apps/api/src/incidents/infrastructure/operator-store.integration.test.ts::R3: Resolver admite open e in_progress con objetivo 2 y notas obligatorias` | C2 + C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |
| R4 | `apps/api/src/incidents/infrastructure/operator-routes.test.ts::R4: acuse inmediato con syncStatus y 200/202 según ejecutabilidad` + `apps/api/src/incidents/infrastructure/operator-store.integration.test.ts::R4: la transacción revierte todo ante un fallo local` | C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |
| R5 | `apps/api/src/incidents/application/operator-validation.use-case.test.ts::R6: los comandos validan forma y actor antes de mutar` (observación válida/inválida sin mutar) + `apps/api/src/incidents/infrastructure/operator-store.integration.test.ts::R5: observaciones con autor y hora sin tocar estado ni Tive` | C2 + C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |
| R6 | `apps/api/src/incidents/application/operator-validation.use-case.test.ts::R6: los comandos validan forma y actor antes de mutar` + `apps/api/src/incidents/infrastructure/operator-store.integration.test.ts::R6: idempotencia y concurrencia contra Postgres` + `apps/api/src/incidents/infrastructure/operator-routes.test.ts::R6: idempotencia y conflictos en Atender` | C2 + C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |
| R7 | `apps/api/src/incidents/infrastructure/operator-store.integration.test.ts::R7: evento y auditoría comparten actor, incidencia y hora sin secretos` | C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |
| R8 | `apps/api/src/incidents/infrastructure/operator-store.integration.test.ts::R8: sin destino válido se confirma local sin PUT` | C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |
| R9 | `apps/api/src/incidents/application/dispatch-outbox.use-case.test.ts::R9: DispatchOutboxJob entrega con el cliente de #5 y confirma synced` | C4 feat(incidents): dispatcher y consumidor del outbox (R9,R10,R11) |
| R10 | `apps/api/src/incidents/application/dispatch-outbox.use-case.test.ts::R10: reintentos durables con backoff y agotamiento` | C4 feat(incidents): dispatcher y consumidor del outbox (R9,R10,R11) |
| R11 | `apps/api/src/incidents/application/dispatch-outbox.use-case.test.ts::R11: objetivo vigente, serialización y recuperación` + `apps/api/src/incidents/infrastructure/outbox-claim.integration.test.ts::R11: el outbox se reclama en exclusiva y se recupera tras interrupciones` + `apps/api/src/incidents/infrastructure/outbox-consumer.test.ts::R11: runOutboxLoop despacha y respeta la parada` | C4 feat(incidents): dispatcher y consumidor del outbox (R9,R10,R11) |
| R12 | pendiente | pendiente |
| R13 | `apps/api/src/incidents/application/resolve-protocol.use-case.test.ts::R13: el cierre guiado valida pasos contra el catálogo vigente` + `apps/api/src/incidents/infrastructure/operator-store.integration.test.ts::R3: resolver con checklist incompleto persiste el estado de cada paso` | C2 + C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |
| R14 | pendiente | pendiente |
| R15 | `apps/api/src/incidents/infrastructure/incident-sync-schema.integration.test.ts::R15: tablas incident_action_receipts e incident_tive_outbox versionadas` (+ orden total con `seq` en `0009`) | C1 feat(incidents): recibos y outbox con migración versionada (R15) + C4b feat(incidents): orden total del outbox con seq (R11,R16) |
| R16 | `apps/api/src/incidents/application/operator-validation.use-case.test.ts::R16: reprogramar exige admin vigente` (403 monitorista sin mutar; UUID inválidos) + `apps/api/src/incidents/infrastructure/operator-store.integration.test.ts::R16: reprogramar exige admin, fallo vigente y destino válido` | C2 + C3 feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16) |

El implementer actualiza esta tabla tras cada commit. El reviewer verifica que cada test nombre su R-id y que no queden filas pendientes. Ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
