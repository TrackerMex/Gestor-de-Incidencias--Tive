---
feature: "tive-alert-supervision"
status: approved        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[tive-alert-supervision]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/tive-supervision/infrastructure/supervision.routes.test.ts::R1 all routes require an active admin before any provider call` | `14efcb0 feat(tive): scope read-only runs and progress to admin sessions (R1,R2,R3,R4,R5,R11)` |
| R2 | `apps/api/src/tive-supervision/infrastructure/supervision.routes.test.ts::R2 R3 reject forged selections and cross-origin starts, deduplicate opaque keys` | `14efcb0 feat(tive): scope read-only runs and progress to admin sessions (R1,R2,R3,R4,R5,R11)` |
| R3 | `apps/api/src/tive-supervision/application/inspect.test.ts::R3 (#29): rechaza recursos de otra cuenta y aísla IDs y referencias` | `0aafecc feat(tive): supervise account resources in bounded resumable batches (R3,R4,R5,R11)` |
| R4 | `apps/api/src/tive-supervision/infrastructure/supervision.routes.test.ts::R4 R5 R11 progress, session isolation, double submission, denied vs empty and expiry` | `14efcb0 feat(tive): scope read-only runs and progress to admin sessions (R1,R2,R3,R4,R5,R11)` |
| R5 | `apps/api/src/tive-supervision/application/inspect.test.ts::R5 (#29): distinción de acceso denegado, error, vacío y parcial con espera` | `0aafecc feat(tive): supervise account resources in bounded resumable batches (R3,R4,R5,R11)` |
| R6 | `apps/api/src/tive-supervision/domain/project.test.ts::R6 R11: inventario de lista y detalle preserva ausencias, falsos y ceros sin datos privados` | `6f62251 feat(tive): project coverage by stage and exact REST alert groups (R6,R7,R8,R9)` |
| R7 | `apps/api/src/tive-supervision/domain/project.test.ts::R7: cada regla cuenta solo en su etapa y las referencias parciales preservan evidencia positiva` | `6f62251 feat(tive): project coverage by stage and exact REST alert groups (R6,R7,R8,R9)` |
| R8 | `apps/api/src/tive-supervision/domain/project.test.ts::R8: solo la falta verificada en ambas vías del tramo activo tiene prioridad` | `6f62251 feat(tive): project coverage by stage and exact REST alert groups (R6,R7,R8,R9)` |
| R9 | `apps/api/src/tive-supervision/domain/project.test.ts::R9: agrupa doce alertas en seis pares y deduplica la misma alerta observada por dos fuentes` | `6f62251 feat(tive): project coverage by stage and exact REST alert groups (R6,R7,R8,R9)` |
| R10 | `apps/web/tests/tive-supervision.spec.ts::R2 R5 R10 R12 selección por teclado, búsqueda y aislamiento 360 light` | `7191661 feat(web): supervise account coverage and duplicate alerts in administration (R1,R2,R4,R5,R6,R7,R8,R9,R10,R11,R12)` |
| R11 | `apps/api/src/tive-supervision/infrastructure/supervision.routes.test.ts::R11 role lost during work discards reports and stops pending accounts` | `14efcb0 feat(tive): scope read-only runs and progress to admin sessions (R1,R2,R3,R4,R5,R11)` |
| R12 | `apps/web/tests/tive-supervision.spec.ts::R2 R5 R10 R12 selección por teclado, búsqueda y aislamiento 360 light` | `7191661 feat(web): supervise account coverage and duplicate alerts in administration (R1,R2,R4,R5,R6,R7,R8,R9,R10,R11,R12)` y `796dfa0 fix(web): include status and counts in accessible supervision names (R12)` |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
