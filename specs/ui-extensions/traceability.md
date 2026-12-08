---
feature: "ui-extensions"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[ui-extensions]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/web/tests/ui-extensions.spec.ts::R1 R5 R6 R14 R15 R16: muro público` | `2848ceb integración en pantallas` |
| R2 | `apps/web/src/lib/ui-extensions.test.ts::R2 R3: el reloj cruza la medianoche de México` | `af92868 piezas autónomas` |
| R3 | `apps/web/src/lib/ui-extensions.test.ts::R2 R3: el reloj cruza la medianoche de México` | `af92868 piezas autónomas` |
| R4 | `apps/web/src/lib/ui-extensions.test.ts::R4 R11: paginar ambos estados abiertos` | `af92868 piezas autónomas` |
| R5 | `apps/web/src/lib/ui-extensions.test.ts::R5: cinta pública de fases + apps/web/tests/ui-extensions.spec.ts::muro público` | `2848ceb integración en pantallas` |
| R6 | `apps/web/src/lib/ui-extensions.test.ts::R6: concentrar señales en una relectura + apps/web/tests/ui-extensions.spec.ts::muro público` | `2848ceb integración en pantallas` |
| R7 | `apps/web/src/lib/ui-extensions.test.ts::R7 R8 R13: permisos, elección inicial + apps/web/tests/ui-extensions.spec.ts::cierre guiado` | `2848ceb integración en pantallas` |
| R8 | `apps/web/tests/ui-extensions.spec.ts::R7 R8 R10 R14 R15 R16: cierre guiado` | `2848ceb integración en pantallas` |
| R9 | `apps/web/src/lib/ui-extensions.test.ts::R9: reintento idéntico conserva la clave` | `af92868 piezas autónomas` |
| R10 | `apps/web/src/lib/ui-extensions.test.ts::R10: al cerrar se prefiere el disparador visible + apps/web/tests/ui-extensions.spec.ts::cierre guiado` | `2848ceb integración en pantallas` |
| R11 | `apps/web/src/lib/ui-extensions.test.ts::R11 R12: navegación de Guardia + apps/web/tests/ui-extensions.spec.ts::Guardia` | `2848ceb integración en pantallas` |
| R12 | `apps/web/src/lib/ui-extensions.test.ts::R12 R13: Histórico conserva el filtro elegido + apps/web/tests/ui-extensions.spec.ts::Guardia` | `2848ceb integración en pantallas` |
| R13 | `apps/web/tests/ui-extensions.spec.ts::R11 R12 R13 R14 R15 R16: Guardia` | `2848ceb integración en pantallas` |
| R14 | `apps/web/tests/ui-extensions.spec.ts::muro, cierre guiado y Guardia (axe, ambos temas)` | `2848ceb integración en pantallas` |
| R15 | `apps/web/tests/ui-extensions.spec.ts::muro, cierre guiado y Guardia (teclado y foco)` | `2848ceb integración en pantallas` |
| R16 | `apps/web/tests/ui-extensions.spec.ts::muro, cierre guiado y Guardia (capturas en apps/web/tests/screenshots/)` | `2848ceb integración en pantallas` |

Actualizar cada fila tras el commit que cumple su requisito. El reviewer registra la comparación visual de R15 y valida la trazabilidad según [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
