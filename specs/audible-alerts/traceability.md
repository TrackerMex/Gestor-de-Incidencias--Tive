---
feature: "audible-alerts"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[audible-alerts]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/web/tests/audible-alerts.spec.ts::R1/R12: selector, activación y bitácora visibles sin sesión y sin Tive` | C6 feat(web): suite Playwright de avisos (R1,R10–R12) |
| R2 | `apps/api/src/dashboard/infrastructure/incident-arrivals-register.integration.test.ts::R2: el registro de altas nace con la incidencia y muere con el rollback` + `apps/api/src/dashboard/infrastructure/incident-arrivals.integration.test.ts::R2: las altas se leen por cursor con severidad, simulación y procedencia` | C2 feat(dashboard): registro de altas y lectura incremental (R2,R4) |
| R3 | `apps/web/src/lib/arrivals-consumer.test.ts::R3: el consumidor avanza el cursor por UUID sin repetir avisos` | C3 feat(web): consumidor, anuncio y modos (R3,R4,R5) |
| R4 | `apps/api/src/dashboard/infrastructure/incident-arrivals.integration.test.ts::R4: un campo de severidad ajeno al contrato de #12 no cambia el valor resuelto` + `apps/web/src/lib/announcer.test.ts::R4: el anuncio usa severidad y etiqueta del resolvedor` (C3) | C2 feat(dashboard): registro de altas y lectura incremental (R2,R4) + C3 feat(web): consumidor, anuncio y modos (R3,R4,R5) |
| R5 | `apps/web/src/lib/audio-modes.test.ts::R5: el selector persiste la modalidad y filtra por severidad` | C3 feat(web): consumidor, anuncio y modos (R3,R4,R5) |
| R6 | `apps/web/src/lib/audio-engine.test.ts::R6: el silencio cancela y vacía sin romper lo siguiente` | C4 feat(web): motor de audio con puerta, cola, voces y silencio (R6,R7,R8,R9) |
| R7 | `apps/web/src/lib/audio-engine.test.ts::R7: la puerta de audio exige gesto y no hace nada antes` | C4 feat(web): motor de audio con puerta, cola, voces y silencio (R6,R7,R8,R9) |
| R8 | `apps/web/src/lib/audio-engine.test.ts::R8: la cola reproduce de a un ciclo con fin controlado` | C4 feat(web): motor de audio con puerta, cola, voces y silencio (R6,R7,R8,R9) |
| R9 | `apps/web/src/lib/voice-select.test.ts::R9: la selección de voz prefiere es-MX sin distinguir mayúsculas` + `apps/web/src/lib/audio-engine.test.ts::R9: degradación a sonido y aviso cuando no hay voz` | C4 feat(web): motor de audio con puerta, cola, voces y silencio (R6,R7,R8,R9) |
| R10 | `apps/web/src/lib/audio-board.svelte.ts` + `apps/web/src/components/AudioNotice.svelte` (aviso visual con enlace, sin mover foco/ruta) + `apps/web/tests/audible-alerts.spec.ts::R10/R11` (C6) | C5 feat(web): política, bitácora y aviso visual (R10,R11,R13,R14) + C6 feat(web): suite Playwright de avisos (R1,R10–R12) |
| R11 | `apps/web/src/lib/audio-log.test.ts::R11: la bitácora guarda emitidos e informativos con hora UTC` (+ `AudioLogView.svelte`, Playwright C6 `::R10/R11`) | C5 feat(web): política, bitácora y aviso visual (R10,R11,R13,R14) + C6 feat(web): suite Playwright de avisos (R1,R10–R12) |
| R12 | `apps/web/tests/audible-alerts.spec.ts` (fakes de `speechSynthesis` y `AudioContext`, SSE real local, sin red ni voces) | C6 feat(web): suite Playwright de avisos (R1,R10–R12) |
| R13 | `apps/api/src/simulation/domain/simulation.test.ts::R13: classifySimulation distingue confirmada, real e indeterminada` + `apps/api/src/simulation/simulation-sql.integration.test.ts::R13: dominio y SQL clasifican igual cada raw` + `apps/web/src/lib/audio-policy.test.ts::R13/R14` (C5) | C1 feat(incidents): regla única de simulación en un solo módulo (R13) + C5 feat(web): política, bitácora y aviso visual (R10,R11,R13,R14) |
| R14 | `apps/web/src/lib/audio-policy.test.ts::R13/R14: la política aparta simuladas y recupera sin audio` (+ bitácora «Recuperada por conciliación · sin audio», Playwright C6 `::R14/R13` y `::R3` de hueco) | C5 feat(web): política, bitácora y aviso visual (R10,R11,R13,R14) + C6 feat(web): suite Playwright de avisos (R1,R10–R12) |

Actualizar cada fila tras el commit que cumple el requisito. Ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
