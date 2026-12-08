---
feature: "analytics"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[analytics]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `analytics-period.test.ts::R1` + `get-analytics.use-case.test.ts::R1` + `analytics.routes.test.ts::R1` + `analytics-mount.integration.test.ts::R1` | C2 `3f054c9` + C5 `dd2f23d` |
| R2 | `drizzle-analytics-repository.integration.test.ts::R2` | C3 `eeb786c` |
| R3 | `drizzle-analytics-repository.integration.test.ts::R3` | C3 `eeb786c` |
| R4 | `drizzle-analytics-repository.integration.test.ts::R4` | C4 `49bdbe3` |
| R5 | `analytics-config.test.ts::R5` + `drizzle-analytics-repository.integration.test.ts::R5` (umbral en rankings y `repeatDeviceCount`) | C1 `0f08407` + C3 `eeb786c` |
| R6 | `drizzle-analytics-repository.integration.test.ts::R6` | C3 `eeb786c` |
| R7 | `drizzle-analytics-repository.integration.test.ts::R7` | C3 `eeb786c` |
| R8 | `analytics.spec.ts::R8` | C6 `40f2a08` |
| R9 | `analytics-a11y.spec.ts::R9` | C6 `40f2a08` |
| R10 | `analytics-module.test.ts::R10` | C2 `3f054c9` |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
