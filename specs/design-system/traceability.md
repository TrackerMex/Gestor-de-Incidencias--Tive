---
feature: "design-system"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[design-system]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | pendiente | pendiente |
| R2 | pendiente | pendiente |
| R3 | pendiente | pendiente |
| R4 | pendiente | pendiente |
| R5 | pendiente | pendiente |
| R6 | pendiente | pendiente |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | pendiente | pendiente |
| R12 | pendiente | pendiente |
| R13 | pendiente | pendiente |
| R14 | pendiente | pendiente |
| R15 | pendiente | pendiente |
| R16 | pendiente | pendiente |
| R17 | pendiente | pendiente |
| R18 | pendiente | pendiente |
| R19 | pendiente | pendiente |
| R20 | pendiente | pendiente |
| R21 | pendiente | pendiente |
| R22 | pendiente | pendiente |
| R23 | pendiente | pendiente |
| R24 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda «pendiente».
Convención de commit: `feat(design-system): <desc> (R1,R2)` o `refactor(design-system): <desc> (R14)`. Los tests nombran el R-id como `R1 (#22): …`.
R23 se cumple en cada PR de las fases 1–5. Su fila cita la ejecución de `./init.sh` y el `git diff` vacío de referencias de cada PR.
R24 se cumple en cada PR de #22. Su fila cita `tests-hygiene.test.ts::R24 (#22)` y `pnpm fmt:check` dentro de `./init.sh`.
El implementer actualiza esta tabla tras cada commit, y el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
