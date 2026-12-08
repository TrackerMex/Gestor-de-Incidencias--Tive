---
feature: "ui-console"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[ui-console]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `ui-console.spec.ts::R1` | C1 `7c3198f` |
| R2 | `ui-console.spec.ts::R2` | C2 `7c3198f` |
| R3 | `ui-console.spec.ts::R3` | C2 `7c3198f` |
| R4 | `ui-console.spec.ts::R4` | C2 `7c3198f` |
| R5 | `ui-theme.spec.ts::R5` | C1 `392510c` |
| R6 | `ui-theme.spec.ts::R6` | C1 `392510c` |
| R7 | `ui-console.spec.ts::R7` + `shortcuts.test.ts::R7` | C3 `8175d76` |
| R8 | `ui-responsive.spec.ts::R8` | C4 `f429c1a` |
| R9 | `ui-paginas.spec.ts::R9` + suites #9/#12/#7/#15 en verde | C5 `528fa79` |
| R10 | `ui-login.spec.ts::R10` | C6 `6fffbdf` |
| R11 | suites #9–#15 + ui-* en verde (`./init.sh`) | C11 `0145775` |
| R12 | `ui-a11y.spec.ts::R12` + capturas `tests/screenshots/` | C11 `0145775` |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
