---
feature: "data-model"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[data-model]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/db/db-migrate.integration.test.ts::R1: db:migrate crea las 7 tablas desde una base vacía` | `998ae8b` feat(db): drizzle toolchain, migrate runner and empty tables (R1,R2,R3,R13,R14) |
| R2 | `apps/api/src/db/drizzle-journal.test.ts::R2: diario de migraciones íntegro con su SQL` | `998ae8b` feat(db): drizzle toolchain, migrate runner and empty tables (R1,R2,R3,R13,R14) |
| R3 | `apps/api/src/db/db-migrate.integration.test.ts::R3: reejecutar db:migrate no cambia el esquema y sale 0` | `998ae8b` feat(db): drizzle toolchain, migrate runner and empty tables (R1,R2,R3,R13,R14) |
| R4 | pendiente | pendiente |
| R5 | pendiente | pendiente |
| R6 | pendiente | pendiente |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | pendiente | pendiente |
| R12 | pendiente | pendiente |
| R13 | `apps/api/src/db/db-tooling.test.ts::R13: drizzle fijado con versiones exactas y script db:migrate` | `998ae8b` feat(db): drizzle toolchain, migrate runner and empty tables (R1,R2,R3,R13,R14) |
| R14 | `apps/api/src/db/db-tooling.test.ts::R14: esquema y cliente fijos en apps/api/src/db/` | `998ae8b` feat(db): drizzle toolchain, migrate runner and empty tables (R1,R2,R3,R13,R14) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
