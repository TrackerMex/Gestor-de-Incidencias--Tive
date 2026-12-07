---
feature: "tive-api-client"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[tive-api-client]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/config/tive-config.test.ts::R1: loadTiveConfig lee credenciales de Tive solo del entorno recibido` | `50569d0` feat(tive-api): Tive config loader (R1) |
| R2 | `apps/api/src/tive-api/infrastructure/tive-token-provider.test.ts::R2: POST /authenticate con client_credentials y parseo de expires_in` | `964cf28` feat(tive-api): token lifecycle with single-flight (R2,R3) |
| R3 | `apps/api/src/tive-api/infrastructure/tive-token-provider.test.ts::R3: un solo token compartido, single-flight y renovación preventiva` | `964cf28` feat(tive-api): token lifecycle with single-flight (R2,R3) |
| R4 | pendiente | pendiente |
| R5 | pendiente | pendiente |
| R6 | pendiente | pendiente |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | pendiente | pendiente |
| R12 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
