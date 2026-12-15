---
feature: "tive-alert-presets"
status: approved        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[tive-alert-presets]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/verification/application/audit-accounts.test.ts::R1 without selection only lists accounts` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |
| R2 | `apps/api/src/verification/application/audit-accounts.test.ts::R2 validate unique selections and isolate repeated preset IDs` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |
| R3 | `apps/api/src/tive-api/infrastructure/audit-reader.test.ts::R3: rechaza rutas ajenas y cuentas inválidas antes de autenticar` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |
| R4 | `apps/api/src/tive-api/infrastructure/audit-reader.test.ts::R4: reconstruye páginas en el origen autorizado y conserva resultados parciales` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |
| R5 | `apps/api/src/tive-api/domain/audit-inventory.test.ts::R5: distingue cero, falso y ausencia entre lista y detalle, sin datos libres` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |
| R6 | `apps/api/src/tive-api/domain/audit-inventory.test.ts::R6: infiere una referencia única y contrasta los valores de plataforma sin inferir lux` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |
| R7 | `apps/api/src/tive-api/domain/audit-coverage.test.ts::R7: distingue asignaciones parciales, vacías y desconocidas por dispositivo y tramo` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |
| R8 | `apps/api/src/tive-api/domain/audit-coverage.test.ts::R8: cuenta una vez por entidad y tipo, conserva evidencia parcial y explica ausencias` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |
| R9 | `apps/api/src/tive-api/domain/audit-coverage.test.ts::R9: separa origen REST por fuente sin deducir recepción por webhook` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |
| R10 | `apps/api/src/verification/audit-presets.test.ts::R10 reports per account expose only anonymous evidence, even after an error` | `b58e9cb feat(tive): audit preset inventory and coverage by account in read-only mode (R1,R2,R3,R4,R5,R6,R7,R8,R9,R10)` |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
