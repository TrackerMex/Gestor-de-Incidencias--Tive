---
feature: "tive-location-mapping"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[tive-location-mapping]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R1 (#24): trackerData con la forma real (coordinates, location string, locationMethod)` | `95aa052` feat(tive-location-mapping): map trackerData location from the real REST shape (R1) |
| R2 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R2 (#24): reglas tolerantes de la ubicación de un punto de trackerData` | `f073b23` feat(tive-location-mapping): tolerant location rules for trackerData points (R2) |
| R3 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R3 (#24): objeto de ubicación compartido y dirección compuesta` | `9981c0e` feat(tive-location-mapping): shared location object with composed address (R3) |
| R4 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R4 (#24): lastLocation del dispositivo y estado del dispositivo con la forma real` | `ccb639d` feat(tive-location-mapping): device lastLocation and device status battery fallback (R4) |
| R5 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R5 (#24): estado del envío con la forma real` | `964028d` fix(tive-location-mapping): read shipment status measures and location from the real shape (R5) |
| R6 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R6 (#24): publicShipmentId en las alertas REST` | `72547d8` feat(tive-location-mapping): expose publicShipmentId on REST alerts (R6) |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | pendiente | pendiente |
| R12 | pendiente | pendiente |
| R13 | pendiente | pendiente |
| R14 | pendiente | pendiente |
| R15 | pendiente | pendiente |
| R16 | pendiente | pendiente |
| R17 | pendiente | pendiente |
| R18 | pendiente | pendiente |
| R19 | pendiente | pendiente |
| R20 | pendiente | pendiente |
| R21 | pendiente | pendiente |
| R22 | pendiente | pendiente |
| R23 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
R14 se cubre con la evidencia de `progress/impl_tive-location-mapping.md`, no con un test. Su fila cita esa evidencia y el commit que la registra.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
