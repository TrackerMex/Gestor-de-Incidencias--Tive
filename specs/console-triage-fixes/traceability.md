---
feature: "console-triage-fixes"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[console-triage-fixes]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/dashboard/infrastructure/dashboard-kpis.integration.test.ts::R1 (#21): oldestUnattended es la incidencia open más antigua del conjunto filtrado` (4 tests: in_progress/resueltas/simulación más antiguas, filtro `alertType`, empate por `id`, sin open → `null`) | `993ed2f` fix(console-triage-fixes): «Más antigua sin atender» es la open más antigua, con su propia meta (R1,R2,R3) |
| R2 | `apps/api/src/dashboard/infrastructure/dashboard-kpis.integration.test.ts::R2 (#21): targetMinutes y overTarget salen de la incidencia elegida; la meta no elige` (3 tests: meta amplia frente a corta vencida, sin entrada en catálogo, vencida con su propia meta) | `993ed2f` fix(console-triage-fixes): «Más antigua sin atender» es la open más antigua, con su propia meta (R1,R2,R3) |
| R3 | `apps/web/tests/console-triage-fixes.spec.ts::R3 (#21): franja de Monitoreo, Modo muro y Guardia muestran unas 3 h y la meta de esa incidencia` | `993ed2f` fix(console-triage-fixes): «Más antigua sin atender» es la open más antigua, con su propia meta (R1,R2,R3) |
| R4 | `apps/web/tests/console-triage-fixes.spec.ts::R4 (#21): una señal SSE actualiza el detalle en su sitio, sin «Cargando…» y sin mover el foco` | `fc7af8b` fix(console-triage-fixes): el refresco del detalle no pasa por «Cargando…» ni borra los pasos marcados (R4,R5,R6,R7,R8) |
| R5 | `apps/web/src/lib/protocol-marks.test.ts::R5 (#21): reconcileProtocolMarks concilia las marcas por texto y ordinal` (8 casos); `apps/web/tests/console-triage-fixes.spec.ts::R5 (#21): si el catálogo cambia los pasos, una señal concilia las marcas por texto`; `apps/web/tests/console-triage-fixes.spec.ts::R5 (#21): una marca hecha mientras la respuesta del detalle está retenida sobrevive` | `fc7af8b` fix(console-triage-fixes): el refresco del detalle no pasa por «Cargando…» ni borra los pasos marcados (R4,R5,R6,R7,R8) |
| R6 | `apps/web/tests/console-triage-fixes.spec.ts::R6 (#21): otra incidencia empieza sin marcas y al volver a la anterior tampoco las hay` | `fc7af8b` fix(console-triage-fixes): el refresco del detalle no pasa por «Cargando…» ni borra los pasos marcados (R4,R5,R6,R7,R8) |
| R7 | `apps/web/tests/console-triage-fixes.spec.ts::R7 (#21): si el refresco del detalle falla se conservan datos y marcas, con aviso que se retira al recuperar`; `apps/web/tests/console-triage-fixes.spec.ts::R7 (#21): un error de la telemetría también conserva lo anterior y «Reintentar» lo recupera`; `apps/web/tests/console-triage-fixes.spec.ts::R7 (#21): un 404 del detalle durante el refresco muestra «Incidencia no encontrada»` | `fc7af8b` fix(console-triage-fixes): el refresco del detalle no pasa por «Cargando…» ni borra los pasos marcados (R4,R5,R6,R7,R8) |
| R8 | `apps/web/tests/console-triage-fixes.spec.ts::R8 (#21): el cierre guiado recibe y envía las marcas conservadas tras una señal` | `fc7af8b` fix(console-triage-fixes): el refresco del detalle no pasa por «Cargando…» ni borra los pasos marcados (R4,R5,R6,R7,R8) |
| R9 | `apps/web/tests/console-triage-fixes.spec.ts::R9 (#21): solo la fila abierta lleva aria-current, fondo --selected y barra de 4 px de --accent (dark)` y `(light)` | `e4b73ed` fix(console-triage-fixes): la fila abierta en el detalle se marca con fondo --selected y barra de --accent (R9,R10) |
| R10 | `apps/web/tests/console-triage-fixes.spec.ts::R10 (#21): la selección se distingue del puntero, el foco y el resaltado de alta (dark)` y `(light)`; `apps/web/tests/console-triage-fixes.spec.ts::R10 (#21): una alta real sin detalle abierto solo se resalta con el anillo, sin marca de selección` | `e4b73ed` fix(console-triage-fixes): la fila abierta en el detalle se marca con fondo --selected y barra de --accent (R9,R10) |
| R11 | `./init.sh` completo en verde (api 413 unit + 181 integración; web 94 unit + 153 e2e, incluidos los axe de Monitoreo con detalle; raíz 24 + 4; typecheck) y capturas regeneradas listadas en `progress/impl_console-triage-fixes.md` | `75b163f` test(web): capturas regeneradas por la marca de selección (#21, TIV-21) |

Regla: el reviewer no aprueba si alguna fila queda «pendiente».
Convención de commit: `fix(<scope>): <desc> (R1,R2)`. Los tests nombran el R-id como `R1 (#21): …`.
El implementer actualiza esta tabla tras cada commit, y el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
