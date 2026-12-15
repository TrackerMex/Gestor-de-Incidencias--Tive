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

## Notas conservadas de las sesiones de diciembre

### Antecedentes del 2026-12-14, antes de la aprobación de la fase 3

- **Fase 3 de #25:** el reviewer la aprobó en la tercera ronda (`progress/review_ui-dashboard-redesign-fase-3.md`, d7db767). La segunda ronda rechazó H12 (el estado «· último evento hace N s» del muro se cortaba con letra de 20 px entre 1024–1127 y 1440–1599 px). El implementer lo corrigió (4b37ade, test R33), estabilizó la captura de los mapas (83cc4ea: `verify()` fija el tamaño de cada `.leaflet-container`, de 4/40 capturas a medias a 0/40) y regeneró `muro-390x844-dark` (8dea509). `./init.sh` en verde con 242 e2e.
- **Esperando al humano:**
  1. aprobar las 89 capturas de la fase 3 (las que cambian entre d8e2d88 y d7db767 en `apps/web/tests/screenshots/ui-redesign/`);
  2. decidir si el hueco de ~74 px entre el estado del webhook y el reloj del muro a 360 px (y las tarjetas de KPI altas) se queda o se corrige en la fase 4;
  3. decidir si #26 va antes que #22 (recomendado: el fallo se ve en el detalle de la incidencia y no depende del design-system).
- **Observaciones no bloqueantes del reviewer:** O1, dos cambios de tamaño de ventana seguidos sin pausa dejan el mapa de `OpenAlertsMap.svelte` descentrado 113–137 px o sin pin (viene de #17; propuesta: resolverlo dentro de #26). O2, con letra de 20 px a 1440 px la hora puede partirse entre «5» y «s» (un espacio duro lo arregla; candidato para la fase 4).
- **Al aprobar las capturas:** anotar la aprobación en `progress/impl_ui-dashboard-redesign.md`, merge `--no-ff` de `TIV-25-fase-3` en `TIV-25-ui-dashboard-redesign`, fusionar la enmienda 1 (`worktree-agent-a65b4227e2345443b`, en GitHub como `TIV-25-enmienda-1`) y abrir `TIV-25-fase-4`.
- **Push (2026-12-14, pedido por el humano):** el primer intento dio 403 (la cuenta solo tenía `pull`); con el permiso de escritura ya concedido se subieron `main` (0d25ddb..53cc52f, 57 commits con #21, #23 y #24 cerradas), `TIV-25-ui-dashboard-redesign`, `TIV-25-fase-3` (con seguimiento a `origin`) y la enmienda 1 como `TIV-25-enmienda-1`. Las sub-ramas de las fases 1 y 2 y las de #21, #23 y #24 ya están contenidas en esas ramas.
- **Fuera del repo:** diagrama de arquitectura y diagrama de flujo de la app publicados como artefactos privados del humano. Pendientes sueltos: el texto «1 pasos» del catálogo, sacar los puertos de los e2e del rango efímero y los tests del candado de conciliación que usan la base local.

### Decisión del humano (2026-12-11): #27 elevenlabs-unit-voice

- Registrada como `pending`. Cada incidencia nueva del webhook se anuncia con voz de ElevenLabs diciendo la unidad.
- Respuestas del humano: la unidad es el `DeviceName` de Tive (hoy se descarta y hay que guardarlo); frase «Unidad 45, incidencia crítica: temperatura alta» (unidad, severidad y tipo); si ElevenLabs falla, la misma frase con la voz del navegador; spec ya en paralelo a #25, implementación al cerrar #25.
- `spec_author` lanzado para redactar `specs/elevenlabs-unit-voice/`. Gate humano obligatorio antes de implementar. No toca la rama ni el código de la fase 3 de #25.
- Spec aprobada por el humano el 2026-12-11 con las once recomendaciones; voz Carlos Garza (`HS7W0ly7cmPolP5WMyz9`) con `eleven_flash_v2_5`, elegida tras escuchar seis muestras. #27 pasa a `spec_ready`; se implementa al cerrar #25. La clave de ElevenLabs se crea al terminar la implementación, antes de la prueba con audio real.

### Nota del leader (2026-12-09): cierre de #24

- #24 aprobada por el reviewer a la primera (`progress/review_tive-location-mapping.md`, 96e3292), con `./init.sh` completo en exit 0 y sin `EADDRINUSE`. Siete observaciones no bloqueantes (H1–H7); H3 (subconsulta de la última dirección sin índice parcial) conviene vigilarla cuando crezca `readings`.
- R14 ejecutado por el leader con autorización humana (d931aee, evidencia en b78b2c2): `count(*)` 2823 → 2823, lecturas api sin ubicación 2823 → 103, 32 de 100 peticiones, estado `ok`. La API local se reinició con el arreglo. La comprobación visual de la consola y las consultas de «Consultar en Tive» (hasta 3) quedan a cargo del humano, que tiene la sesión.
- El humano aprobó en el mismo mensaje la spec de #25 y la fusión de la rama de #24 en `main`.

### Nota del leader (2026-12-08): exploración de solo lectura de la cuenta Omnisource

A petición del humano se leyó la cuenta Omnisource con el transporte de solo lectura de la fase 1 (solo GET y /authenticate; 12 peticiones, todas 200). Sin escrituras en Tive y sin datos versionados.

- `GET /Accounts` lista 5 cuentas: Omnisource, Admin Tracker, Test, Tavi Logistics y Kensa Logistics.
- Omnisource tiene dispositivos y envíos activos con alertas recientes (Test no tiene datos).
- **Hallazgo:** la alerta REST real trae el tipo y la fecha dentro de `details[].type` / `details[].dateTime` y `trigger.type`, con `accountId`, `isClosed`, `statusChanges[]` y `comments[]`. `TiveAlert` del cliente #5 espera `type` y `dateTime` en la raíz, así que hoy los lee como vacíos. Afecta a la conciliación (#6) y a lo que muestra «Consultar en Tive». Igual que `accountName` vs `name` en `/Accounts`.
- Cada alerta trae `accountId`: base para la propuesta multi-cuenta.

### Decisión del humano (2026-12-08): solo Omnisource

- Se usará solo la cuenta **Omnisource** (la única con datos). No se hace la propuesta multi-cuenta.
- En local: `TIVE_READ_ONLY=true`, Account ID de Omnisource en `.env` y conciliación inicial de 7 días (`RECONCILIATION_INITIAL_LOOKBACK_HOURS=168`).
- Pendiente para la fase 2: el webhook de Tive sigue suscrito a Omnisource, Test y Kensa Logistics; conviene dejarlo solo en Omnisource para no recibir eventos de otras cuentas.

### Nota del leader (2026-12-09): diagnóstico de UI (sin feature, solo lectura)

- Skills de UI instaladas en la rama `chore-ui-skills` (commit `23c75b3`): impeccable, tailwind-design-system, svelte-core-bestpractices.
- Impeccable: telemetría desactivada (`~/.impeccable/config.json`), sin login y sin hooks.
- Material visual: las 136 capturas de #20 (`apps/web/tests/screenshots/ui-redesign/`); no se levanta la app.
- Foco pedido por el humano: legibilidad de la consola, móvil y Modo muro, mantenibilidad del CSS, consistencia visual.
- Agentes lanzados (cada uno escribe en `progress/ui_diagnostico/`):
  - 01 auditoría técnica (Claude + impeccable audit)
  - 02 crítica visual y de UX (Claude + impeccable critique)
  - 03 inventario del design system (Claude + tailwind-design-system / svelte-core-bestpractices)
  - 04 revisión independiente (Codex, sandbox de solo lectura)
- Consolidado: `progress/ui_diagnostico/00_resumen.md` (lo escribe el leader).
- graphify no estaba instalado (los hooks de `.claude/settings.json` y `init.sh` lo buscaban en el PATH): se instaló `graphifyy==0.9.127` con `uv tool install` (queda en `~/.local/bin/graphify`), se generó `graphify-out/` y se activaron sus git hooks con `graphify hook install`. `./init.sh --harness-only` vuelve a pasar en verde.
- Diagnóstico terminado: los 4 reportes y el consolidado `progress/ui_diagnostico/00_resumen.md`. El leader verificó en el código UI-01, UI-02, UI-06, A-10, D-01 y D-02.
- #21 `console-triage-fixes` (TIV-21) dada de alta como `pending` con los bugs UI-01, UI-02 y UI-06. Decisión del humano: «Más antigua sin atender» = apertura más antigua. `spec_author` redactando `specs/console-triage-fixes/`.
- Spec de #21 escrita en `specs/console-triage-fixes/` (R1–R11, `status: draft`). spec_author la había pasado a `spec_ready`, pero `init.sh` exige `status: approved` para ese estado: la #21 vuelve a `pending` hasta la aprobación humana (mismo patrón que #20).
- #22 `design-system` (TIV-22, P2) dada de alta como `pending`. Decisiones del humano: sin cambio visual (fases 0–3 y 5), Tailwind = Preflight + puente `@theme`, se conservan los nombres de token, regresión con estilos computados + píxeles. spec_author redactando `specs/design-system/`.

### Nota del leader (2026-12-09): #23 alias-and-format

- El humano pidió alias `@/` y formateo con Oxc. `oxcjs.com` resultó una copia no oficial: se usa el paquete npm `oxfmt` con la documentación de `oxc.rs`.
- Decisiones: `@/` en web y API (con hook de resolución para Node), estilo actual (comillas simples, punto y coma, 120 columnas), `fmt:check` en `init.sh`, sin oxlint. Orden: después de #21 y antes de #22.
- #23 dada de alta como `pending`; spec_author redactando `specs/alias-and-format/`. Se avisó al spec_author de #22 de la nueva precondición.
- #22 design-system: spec aprobada por el humano (2026-12-09) con las ocho recomendaciones; en la 5, referencias PNG ligadas al entorno donde se generan, sin imagen Docker. #22 → `spec_ready`; se implementa después de cerrar #21 y #23.
- Pendiente de commit (spec de #22, `feature_list.json`, `STATUS.md` y estas notas): se hará cuando el implementer de #21 termine, para no compartir el índice de git con él mientras hace commits en `TIV-21-console-triage-fixes`.

### Nota del leader (2026-12-09): cierre de #21 y pendientes

- #21 aprobada por el reviewer (`progress/review_console-triage-fixes.md`) y marcada `done` (96f378e). El humano aprobó las 8 capturas de R11 (commit `75b163f`) el 2026-12-09. Fusionada en `main` (9b2ad7b).
- Para #22, fase 0: las capturas de `apps/web/tests/screenshots/ui-redesign/` de #20 parte B (`monitoreo-detalle-*`, `guardia-*`, `historico-*`, `cierre-guiado-{390,768,1440}-*`, `detalle-sin-ubicacion-*`) no las escribe ningún spec y son anteriores a #21: las referencias de la fase 0 se generan de nuevo con sus tests, nunca se dan por buenas esas PNG.
- Observaciones no bloqueantes del reviewer para un lote futuro: región viva de R7 montada con su contenido, `untrack` en el efecto de carga de `Detail.svelte` y foco con `{#each}` sin clave si el catálogo reordena pasos.
- Intermitencia conocida: puertos fijos de los e2e (47xxx/57xxx) dentro del rango efímero (`EADDRINUSE`).

### Nota del leader (2026-12-09): cierre de #23

- #23 aprobada por el reviewer (`progress/review_alias-and-format.md`, 0ce26b9). Su `./init.sh` dio exit 1 por `EADDRINUSE` en dos `beforeAll` (puertos fijos); repitió esos specs (12/12 y 16/16) y el resto de la cadena en verde. El leader ejecutó después `./init.sh` completo sobre 0ce26b9: exit 0 a la primera (API 429 + 181, web 94 + 156 e2e, raíz 50 + 4, lint y typecheck).
- La rama `TIV-23-alias-and-format` se fusiona en `main` solo con commit de merge (sin squash ni rebase): `.git-blame-ignore-revs` referencia a720b80 y 1a3f03f.
- El `EADDRINUSE` apareció en todas las ejecuciones completas del día: conviene una feature que saque los puertos de los e2e del rango efímero (32768–60999) o use puertos asignados por el sistema.

### Nota del leader (2026-12-09): #24 tive-location-mapping

- El humano notó que la ubicación no carga. Diagnóstico del leader: las 2775 lecturas de la conciliación REST tienen coordenadas y dirección en null porque `mapTrackerPoint` lee `latitude`/`longitude` en la raíz y Tive las anida (`lastLocation.coordinates` en `docs/payloads/rest/devices.json`); el mapper REST descarta dirección y método; `mapDevice` lee `currentLocation`. En local no llegan webhooks (`tive_events_raw` = 0).
- Decisión del humano: #24 (P1) antes de #22, con una lectura de solo GET de un envío de Omnisource para guardar un ejemplo anonimizado de `trackerData`.
- explorer lanzado para capturar los ejemplos y documentar la forma real (`progress/explore_tive-location-mapping.md`); después, spec_author.
- Se cambió en el `.env` local `INGESTION_SPOOL_DIR` a `data/spool` del repo (la ruta anterior era de otra máquina) para levantar la API.

## 2026-12-15 · TIV-25 · Rediseño del tablero

El [registro de aprobaciones](impl_ui-dashboard-redesign.md) reúne las cuatro fases. Tras integrar la fase 3 y la enmienda 1 se completaron navegación y filtros (`5fdfabe`), paginación (`5ef6802`) e identidad de Tracker México GPS (`30b82b9`). La matriz de 164 capturas (`84ceeef`) incluye 12 estados nuevos y se verificó la carga de gráfica y mapa en `ac396ae`. El 14 de diciembre el usuario aprobó la galería (`b6948b7`) y autorizó integrar en main y subir las ramas a GitHub tras la aprobación técnica.

La primera revisión detectó que un salto de página podía anular una navegación posterior. La corrección `66b8ed9` descarta esas respuestas tardías e incluye seis casos de regresión. El [implementador](impl_ui-dashboard-redesign-fase-4.md) y la [revisión independiente](review_ui-dashboard-redesign-fase-4.md) aprobaron la verificación con Node 26, pnpm 12, PostgreSQL 18 local y Oxfmt 0.82 bajo QEMU por falta de BMI2 en el procesador. Se reservaron puertos únicamente en la red aislada de pruebas. Revisión final en `96c203d`. Se normalizó el formato de los identificadores R48–R50 para la validación de cierre (`4894501`). Se preparó una propuesta para actualizar la especificación de #22 sin iniciar esa tarea. Sigue #27 según la decisión del 11 de diciembre.


## 2026-12-15 · TIV-28 fase 1


```
feature: tive-alert-presets
id: 28
inicio: 2026-12-15 · análisis desde main 721c4b6
plan: 10:40 · implementar R1–R10 con pruebas aisladas y revisión independiente
estado: done
datos reales: el usuario configurará OAuth y avisará para listar las cuentas. Sin consultas reales ni cambios en Tive.
spec_author: borrador terminado en specs/tive-alert-presets/requirements.md, aprobado por el usuario el 2026-12-15
implementer: R1–R10 integrados, pruebas focalizadas en verde. Verificación completa en verde (1.134 pruebas).
reviewer: aprobado sobre 05335f2, 1.134 pruebas en verde
diagnóstico: el primer init detectó el contrato de #5 R12. Se movió la orquestación a verification/application y se verificó el aislamiento sin modificar pruebas existentes.
```

[Implementación](impl_tive-alert-presets.md) · [Revisión](review_tive-alert-presets.md) · [Operación](../docs/tive/auditoria-presets.md)


## 2026-12-15 · TIV-29 Supervisión de alertas Tive


```
feature: tive-alert-supervision (#29)
inicio: 2026-12-15 · fase 2 desde 8c25805
plan: 13:10 · implementar R1–R12, probar con datos simulados y verificar en revisión independiente
agentes lanzados: spec_author, dominio, ejecución, interfaz
estado: done
spec_author: aprobado el 15 de diciembre por el usuario
implementer: 7191661 · pruebas focalizadas en verde, verificación completa en entorno aislado con datos sintéticos
reviewer: aprobado sobre 8b2cc73. Las dos verificaciones completas pasaron 1.169 pruebas.
verificación: se corrigió el nombre accesible de resultados en 796dfa0 y la sincronización de una prueba de #25 en fd0983a. Se reiniciaron las dos suites completas.
```

[Implementación](impl_tive-alert-supervision.md) · [Revisión](review_tive-alert-supervision.md) · [Guía](../docs/tive/supervision.md)

## 2026-12-15 · TIV-29 · Traducción de alertas

Se tradujeron los 29 activadores de supervisión y las categorías del catálogo en la web y los avisos de voz. Se mantienen las claves originales para consultar Tive y las etiquetas personalizadas del catálogo. La búsqueda de supervisión acepta nombres en español sin acentos y códigos originales. Se actualizó la guía con un ejemplo y una captura de datos simulados.

Verificación dirigida con compilación web, comprobación de tipos, 107 pruebas unitarias y Playwright en supervisión, catálogo, filtros, analítica y vistas adaptables. Las pruebas de datos usaron una base temporal aislada.

## 2026-12-15 · Propuesta visual para Monitoreo

[Maqueta interactiva](../docs/design/propuesta.html) con datos ficticios, selección de cuenta, atención de alertas, histórico, analítica y supervisión. Se verificaron los temas y la interacción en Chromium a 320, 390, 1024 y 1440 px. Pendiente de revisión visual del usuario antes de especificar cambios al producto.

## 2026-12-15 · Segunda propuesta de monitoreo

Tras descartar la primera dirección visual, se preparó [Radar](../docs/design/radar.html), una maqueta autónoma para revisar alertas y recorridos ilustrativos. En Chromium se comprobaron la búsqueda, la selección de cuenta, el zoom, los temas y la atención simulada a 320, 390, 1024 y 1440 px. Pendiente de valoración del usuario. La interfaz operativa sigue sin cambios.

## 2026-12-15 · Propuesta de cola de atención

La [tercera maqueta](../docs/design/cola.html) mantiene la distribución de Monitoreo e incorpora el detalle de Radar, con 250 incidencias abiertas ficticias. En modo Auto ajusta el tamaño de página a las filas completas que caben en la cola. En Chromium a 1440 × 900 se verificaron 8 filas con gráfica, 11 con la gráfica contraída y 17 en vista ampliada. También se probaron la agrupación, la resolución individual, los filtros, la entrada de alertas simuladas y la recuperación de posición en pantallas de 320 a 1920 px. La propuesta queda pendiente de valoración y no modifica la aplicación.

## 2026-12-15 · #30 · Modo muro del tablero

Se registró `wall-dashboard` en estado `pending`. El archivo `modo_muro_tablero_plan.md` no está disponible en este entorno. Se solicitó una copia para extraer los criterios de aceptación y preparar la especificación.

### Validación del plan de #30 · 2026-12-15

Se recibió el plan y se adoptó el nombre `modo-muro-tablero`. Se conservó #30 porque #28 corresponde a `tive-alert-presets`. Se añadieron ocho criterios, [R1–R17](../specs/modo-muro-tablero/requirements.md), diseño preliminar, tareas y trazabilidad. P2 provisional. Queda pendiente confirmar ambos webhooks con #4, resolver las decisiones del borrador y obtener aprobación humana.

### #30 · Revisión de payloads locales · 2026-12-15

En una consulta de solo lectura, `tive_events_raw` estaba vacía. Las 1.155 lecturas y las 77 filas de alertas procedían de API. De estas últimas, 47 eran LocationPerimeter, 28 ShipmentStopped y dos ShipmentArriveDepart de envíos distintos. Ambas tenían un detalle con `value` vacío, motivos Created y Closed y estado cerrado. No se puede deducir el sentido. [mapAlert](../apps/api/src/tive-api/infrastructure/http-tive-api-client.ts) selecciona campos antes de [guardar la alerta](../apps/api/src/reconciliation/domain/reconciliation-rest-mapper.ts). Sigue pendiente validar el webhook de cada sentido con #4.

### #30 · Contraste REST · 2026-12-15

Tras autenticar, se consultaron por GET los dos viajes locales. Las dos alertas de movimiento tienen `trigger.alertOn = Arrival` y nombre de dispositivo. El mapeo REST omite ambos campos. Se anotaron los [resultados anonimizados](../specs/modo-muro-tablero/requirements.md) y la distinción entre identificadores. Sin escrituras en Tive ni en PostgreSQL. Pendiente obtener evidencia de webhook con #4.

### #30 · Ampliación REST del 2026-12-15

Se revisaron 335 alertas de 76 viajes de la cuenta operativa. Hubo 20 llegadas en 19 viajes y ninguna alerta de salida. El preset con Departure no figuraba en los tramos. [Alcance y límites de la consulta](../specs/modo-muro-tablero/requirements.md). Solo autenticación y GET. Falta comprobar la cobertura efectiva y los webhooks de #4.

### #30 · Cobertura de salida y suscripciones · 2026-12-15

La [segunda revisión de la cuenta](../specs/modo-muro-tablero/requirements.md) encontró cero asignaciones de salida en 378 dispositivos y 123 tramos. Los dos webhooks reciben alertas según su configuración. La entrega local sigue sin verificarse. Solo autenticación, GET y lectura de PostgreSQL. No se enviaron eventos.

### #30 · Decisión de respaldo REST · 2026-12-15

El usuario confirmó el uso de webhooks y conciliación por fechas reales del tramo. Se revisó la identidad de los tramos con dos GET y se actualizó el borrador con R18–R23, tareas TDD y trazabilidad. El diseño contempla viajes completados sin checkpoint de incidencias y deduplicación en ambos órdenes. Sin cambios de aplicación. Faltan muestras de #4 y aprobación humana.

### #30 · Verificación del destino del webhook · 2026-12-15

Se comprobó en lectura la configuración POST JSON de #4. El destino coincide, TLS es válido y HEAD no permite concluir el estado de POST. No hay capturas locales. Se localizaron llegadas REST recientes para contrastar con Recent Requests. La estructura real, la firma y la persistencia siguen sin validar. Sin envíos de prueba ni cambios externos.

### #30 · Muestra de parada · 2026-12-15

Se correlacionó una parada cerrada con REST y se documentaron las diferencias de identificación sin guardar el cuerpo. Diez pruebas locales del receptor en verde. Se reprodujo la selección del ID anidado con valores ficticios. Falta el detalle de la respuesta 403. Sin reenvíos.

### #30 · Firma de la muestra de parada · 2026-12-15

El verificador de #3 aceptó el JSON aportado con la cabecera correspondiente y rechazó una copia con un espacio añadido. Prueba local sin reenvío. No se guardaron el cuerpo ni la firma en el repositorio. Falta identificar el servicio que respondió 403.

### #30 · Respuesta del primer intento · 2026-12-15

El 403 informó «Cuenta no autorizada». La suscripción de Tive incluye la cuenta operativa local. El receptor de esta versión no emite ese mensaje. Queda pendiente la correlación en el entorno desplegado. Sin cambios de permisos ni reenvíos.

### #30 · Diagnóstico del 403 · 2026-12-15

El código del VPS aportado por el usuario rechaza la cuenta operativa antes de guardar la alerta. Tive confirmó en lectura que el webhook incluye tanto la cuenta de prueba como la operativa. El servicio desplegado limita la recepción a la primera. Sin cambios de configuración ni reenvío.
