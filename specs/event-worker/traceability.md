---
feature: "event-worker"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[event-worker]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/config/worker-config.test.ts::R1: la configuración del worker expone el tamaño de lote` | `1ecd504` feat(processing): worker config (R1,R8,R11) |
| R2 | pendiente | pendiente |
| R3 | pendiente | pendiente |
| R4 | pendiente | pendiente |
| R5 | pendiente | pendiente |
| R6 | pendiente | pendiente |
| R7 | pendiente | pendiente |
| R8 | `apps/api/src/config/worker-config.test.ts::R8: la configuración del worker expone el tope de reintentos` | `1ecd504` feat(processing): worker config (R1,R8,R11) |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | `apps/api/src/config/worker-config.test.ts::R11: la configuración del worker expone habilitado e intervalo` | `1ecd504` feat(processing): worker config (R1,R8,R11) |
| R12 | pendiente | pendiente |
| R13 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
