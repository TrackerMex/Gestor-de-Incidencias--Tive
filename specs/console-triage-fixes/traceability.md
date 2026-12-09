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
| R4 | pendiente | pendiente |
| R5 | pendiente | pendiente |
| R6 | pendiente | pendiente |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda «pendiente».
Convención de commit: `fix(<scope>): <desc> (R1,R2)`. Los tests nombran el R-id como `R1 (#21): …`.
El implementer actualiza esta tabla tras cada commit, y el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
