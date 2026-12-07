---
feature: "web-dashboard"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[web-dashboard]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/web/tests/r1-spa.spec.ts::R1: SPA estática con lista y detalle` (Playwright Chromium: carga directa del detalle y regreso) | `57ff23c` feat(web): scaffold SPA y suite de navegador R1 |
| R2 | `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R2: lectura pública sin sesión con la misma proyección que con sesión` | `0b9312e` feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R3 | `apps/api/src/dashboard/application/dashboard-cursor.test.ts::R3: cursor opaco sobre (opened_at DESC, id DESC) con filtro efectivo` + `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R3: filtro, orden y cursor de incidencias` | `0b9312e` feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R4 | `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R4: detalle de la incidencia` | `0b9312e` feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R5 | `apps/api/src/dashboard/application/telemetry-window.test.ts::R5: ventana de telemetría por defecto y validación de rango explícito` + `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R5: telemetría acotada y ubicación exacta` | `0b9312e` feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R6 | `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R6: validación y errores con solo {code}` | `0b9312e` feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R7 | `apps/web/src/lib/format-mx.test.ts::R7/R8: fechas visibles en America/Mexico_City` + `apps/web/tests/r7-list.spec.ts::R7: lista y filtro navegable` (Playwright: condición cerrada, URL, historial, respuesta tardía, fecha MX día anterior) | `e875633` feat(web): lista, detalle, estados y teclado (R7,R8,R11,R12) + `48265e9` feat(web): scripts node --test y unit de formato MX |
| R8 | `apps/web/src/lib/format-mx.test.ts::R7/R8: fechas visibles en America/Mexico_City` + `apps/web/tests/r8-detail.spec.ts::R8: mapa y gráficas del detalle` (Playwright: OSM con atribución offline, marcador exacto, uPlot con selector/nulos/ceros/tooltip MX, sin ubicación, fallo de teselas, otra zona horaria) | `e875633` feat(web): lista, detalle, estados y teclado (R7,R8,R11,R12) + `48265e9` feat(web): scripts node --test y unit de formato MX |
| R9 | `apps/api/src/dashboard/infrastructure/dashboard-events.integration.test.ts::R9: migración de notificaciones y señales SSE de cambios confirmados` | `8566cd0` feat(dashboard): migración notify, canal pg y SSE (R9) |
| R10 | `apps/web/tests/r10-live.spec.ts::R10: actualización y recuperación sin recargar` (Playwright: alta visible sin navegar, lectura nueva en detalle, Reconectando y snapshot tras caída) | `9d4b57c` feat(web): actualización en vivo por SSE (R10) |
| R11 | `apps/web/tests/r11-states.spec.ts::R11: carga, vacío, error y reintento` (Playwright: Cargando…, Sin incidencias, Incidencia no encontrada, Sin datos, Reintentar, desactualizado) | `e875633` feat(web): lista, detalle, estados y teclado (R7,R8,R11,R12) |
| R12 | `apps/web/tests/r12-keyboard.spec.ts::R12: teclado y ancho móvil` (Playwright: solo teclado a 360 px sin scroll horizontal, texto alternativo) | `e875633` feat(web): lista, detalle, estados y teclado (R7,R8,R11,R12) |

Trazabilidad pendiente de implementación para la enmienda del 2026-12-07. El implementer reemplaza cada fila con el test que nombra su R-id y el commit que lo satisface. El reviewer valida las filas antes de cerrar la feature. Ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
