---
feature: "webhook-receiver"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[webhook-receiver]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/api/src/ingestion/infrastructure/tive-signature.test.ts::R1: la firma es válida si y solo si v1 = Base64(HMAC-SHA256(secret, t + "." + rawBody))` | `9dc3346` feat(ingestion): verify Tive HMAC signature (R1) |
| R2 | `apps/api/src/ingestion/infrastructure/ingestion.routes.test.ts::R2: firma inválida o ausente con secreto configurado → 401 sin escribir` | `13b39a7` feat(ingestion): webhook route, config and save orchestration (R2,R3,R5) |
| R3 | `apps/api/src/config/config.test.ts::R3: sección opcional de ingesta (sin secreto la API arranca con el webhook cerrado)` + `apps/api/src/main.boot.test.ts::R3: la API arranca sin secreto con la ingesta deshabilitada` | `13b39a7` feat(ingestion): webhook route, config and save orchestration (R2,R3,R5) |
| R4 | `apps/api/src/ingestion/application/save-reception.use-case.test.ts::R4: el caso de uso confirma después de guardar en el primario` + `apps/api/src/ingestion/infrastructure/drizzle-receipt-store.integration.test.ts::R4: el adaptador persiste en tive_events_raw tras confirmar` (+ `R4: firma válida y objeto JSON → 200 después de confirmar` en `ingestion.routes.test.ts`, commit `13b39a7`) | `13b39a7` + `f43fecf` feat(ingestion): persist receipts in Postgres (R4) |
| R5 | `apps/api/src/ingestion/infrastructure/ingestion.routes.test.ts::R5: cuerpo inválido con firma válida → 400 sin escribir` (+ parseo en `request-body.test.ts`, ver R11) | `13b39a7` feat(ingestion): webhook route, config and save orchestration (R2,R3,R5) |
| R6 | `apps/api/src/ingestion/infrastructure/file-spool.test.ts::R6: el respaldo guarda receipt_id, received_at y bytes durables` (+ derivación al respaldo en `save-reception.use-case.test.ts`, commit `13b39a7`) | `13b39a7` + `f2584fe` feat(ingestion): durable disk spool (R6) |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | `apps/api/src/ingestion/infrastructure/request-body.test.ts::R11: el cuerpo HTTP está limitado a 1 MiB` (+ `R5: el cuerpo debe ser un objeto JSON UTF-8 válido (parseo)`) | `e407491` feat(ingestion): bounded body reader and JSON object check (R11) |

El implementer actualiza las filas al introducir cada test y su commit
`feat(<scope>): <desc> (R1,R2)`. El reviewer comprueba que cada R-id
tenga evidencia y que no queden filas pendientes. Ver
[[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
