# Historial de sesiones

> Bitácora append-only. Cada sesión cerrada agrega una entrada al final.
> No se editan entradas anteriores.

## Convención de archivos en progress/

Cada tipo de artefacto de sesión tiene su propio prefijo (observado y
consolidado a partir de proyectos reales que usan este harness):

| Archivo | Quién lo escribe | Contenido |
|---|---|---|
| `explore_<feature>.md` | `explorer` | Investigación previa a implementar una feature ambigua |
| `impl_<feature>.md` | `implementer` | Qué se creó/modificó, decisiones, output de build/tests |
| `review_<feature>.md` | `reviewer` | Veredicto (aprobado/rechazado) contra CHECKPOINTS.md |
| `qa_<feature>.md` | quien haga QA manual (opcional) | Resultados de verificación manual/exploratoria |

Formato de cada entrada de `history.md` (una por sesión cerrada):

```
## Sesión <fecha> — <feature> (id: <id>)

- **Feature:** <resumen>
- **Spec:** [[specs/<feature>/requirements|spec]]
- **Acciones:** <qué se hizo>
- **Resultado:** <build/tests, aprobado/rechazado>
- **Commits:** <hash(es) + mensaje(s)>
- **Estado final:** <in_progress|done>
```

---

_El historial comenzará aquí cuando se complete la primera sesión._

## Sesión 2026-12-07 — project-foundation (id: 1)

- **Feature:** base del monorepo (pnpm workspaces, Hono con Clean Architecture, Postgres 18 en Docker, `GET /health`, tests y typecheck en `init.sh`). Issue TIV-11.
- **Spec:** [[specs/project-foundation/requirements|spec]] (R1–R13, aprobada por humano el 2026-12-07 con las recomendaciones de las preguntas abiertas).
- **Acciones:** spec_author escribió la spec → aprobación humana → implementer (TDD, 6 commits de requisitos) → reviewer aprobó con 5 observaciones no bloqueantes → OpenCode (herdr) corrigió el test de R13 que alargaba `pnpm test` en 60 s y los restos de plantilla de `docs/conventions.md` → Antigravity (herdr) aprobó el arreglo.
- **Resultado:** `./init.sh` en verde; `pnpm test` 46/46 en unos 4 s, `pnpm test:integration` 8/8 sin saltados, typecheck sin errores. Reportes: `progress/impl_project-foundation.md`, `progress/review_project-foundation.md`, `progress/impl_project-foundation-fix.md`, `progress/review_project-foundation-fix.md`.
- **Commits:** `76001f6` (spec aprobada), `26b2090` (R1,R2,R10,R11), `7714d76` (R4,R5,R6,R8), `e4f70d7` (R3), `af5cea1` (R7,R13), `2c8b942` (R9), `3007edf` (R12), `4cc4b1d` (traza y reporte), `fee7361` (fix R13), `6f99d93` (docs conventions). Merge local a `main`.
- **Deuda anotada:** `app.ts` participa en la composición junto a `main.ts` (observación 3, documentado en `docs/architecture.md`).
- **Estado final:** done


## Sesión 2026-12-07 — data-model (id: 2)

- **Feature:** esquema Postgres con Drizzle ORM y migraciones versionadas (tive_events_raw con receipt_id único, readings, alerts, incidents, users, sync_checkpoints). Issue TIV-2.
- **Spec:** [[specs/data-model/requirements|spec]] (R1–R14, aprobada el 2026-12-07 tras la revisión cruzada `progress/spec_crosscheck_2_3_5.md`).
- **Acciones:** spec_author (OpenCode) → revisión cruzada → aprobación humana → implementer OpenCode (TDD, worktree propio) → reviewer Antigravity: aprobado sin observaciones bloqueantes. Supervisor automático del leader.
- **Resultado:** `./init.sh` en verde en main (unitarios y de integración, ninguno saltado; typecheck limpio). Reportes: `progress/impl_data-model.md`, `progress/review_data-model.md`.
- **Commits:** `998ae8b`..`d48d2d6` (R1–R14), merge `f43f018`.
- **Estado final:** done

## Sesión 2026-12-07 — webhook-receiver (id: 3)

- **Feature:** receptor `POST /webhooks/tive`: firma HMAC, guardado en `tive_events_raw` antes del 200, respaldo en disco con reinyección idempotente por `receipt_id`, 401/400/413/500/503. Issue TIV-3.
- **Spec:** [[specs/webhook-receiver/requirements|spec]] (R1–R11, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode (TDD) → reviewer Codex: RECHAZADO (permisos del spool, Base64 no canónico, clave de log, test de solicitudes idénticas) → correcciones → re-revisión: RECHAZADO (spool por defecto en tmpdir) → `INGESTION_SPOOL_DIR` obligatorio con la ingesta habilitada → revisión final: APROBADO. El leader aceptó el historial TDD (C4) con el mismo criterio que #1 y #2.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_webhook-receiver.md`, `progress/impl_webhook-receiver-fix.md`, `progress/review_webhook-receiver.md`, `progress/review_webhook-receiver-fix.md`, `progress/review_webhook-receiver-final.md`.
- **Commits:** `9dc3346`..`981b5bd`, merge `2f26ab5`.
- **Nota:** el `.env` local no define `TIVE_WEBHOOK_SECRET`, así que la ingesta queda deshabilitada (503) hasta configurarlo junto con `INGESTION_SPOOL_DIR`.
- **Estado final:** done

## Sesión 2026-12-07 — tive-api-client (id: 5)

- **Feature:** cliente de la API pública v3 de Tive: `loadTiveConfig`, token `client_credentials` compartido (single-flight) y renovado, `x-tive-account-id`, paginación con `next`, límite de 100 req/min, reintentos en `429`/`5xx`, DTOs tolerantes y PUT de estado de alertas. Issue TIV-5.
- **Spec:** [[specs/tive-api-client/requirements|spec]] (R1–R12, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode (TDD, transporte HTTP falso) → reviewer Antigravity: aprobado sin observaciones; el leader comprobó que no se envía `revoke_existing_tokens` y que los tests inyectan `fetch`.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_tive-api-client.md`, `progress/review_tive-api-client.md`.
- **Commits:** `50569d0`..`b4a07a6`, merge `ba74d68`.
- **Estado final:** done

## Sesión 2026-12-07 — event-worker (id: 6)

- **Feature:** worker que toma eventos de `tive_events_raw` (SKIP LOCKED), normaliza a readings y alerts con upsert, y abre incidencias. El cierre del sensor solo fija `closed_at` (decisión humana H1). Issue TIV-4.
- **Spec:** [[specs/event-worker/requirements|spec]] (R1–R13, aprobada el 2026-12-07 tras la revisión cruzada `progress/spec_crosscheck_6_9_11.md`).
- **Acciones:** implementer OpenCode (TDD) → reviewer Antigravity: aprobado sin observaciones; el leader verificó que `setClosedAt` no toca `status`.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_event-worker.md`, `progress/review_event-worker.md`.
- **Commits:** `1ecd504`..`237457e`, merge `433fa75`.
- **Estado final:** done

## Sesión 2026-12-07 — auth-roles (id: 9)

- **Feature:** login con cookie HttpOnly firmada, roles monitorista y admin según la matriz que decidió el humano, contraseñas con scrypt, tabla `audit_log` (migración 0005) y seed del admin. Issue TIV-8.
- **Spec:** [[specs/auth-roles/requirements|spec]] (R1–R12, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode (TDD) → reviewer Antigravity: aprobado sin observaciones bloqueantes.
- **Deuda trasladada a #11:** la cobertura E2E de `/api/dashboard/*` (R1) y las guardias de Playwright en `apps/web/` (R11) se completan cuando #11 cree el front.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_auth-roles.md`, `progress/review_auth-roles.md`.
- **Commits:** `46aa731`..`a6aaad0`, merge `2201e46`.
- **Estado final:** done

## Sesión 2026-12-07 — web-dashboard (id: 11)

- **Feature:** SPA en Svelte (apps/web) con lista paginada, detalle, mapa con teselas de OpenStreetMap, telemetría y actualización en vivo por SSE (LISTEN/NOTIFY). Muestra sin sesión los datos del webhook, pide sesión para lo que usa la API y presenta las horas en America/Mexico_City. Issue TIV-10.
- **Spec:** [[specs/web-dashboard/requirements|spec]] (R1–R12, enmienda aprobada el 2026-12-07). Referencia visual: `docs/design/maqueta.md`.
- **Acciones:** implementer OpenCode (TDD, Playwright) → reviewer Antigravity: aprobado sin observaciones. Cerró la deuda de #9 (E2E de `/api/dashboard/*` y las guardias R11).
- **Resultado:** `./init.sh` en verde en main (Playwright: 24 tests en Chromium). Reportes: `progress/impl_web-dashboard.md`, `progress/review_web-dashboard.md`.
- **Commits:** `0b9312e`..`f96d12f`, merge `f38996f`.
- **Estado final:** done

## Sesión 2026-12-07 — alert-catalog (id: 12)

- **Feature:** tabla `alert_catalog` con severidad, protocolo y meta por tipo de alerta. Seed idempotente con los valores de la maqueta; los tipos desconocidos se insertan como pendientes (Relevante, 10 min); permiso `catalog:manage` solo para admin y auditoría en `audit_log`; lectura pública. La UI muestra la severidad y el protocolo en la cola y el detalle, y la vista Administración → Catálogo. Issue TIV-12.
- **Spec:** [[specs/alert-catalog/requirements|spec]] (R1–R10, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode (TDD) → reviewer Antigravity: aprobado sin observaciones. El leader verificó los valores iniciales.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_alert-catalog.md`, `progress/review_alert-catalog.md`.
- **Commits:** `c6c464c`..`0ba2186`, merge `aa60d4b`.
- **Estado final:** done

## Sesión 2026-12-07 — alert-status-sync (id: 10)

- **Feature:** Atender (InProgress) y Resolver (Resolved) con sesión y permiso. El estado, el evento, la auditoría, el recibo de idempotencia y el outbox se guardan en una sola transacción. Un consumidor del outbox llama a `updateAlertStatus` de #5 con reintentos y backoff. Resolución guiada con resultado y notas obligatorias y los pasos del protocolo de #12; reprogramación de fallos definitivos solo para admin. Las observaciones nunca se envían a Tive. Issue TIV-9.
- **Spec:** [[specs/alert-status-sync/requirements|spec]] (R1–R16, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode (TDD, transporte fake de Tive) → reviewer Antigravity: aprobado sin observaciones. El leader verificó que solo se envía el estado a Tive.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_alert-status-sync.md`, `progress/review_alert-status-sync.md`.
- **Commits:** `1d0b1fe`..`92c19fb`, merge `e69204f`.
- **Estado final:** done

## Sesión 2026-12-08 — reconciliation (id: 7)

- **Feature:** conciliación periódica con la API de Tive. Un advisory lock exclusivo y la puerta `ReconciliationTrigger` (accepted, busy o unavailable). Checkpoint por envío; tras 5 fallos el envío se aparta y se reintenta cada 60 min. Lo recuperado se guarda con `source = api` sin duplicar. Instantánea de envíos activos con `transmissionInterval` para #8. «Conciliar ahora» solo para admin (202 y auditado) y la vista Administración → Conciliación. Issue TIV-6.
- **Spec:** [[specs/reconciliation/requirements|spec]] (R1–R10 y respuestas del humano, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode → reviewer Antigravity: aprobado. Nota: la equivalencia `AlertId` webhook ↔ REST queda pendiente de #4.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_reconciliation.md`, `progress/review_reconciliation.md`.
- **Commits:** `0e96444`..`329977a`, merge `bc6c6f3`.
- **Estado final:** done

## Sesión 2026-12-08 — audible-alerts (id: 13)

- **Feature:** aviso por voz y sonido al llegar una incidencia nueva, con modo inicial «Todas», audio inactivo hasta un gesto, voz es-MX (o es-*, o solo pitido), cola, silencio recordado y bitácora en sessionStorage (100 entradas). Las altas durante una desconexión, las simulaciones y lo recuperado por conciliación no suenan. Crea la **regla única de simulación** en `apps/api/src/simulation/` (dominio + SQL equivalente), que reutilizan #8, #14 y #15. Issue TIV-13.
- **Spec:** [[specs/audible-alerts/requirements|spec]] (con las respuestas del humano, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode → reviewer Antigravity: aprobado sin observaciones.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_audible-alerts.md`, `progress/review_audible-alerts.md`.
- **Commits:** `fea4aa0`..`da8624a`, merge `251095a`.
- **Estado final:** done

## Sesión 2026-12-08 — gap-detection (id: 8)

- **Feature:** detección rápida de huecos. Ronda temprana en cada arranque; silencio global del webhook con envíos activos → ronda completa; dispositivo callado más allá de su intervalo de reporte + margen → ronda de su envío. Todo pasa por `ReconciliationTrigger` de #7, con antirrebote y umbrales `GAP_*` configurables. Indicador público en la cabecera con estado de alerta visible y sin sonido. Issue TIV-7.
- **Spec:** [[specs/gap-detection/requirements|spec]] (con las respuestas del humano, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode → reviewer Antigravity: aprobado sin observaciones. El leader verificó que #8 no llama a Tive directamente.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_gap-detection.md`, `progress/review_gap-detection.md`.
- **Commits:** `624b73c`..`6a37ba2`, merge `6a9249c`.
- **Estado final:** done

## Sesión 2026-12-08 — dashboard-filters (id: 14)

- **Feature:** filtros combinables, búsqueda y KPIs de la maqueta (turno desde las 00:00 en hora de México) y exportación a Excel con `exceljs` 4.4.0. Exportar exige sesión, queda auditado y neutraliza fórmulas; con más de 5 000 filas se recorta con aviso. Crea la **severidad en SQL** en `apps/api/src/alert-catalog/domain/alert-catalog-severity-sql.ts` (`severitySqlPredicate`) y los índices compartidos (migración 0012). Reutiliza la regla única de simulación. Issue TIV-14.
- **Spec:** [[specs/dashboard-filters/requirements|spec]] (R1–R10 y respuestas del humano, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode → reviewer Antigravity: aprobado.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_dashboard-filters.md`, `progress/review_dashboard-filters.md`.
- **Commits:** `75dbfc3`..`98d518d`, merge `f27c22e`.
- **Estado final:** done

## Sesión 2026-12-08 — analytics (id: 15)

- **Feature:** analítica pública en `GET /api/analytics` y la vista «Analítica»: conteos por tipo y severidad, serie horaria continua en hora de México (con cambio de horario), top 10 de dispositivos, reincidentes (umbral 3, configurable), tiempo medio de atención y tasa dentro de meta a partir de los eventos de #10. Periodos Hoy, 7 y 30 días y rango libre de hasta 90 días. Reutiliza la regla de simulación, la severidad en SQL y los índices de #14. Issue TIV-15.
- **Spec:** [[specs/analytics/requirements|spec]] (R1–R10 y respuestas del humano, aprobada el 2026-12-07).
- **Acciones:** implementer OpenCode → reviewer Antigravity: aprobado sin observaciones.
- **Resultado:** `./init.sh` en verde en main. Reportes: `progress/impl_analytics.md`, `progress/review_analytics.md`.
- **Commits:** `0f08407`..`d26ca27`, merge `6087d1b`.
- **Estado final:** done

## Sesión 2026-12-08 — ui-console (id: 16)

- **Feature:** el front ahora se ve como la maqueta (`docs/design/maqueta/`): consola de una pantalla (cabecera en una fila, KPIs, cola con chips y conteos, detalle con tarjetas, mapa con pin de severidad, bitácora y pie), tema oscuro/claro, IBM Plex empaquetada, atajos J/K/A/C//, Histórico con filtros completos, y Analítica, Administración y Login al mismo estilo. Issue TIV-16.
- **Spec:** [[specs/ui-console/requirements|spec]] (R1–R12 y respuestas del humano, aprobada el 2026-12-08).
- **Acciones:** implementer OpenCode → reviewer Antigravity con comparación de capturas contra la maqueta: dos rechazos (diferencias visuales) y aprobado en la tercera revisión. El leader añadió tres rondas de notas visuales.
- **Resultado:** `./init.sh` en verde. Reportes: `progress/impl_ui-console.md`, `progress/review_ui-console.md`, `progress/leader_visual_ui-console.md`.
- **Commits:** `7c3198f`..`d54e910`, merge `f825ef4`.
- **Estado final:** done

## Sesión 2026-12-08 — ui-extensions (id: 17)

- **Feature:** Modo muro (`/muro`, KPIs grandes, reloj, mapa de alertas abiertas, columna de críticas y cinta de eventos con simulaciones etiquetadas), Cierre guiado (diálogo desde «Resolver incidencia» y la tecla C, con «Resuelta con el responsable» preseleccionada) y Guardia móvil (≤480 px, Histórico abre en resueltas), según `VideoWall`, `CierreGuiado` y `Movil` de la maqueta. Issue TIV-17.
- **Spec:** [[specs/ui-extensions/requirements|spec]] (R1–R16 y respuestas del humano, aprobada el 2026-12-08).
- **Acciones:** implementer Codex (piezas autónomas en paralelo con #16 y luego integración; commits del leader) → reviewer Antigravity con comparación de capturas: aprobado a la primera.
- **Resultado:** `./init.sh` en verde. Reportes: `progress/impl_ui-extensions.md`, `progress/review_ui-extensions.md`.
- **Commits:** `af92868`..`3ea81f0`, merge `a37b5c2`.
- **Estado final:** done

## 2026-12-08 — #18 audit-and-tive-live (TIV-18) ✅

- Backend R1–R4, R6–R11 aprobado; pantallas R5, R12 y R13 aprobadas tras un rechazo solo visual (c763b01) y una revisión enfocada.
- Implementación: Codex (piezas nuevas) + OpenCode (integración y ajustes visuales en la rama TIV-18-audit-fix).
- Revisión: Antigravity → progress/review_audit-and-tive-live.md. Merge local 9d2c9b9, sin push.

## 2026-12-08 — #4 webhook-live-test (TIV-1), fase 1 local integrada

- R1–R6 aprobados: firma real 200/401 contra el receptor local, autenticación y lecturas reales de la cuenta Test, payloads anonimizados en docs/payloads/ y comando `webhook:demo`.
- Implementación: Codex (8d29d06). Revisión independiente: OpenCode → progress/review_webhook-live-test.md. Merge local sin push.
- La cuenta Test aún no tiene envíos ni alertas: esas lecturas quedan sin verificar hasta que haya datos.
- R7–R12 (fase 2) pendientes: VPS, DNS y permisos en Tive.

## 2026-12-08 — #19 prototype-extras (TIV-19) ✅

- R1–R2 Analítica (Codex) y R3–R9 consola, voz y sonidos (OpenCode, con diagnóstico de R4–R5 de Codex).
- Revisión: Antigravity → progress/review_prototype-extras.md (parcial R1–R2 y final). Merge local 1e34421, sin push.

## 2026-12-08 — #20 ui-redesign (TIV-20) ✅

- Parte A (Codex: tokens, navegación, Analítica, Admin, Login, Muro) y parte B (OpenCode: Monitoreo, detalle, Histórico, Guardia móvil). Guía: skill design-taste-frontend adaptada a tablero.
- Revisión: Antigravity → progress/review_ui-redesign.md (rechazo por color de prueba y trazabilidad; corregido y aprobado). 136 capturas; aprobadas por el humano. Merge local 58416f8, sin push.

## 2026-12-09 — #21 console-triage-fixes (TIV-21) ✅

- R1–R3 KPI «Más antigua sin atender» (open más antigua, con su meta), R4–R8 refresco del detalle sin «Cargando…» ni pérdida de marcas, R9–R10 marca de la fila seleccionada.
- Implementación: Claude implementer (993ed2f, fc7af8b, e4b73ed, capturas 75b163f). Revisión: Claude reviewer → progress/review_console-triage-fixes.md, aprobada a la primera. Rama TIV-21-console-triage-fixes, sin merge ni push.
- 8 capturas de R11 (commit `75b163f`) aprobadas por el humano el 2026-12-09. Nota no normativa añadida en specs/dashboard-filters/requirements.md (#14 R2). Merge local 9b2ad7b, sin push.

## 2026-12-09 — #23 alias-and-format (TIV-23) ✅

- Alias `@/` en web y API con hook `module.registerHooks` (`tooling/alias-hook.ts`) en scripts e hijos; 683 importaciones convertidas; Oxfmt 0.82.0 (comillas simples, punto y coma, 120 columnas) sobre 234 archivos; `pnpm fmt:check` en `./init.sh`; `.git-blame-ignore-revs` con a720b80 y 1a3f03f.
- Implementación: Claude implementer (d4bc293, a720b80, edd91b7, 1a3f03f, 187b5f3). Revisión: Claude reviewer → progress/review_alias-and-format.md, aprobada a la primera (dist/ idéntico, formato puro, CSS y DOM sin cambios). Sin capturas que revisar.

## 2026-12-09 — #24 tive-location-mapping (TIV-24) ✅

- La ubicación no cargaba porque el mapeo REST no casaba con la forma real de Tive. Ahora se leen `coordinates`, la dirección (texto u objeto) y el método; las lecturas api guardan el punto original en `raw`; el upsert completa la ubicación de filas api sin duplicar; comando `readings:backfill-locations` (solo lectura, tope de peticiones, `--dry-run`); búsqueda por la última dirección; el detalle muestra coordenadas sin dirección; «Consultar en Tive» devuelve medidas y ubicación del estado del envío y acepta alertas por `publicShipmentId`.
- Implementación: Claude implementer (95aa052…c393ee9, R1–R23). Revisión: Claude reviewer → progress/review_tive-location-mapping.md, aprobada a la primera. R14 con lecturas reales autorizadas: 2720 de 2823 lecturas completadas con 32 peticiones, sin cambiar `count(*)`. Sin capturas que revisar.
