---
feature: "web-dashboard"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[web-dashboard]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/web/tests/r1-spa.spec.ts::R1: SPA estática con lista y detalle` (Playwright Chromium: carga directa del detalle y regreso) | C3 feat(web): scaffold SPA y suite de navegador R1 |
| R2 | `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R2: lectura pública sin sesión con la misma proyección que con sesión` | C1 feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R3 | `apps/api/src/dashboard/application/dashboard-cursor.test.ts::R3: cursor opaco sobre (opened_at DESC, id DESC) con filtro efectivo` + `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R3: filtro, orden y cursor de incidencias` | C1 feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R4 | `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R4: detalle de la incidencia` | C1 feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R5 | `apps/api/src/dashboard/application/telemetry-window.test.ts::R5: ventana de telemetría por defecto y validación de rango explícito` + `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R5: telemetría acotada y ubicación exacta` | C1 feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R6 | `apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts::R6: validación y errores con solo {code}` | C1 feat(dashboard): lectura pública con paginación, detalle y telemetría (R2,R3,R4,R5,R6) |
| R7 | pendiente | pendiente |
| R8 | pendiente | pendiente |
| R9 | `apps/api/src/dashboard/infrastructure/dashboard-events.integration.test.ts::R9: migración de notificaciones y señales SSE de cambios confirmados` | C2 feat(dashboard): migración notify, canal pg y SSE (R9) |
| R10 | pendiente | pendiente |
| R11 | pendiente | pendiente |
| R12 | pendiente | pendiente |

Trazabilidad pendiente de implementación para la enmienda del 2026-12-07. El implementer reemplaza cada fila con el test que nombra su R-id y el commit que lo satisface. El reviewer valida las filas antes de cerrar la feature. Ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.
