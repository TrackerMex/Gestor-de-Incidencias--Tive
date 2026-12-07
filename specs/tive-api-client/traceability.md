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
| R4 | `apps/api/src/tive-api/infrastructure/tive-request.test.ts::R4: 401 invalida, renueva y reintenta una sola vez` | `ae099e6` feat(tive-api): rate limiting and retry policy (R4,R7,R8) |
| R5 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R5: cabeceras y rutas por operación` (+ `R5 (ejecutor)` en `tive-request.test.ts`, commit `ae099e6`) | `e16700d` feat(tive-api): paged operations and tolerant DTOs (R5,R6,R9) |
| R6 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R6: paginación siguiendo next con tope y reescritura de origen` | `e16700d` feat(tive-api): paged operations and tolerant DTOs (R5,R6,R9) |
| R7 | `apps/api/src/tive-api/infrastructure/tive-rate-limiter.test.ts::R7: límite preventivo de 100 req/min por método + plantilla + cuenta` + `apps/api/src/tive-api/infrastructure/tive-request.test.ts::R7: 429 espera Retry-After y reintenta hasta 3 veces` | `ae099e6` feat(tive-api): rate limiting and retry policy (R4,R7,R8) |
| R8 | `apps/api/src/tive-api/infrastructure/tive-request.test.ts::R8: 4xx no reintenta; 5xx/red/timeout reintenta 3 veces con backoff` | `ae099e6` feat(tive-api): rate limiting and retry policy (R4,R7,R8) |
| R9 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R9: serialización de filtros, fechas y tolerancia de esquema` | `e16700d` feat(tive-api): paged operations and tolerant DTOs (R5,R6,R9) |
| R10 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R10: actualización del estado de resolución (PUT …/alerts/{id}/status)` | `90cd3a1` feat(tive-api): alert status update and secret hygiene (R10,R11) |
| R11 | `apps/api/src/tive-api/infrastructure/tive-secret-hygiene.test.ts::R11: ningún error contiene secretos, tokens ni Authorization` | `90cd3a1` feat(tive-api): alert status update and secret hygiene (R10,R11) |
| R12 | `apps/api/src/tive-api/tive-api-module.test.ts::R12: tive-api/ es un módulo sin application/, con domain puro` | `b5d9c54` feat(tive-api): module presence and layering (R12) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
