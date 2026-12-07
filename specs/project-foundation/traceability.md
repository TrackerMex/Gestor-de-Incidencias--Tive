---
feature: "project-foundation"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[project-foundation]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `tests/workspace-install.integration.test.ts::R1: pnpm install --frozen-lockfile instala el workspace` | `26b2090` feat(foundation): pnpm workspace with pinned toolchain, test and typecheck scripts |
| R2 | `tests/toolchain.test.ts::R2: toolchain fijada en el package.json raíz` | `26b2090` feat(foundation): pnpm workspace with pinned toolchain, test and typecheck scripts |
| R3 | pendiente | pendiente |
| R4 | pendiente | pendiente |
| R5 | pendiente | pendiente |
| R6 | pendiente | pendiente |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | `tests/test-scripts.test.ts::R10: pnpm test ejecuta node:test sobre los tests unitarios del workspace` | `26b2090` feat(foundation): pnpm workspace with pinned toolchain, test and typecheck scripts |
| R11 | `tests/test-scripts.test.ts::R11: pnpm typecheck ejecuta tsc --noEmit estricto en todo el workspace` | `26b2090` feat(foundation): pnpm workspace with pinned toolchain, test and typecheck scripts |
| R12 | pendiente | pendiente |
| R13 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
