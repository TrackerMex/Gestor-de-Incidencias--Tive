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
| R4 | `apps/api/src/db/db-raw-queue.integration.test.ts::R4: tive_events_raw con receipt_id único y ciclo de cola` | `4ce7c19` feat(db): raw events queue table (R4,R5) |
| R5 | `apps/api/src/db/db-raw-queue.integration.test.ts::R5: payload con campos desconocidos se guarda íntegro` | `4ce7c19` feat(db): raw events queue table (R4,R5) |
| R6 | `apps/api/src/db/db-telemetry.integration.test.ts::R6: readings únicas por (device_id, entry_time)` | `39544ce` feat(db): readings and alerts tables (R6,R7) |
| R7 | `apps/api/src/db/db-telemetry.integration.test.ts::R7: alerts únicas por (alert_id, is_closed)` | `39544ce` feat(db): readings and alerts tables (R6,R7) |
| R8 | `apps/api/src/db/db-ops.integration.test.ts::R8: incidents, eventos en cascada y nulabilidades fijadas` | `d7172a9` feat(db): incidents, users and checkpoints (R8,R9,R10) |
| R9 | `apps/api/src/db/db-ops.integration.test.ts::R9: users con id uuid, roles y email único por lower()` | `d7172a9` feat(db): incidents, users and checkpoints (R8,R9,R10) |
| R10 | `apps/api/src/db/db-ops.integration.test.ts::R10: sync_checkpoints clave-valor con cursor` | `d7172a9` feat(db): incidents, users and checkpoints (R8,R9,R10) |
| R11 | `apps/api/src/db/db-audit.integration.test.ts::R11: índices por device_id, shipment_id y fecha` | `55fda70` feat(db): query indexes and timestamptz audit (R11,R12) |
| R12 | `apps/api/src/db/db-audit.integration.test.ts::R12: todas las fechas en timestamptz` | `55fda70` feat(db): query indexes and timestamptz audit (R11,R12) |
| R13 | `apps/api/src/db/db-tooling.test.ts::R13: drizzle fijado con versiones exactas y script db:migrate` | `998ae8b` feat(db): drizzle toolchain, migrate runner and empty tables (R1,R2,R3,R13,R14); `fb9f03e` feat(db): allow esbuild builds for drizzle-kit (R13) |
| R14 | `apps/api/src/db/db-tooling.test.ts::R14: esquema y cliente fijos en apps/api/src/db/` | `998ae8b` feat(db): drizzle toolchain, migrate runner and empty tables (R1,R2,R3,R13,R14) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
