---
feature: "event-worker"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[event-worker]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/config/worker-config.test.ts::R1: la configuración del worker expone el tamaño de lote` + `apps/api/src/processing/infrastructure/drizzle-event-queue.integration.test.ts::R1: reclamar hasta WORKER_BATCH_SIZE en FIFO con SKIP LOCKED` | `1ecd504` feat(processing): worker config (R1,R8,R11); `5234b1e` feat(processing): claim batch with SKIP LOCKED (R1,R10) |
| R2 | `apps/api/src/processing/domain/classification.test.ts::R2: la forma del payload decide lectura, alerta o desconocido` | `1c5f64b` feat(processing): classify and tolerant date parsing (R2,R5) |
| R3 | pendiente | pendiente |
| R4 | pendiente | pendiente |
| R5 | `apps/api/src/processing/domain/tolerant-date.test.ts::R5: el parser acepta epoch, ISO con o sin zona y fechas extremas` | `1c5f64b` feat(processing): classify and tolerant date parsing (R2,R5) |
| R6 | pendiente | pendiente |
| R7 | pendiente | pendiente |
| R8 | `apps/api/src/config/worker-config.test.ts::R8: la configuración del worker expone el tope de reintentos` | `1ecd504` feat(processing): worker config (R1,R8,R11) |
| R9 | pendiente | pendiente |
| R10 | `apps/api/src/processing/infrastructure/drizzle-event-queue.integration.test.ts::R10: resetear processing a pending al arrancar` | `5234b1e` feat(processing): claim batch with SKIP LOCKED (R1,R10) |
| R11 | `apps/api/src/config/worker-config.test.ts::R11: la configuración del worker expone habilitado e intervalo` | `1ecd504` feat(processing): worker config (R1,R8,R11) |
| R12 | `apps/api/src/processing/domain/normalize.test.ts::R12: desconocidos se ignoran, faltantes son null y raw queda íntegro` | `1c5f64b` feat(processing): classify and tolerant date parsing (R2,R5) |
| R13 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
