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
| R3 | `apps/api/src/processing/domain/normalize.test.ts::R3: normaliza lecturas con mapeo, fallbacks e id de dispositivo` + `apps/api/src/processing/infrastructure/drizzle-telemetry.integration.test.ts::R3: upsert de readings con precisión y sin duplicar` | `1c5f64b` + `17fc3b1` feat(processing): normalize and upsert readings/alerts (R3,R4,R12) |
| R4 | `apps/api/src/processing/domain/normalize.test.ts::R4: normaliza alertas con identidad (alert_id, is_closed)` + `apps/api/src/processing/infrastructure/drizzle-telemetry.integration.test.ts::R4: upsert de alerts por (alert_id, is_closed)` | `1c5f64b` + `17fc3b1` feat(processing): normalize and upsert readings/alerts (R3,R4,R12) |
| R5 | `apps/api/src/processing/domain/tolerant-date.test.ts::R5: el parser acepta epoch, ISO con o sin zona y fechas extremas` | `1c5f64b` feat(processing): classify and tolerant date parsing (R2,R5) |
| R6 | `apps/api/src/incidents/application/manage-incident.use-case.test.ts::R6: abrir incidencia ante alerta nueva, sin reabrir ante tardías` + `apps/api/src/incidents/infrastructure/drizzle-incidents.integration.test.ts::R6: apertura crea la incidencia con opened_at y evento opened` | `639cd45` feat(incidents): open/close lifecycle without reopening (R6,R7) |
| R7 | `apps/api/src/incidents/application/manage-incident.use-case.test.ts::R7: cerrar fija closed_at sin resolver y sin limpiar tardíos` + `apps/api/src/incidents/infrastructure/drizzle-incidents.integration.test.ts::R7: cierre fuera de orden y sin resolver` | `639cd45` feat(incidents): open/close lifecycle without reopening (R6,R7) |
| R8 | `apps/api/src/config/worker-config.test.ts::R8: la configuración del worker expone el tope de reintentos` + `apps/api/src/processing/infrastructure/drizzle-event-queue.integration.test.ts::R8: marcar done / pending / error con attempts y motivo` + `apps/api/src/processing/application/process-event.use-case.test.ts::R8: el worker marca done o reintenta con tope` + `apps/api/src/processing/infrastructure/process-event.integration.test.ts::R8: el veneno no aborta el lote y el tope aparca en error` | `1ecd504` + `5234b1e` + `d951cd9` feat(processing): process-event orchestration with retries (R8,R9) |
| R9 | `apps/api/src/processing/infrastructure/process-event.integration.test.ts::R9: procesar dos veces no duplica nada` | `d951cd9` feat(processing): process-event orchestration with retries (R8,R9) |
| R10 | `apps/api/src/processing/infrastructure/drizzle-event-queue.integration.test.ts::R10: resetear processing a pending al arrancar` | `5234b1e` feat(processing): claim batch with SKIP LOCKED (R1,R10) |
| R11 | `apps/api/src/config/worker-config.test.ts::R11: la configuración del worker expone habilitado e intervalo` + `apps/api/src/processing/application/run-worker-cycle.use-case.test.ts::R11` y `apps/api/src/processing/infrastructure/worker-loop.test.ts::R11` (ciclo acotado, bucle con reloj falso) + `apps/api/src/main.worker.integration.test.ts::R11: el worker arranca con la API y procesa la cola` | `1ecd504` + `8aae7e4` feat(processing): worker loop wiring and module tests (R11,R12,R13) |
| R12 | `apps/api/src/processing/domain/normalize.test.ts::R12: desconocidos se ignoran, faltantes son null y raw queda íntegro` + `apps/api/src/processing/infrastructure/drizzle-telemetry.integration.test.ts::R12: raw íntegro en la base y desconocidos fuera de columnas` | `1c5f64b` + `17fc3b1` feat(processing): normalize and upsert readings/alerts (R3,R4,R12) |
| R13 | `apps/api/src/processing/processing-module.test.ts::R13: processing/ e incidents/ tienen capas limpias` | `8aae7e4` feat(processing): worker loop wiring and module tests (R11,R12,R13) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
