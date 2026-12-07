---
feature: "webhook-receiver"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[webhook-receiver]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/api/src/ingestion/infrastructure/tive-signature.test.ts::R1: la firma es válida si y solo si v1 = Base64(HMAC-SHA256(secret, t + "." + rawBody))` | `9dc3346` feat(ingestion): verify Tive HMAC signature (R1) |
| R2 | pendiente | pendiente |
| R3 | pendiente | pendiente |
| R4 | pendiente | pendiente |
| R5 | pendiente | pendiente |
| R6 | pendiente | pendiente |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | `apps/api/src/ingestion/infrastructure/request-body.test.ts::R11: el cuerpo HTTP está limitado a 1 MiB` (+ `R5: el cuerpo debe ser un objeto JSON UTF-8 válido (parseo)`) | `e407491` feat(ingestion): bounded body reader and JSON object check (R11) |

El implementer actualiza las filas al introducir cada test y su commit
`feat(<scope>): <desc> (R1,R2)`. El reviewer comprueba que cada R-id
tenga evidencia y que no queden filas pendientes. Ver
[[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
