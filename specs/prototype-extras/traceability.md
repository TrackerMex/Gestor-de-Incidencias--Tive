---
feature: "prototype-extras"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[prototype-extras]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/api/src/analytics/infrastructure/analytics-mount.integration.test.ts::R1: cuenta dispositivos únicos de lecturas e incidencias en el mismo periodo público` | Sin commit por instrucción del leader |
| R2 | `apps/web/tests/analytics.spec.ts::R2: tres KPIs con solo lecturas, dos temas y teclado a 360 px` y `R2: una respuesta atrasada no pisa los KPIs vigentes y un error no muestra ceros` | Sin commit por instrucción del leader |
| R3 | `apps/web/tests/prototype-extras-console.spec.ts::R3: franja con severidad, dispositivo y evento; simulación señalada; sin selección no hay franja` | Sin commit por instrucción del leader |
| R4 | `apps/web/tests/prototype-extras-console.spec.ts::R4: el alta visible selecciona el detalle sin entrada en el historial ni robo de foco` + `apps/web/src/lib/arrival-select.test.ts::R4` | Sin commit por instrucción del leader |
| R5 | `apps/web/tests/prototype-extras-console.spec.ts::R5: con foco en edición oculta no selecciona...` y `::R5: tras salir del editor no se aplica la selección atrasada` y `::R5: alta fuera del filtro se anuncia con píldora` + `apps/web/src/lib/arrival-select.test.ts::R5` | Sin commit por instrucción del leader |
| R6 | `apps/web/tests/prototype-extras-console.spec.ts::R6: selector de voz con automática y españolas, la elección se recuerda` + `apps/web/src/lib/voice-select.test.ts::R6` | Sin commit por instrucción del leader |
| R7 | `apps/web/tests/prototype-extras-console.spec.ts::R7: Probar voz pronuncia la frase sin bitácora ni cambio de modo; en silencio informa` + `apps/web/src/lib/voice-preview.test.ts::R7` | Sin commit por instrucción del leader |
| R8 | `apps/web/tests/prototype-extras-console.spec.ts::R8: sonidos distintos por familia y defecto sin archivos` + `apps/web/src/lib/sound-patterns.test.ts::R8` y `apps/web/src/lib/web-beep.test.ts::R8` y `apps/web/src/lib/audio-engine.test.ts::R8` | Sin commit por instrucción del leader |
| R9 | `apps/web/tests/prototype-extras-console.spec.ts::R9: silenciada no suena ni habla aunque llegue un alta` + `apps/web/src/lib/audio-engine.test.ts::R9` | Sin commit por instrucción del leader |

El implementer actualiza cada fila con la evidencia. El reviewer verifica la relación entre requisito, test y commit según [CHECKPOINTS C5](../../CHECKPOINTS.md).
