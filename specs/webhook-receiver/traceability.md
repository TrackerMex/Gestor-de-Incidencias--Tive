---
feature: "webhook-receiver"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[webhook-receiver]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/api/src/ingestion/infrastructure/tive-signature.test.ts::R1: la firma es válida si y solo si v1 = Base64(HMAC-SHA256(secret, t + "." + rawBody))` (+ no canónica) | `9dc3346` feat(ingestion): verify Tive HMAC signature (R1); `b984d1f` fix(ingestion): require canonical Base64 in signature check (R1) |
| R2 | `apps/api/src/ingestion/infrastructure/ingestion.routes.test.ts::R2: firma inválida o ausente con secreto configurado → 401 sin escribir` | `13b39a7` feat(ingestion): webhook route, config and save orchestration (R2,R3,R5) |
| R3 | `apps/api/src/config/config.test.ts::R3: sección opcional de ingesta (sin secreto la API arranca con el webhook cerrado)` + `apps/api/src/main.boot.test.ts::R3: la API arranca sin secreto con la ingesta deshabilitada` | `13b39a7` feat(ingestion): webhook route, config and save orchestration (R2,R3,R5) |
| R4 | `apps/api/src/ingestion/application/save-reception.use-case.test.ts::R4: el caso de uso confirma después de guardar en el primario` + `apps/api/src/ingestion/infrastructure/drizzle-receipt-store.integration.test.ts::R4: el adaptador persiste en tive_events_raw tras confirmar` (+ `R4: firma válida y objeto JSON → 200 después de confirmar` en `ingestion.routes.test.ts`, commit `13b39a7`) | `13b39a7` + `f43fecf` feat(ingestion): persist receipts in Postgres (R4) |
| R5 | `apps/api/src/ingestion/infrastructure/ingestion.routes.test.ts::R5: cuerpo inválido con firma válida → 400 sin escribir` (+ parseo en `request-body.test.ts`, ver R11) | `13b39a7` feat(ingestion): webhook route, config and save orchestration (R2,R3,R5) |
| R6 | `apps/api/src/ingestion/infrastructure/file-spool.test.ts::R6: el respaldo guarda receipt_id, received_at y bytes durables` + `::R6/R7: el adaptador crea el directorio privado sin depender del umask` (+ derivación al respaldo en `save-reception.use-case.test.ts`, commit `13b39a7`; + exigencia de `INGESTION_SPOOL_DIR` con ingesta habilitada en `config.test.ts` y `main.boot.test.ts`) | `13b39a7` + `f2584fe` feat(ingestion): durable disk spool (R6); `78e5dd1` fix(ingestion): private spool dir and files regardless of umask (R6,R7); `7f210ed` fix(ingestion): require INGESTION_SPOOL_DIR when ingestion is enabled (R6) |
| R7 | `apps/api/src/ingestion/application/recover-pending.use-case.test.ts::R7: recuperar pendientes conserva receipt_id y retira tras confirmar` + `apps/api/src/ingestion/infrastructure/recovery-loop.test.ts::R7: el ciclo intenta al arrancar y tras cada intervalo` + `apps/api/src/ingestion/infrastructure/recover-pending.integration.test.ts::R7: reinyección con spool y store reales` | `ab70dba` feat(ingestion): recovery loop and idempotent reinsert (R7,R8) |
| R8 | `apps/api/src/ingestion/infrastructure/recover-pending.integration.test.ts::R8: reintentos y recepciones distintas no duplican` (dos solicitudes idénticas con la misma firma → dos filas con `receipt_id` distintos) | `ab70dba` feat(ingestion): recovery loop and idempotent reinsert (R7,R8); `0353ff3` fix(ingestion): identical requests accepted with distinct receipt_ids (R8) |
| R9 | `apps/api/src/ingestion/infrastructure/ingestion-logging.test.ts::R9: fallo real de ambos destinos traduce a BothDestinationsFailedError` (+ mapeo a 500 en `ingestion.routes.test.ts` y `BothDestinationsFailedError` en `save-reception.use-case.test.ts`, commit `13b39a7`) | `13b39a7` + `5422445` feat(ingestion): leak-proof logging and failure mapping (R9,R10) |
| R10 | `apps/api/src/ingestion/infrastructure/ingestion-logging.test.ts::R10: ni respuestas ni logs exponen payload, firma, secretos o errores internos` (clave literal `receipt_id`) | `5422445` feat(ingestion): leak-proof logging and failure mapping (R9,R10); `aca5e74` fix(ingestion): log field named receipt_id per closed list (R10) |
| R11 | `apps/api/src/ingestion/infrastructure/request-body.test.ts::R11: el cuerpo HTTP está limitado a 1 MiB` (+ `R5: el cuerpo debe ser un objeto JSON UTF-8 válido (parseo)`) | `e407491` feat(ingestion): bounded body reader and JSON object check (R11) |

El implementer actualiza las filas al introducir cada test y su commit
`feat(<scope>): <desc> (R1,R2)`. El reviewer comprueba que cada R-id
tenga evidencia y que no queden filas pendientes. Ver
[[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
