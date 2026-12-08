---
feature: "analytics"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[analytics]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `analytics-period.test.ts::R1` + `get-analytics.use-case.test.ts::R1` (+ endpoint en C5) | C2 `3f054c9` |
| R2 | `drizzle-analytics-repository.integration.test.ts::R2` | C3 `eeb786c` |
| R3 | `drizzle-analytics-repository.integration.test.ts::R3` | C3 `eeb786c` |
| R4 | `drizzle-analytics-repository.integration.test.ts::R4` | C4 `49bdbe3` |
| R5 | `analytics-config.test.ts::R5` (+ integración en C3) | C1 `0f08407` |
| R6 | `drizzle-analytics-repository.integration.test.ts::R6` | C3 `eeb786c` |
| R7 | `drizzle-analytics-repository.integration.test.ts::R7` | C3 `eeb786c` |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | `analytics-module.test.ts::R10` | C2 `3f054c9` |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
