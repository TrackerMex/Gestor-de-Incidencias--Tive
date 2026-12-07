# impl: event-worker
Fecha: 2026-12-07 · Rama: `TIV-4-event-worker` (worktree `.worktrees/impl-event-worker/`)
Spec aprobada: `specs/event-worker/requirements.md` (`status: approved`, casilla humana 2026-12-07).

## Archivos creados
- `apps/api/src/processing/domain/` — `worker-event.ts` (RawEvent), `worker-error.ts` (WorkerError con `reason`: unknown-shape|missing-device-id|missing-alert-id|invalid-is-closed), `classification.ts` (Alert con objeto → alerta; DeviceId sin Alert → lectura; resto → unknown-shape), `tolerant-date.ts` (epoch ms/s, ISO con/sin zona, 7 decimales, fechas extremas, null ante lo no parseable), `normalize.ts` (mapeos R3/R4 + cadenas de fallback), `event-queue.ts`/`reading-store.ts`/`alert-store.ts` (puertos).
- `apps/api/src/processing/application/` — `claim-batch.use-case.ts`, `process-event.use-case.ts` (clasificar → normalizar → upsert → incidencia → marcar; permanentes a `error` directo, transitorios con reintentos), `run-worker-cycle.use-case.ts` (reclama lote FIFO, procesa, devuelve `{claimed, done, errored}`).
- `apps/api/src/processing/infrastructure/` — `drizzle-event-queue.ts` (claim `SELECT … FOR UPDATE SKIP LOCKED` + `UPDATE` en una transacción; markDone/markPending/markError con `attempts`/`last_error`; resetStuck), `drizzle-reading-store.ts` y `drizzle-alert-store.ts` (`INSERT … ON CONFLICT DO NOTHING` + `returning`, numerics como texto), `worker-loop.ts` (reset al arrancar, ciclo + sleep hasta `shouldStop`, sin abortar ante fallos).
- `apps/api/src/incidents/domain/` — `incident-lifecycle.ts` (puerto `openFromAlert`/`closeFromAlert`), `incident-records.ts` (puerto de persistencia).
- `apps/api/src/incidents/application/manage-incident.use-case.ts` — `createIncidentLifecycle`: crea si falta (opened_at del evento), corrige `opened_at` al mínimo, añade `opened` solo si no existe, fija `closed_at` solo si es null + evento `closed`; nunca toca `status` (H1 vinculante).
- `apps/api/src/incidents/infrastructure/drizzle-incident-records.ts` — find-or-create por `alert_id`, eventos condicionales, updates de fechas.
- Tests: unitarios de dominio y casos de uso con puertos falsos y fixtures (`classification`, `tolerant-date`, `normalize` con R12, `manage-incident`, `process-event`, `run-worker-cycle`, `worker-loop` con reloj falso, `processing-module` R13); integración contra Postgres scratch (`drizzle-event-queue`, `drizzle-telemetry`, `drizzle-incidents`, `process-event` veneno + doble procesado, `main.worker` E2E con arranque/parada real).
- `apps/api/src/config/worker-config.test.ts` — R1 (batch 100), R8 (maxAttempts 5), R11 (enabled true, intervalo 5000).

## Archivos modificados
- `apps/api/src/config/config.ts` — sección `worker` (`WORKER_ENABLED` por defecto true con `booleanFlag`, `WORKER_POLL_INTERVAL_MS` 5000, `WORKER_BATCH_SIZE` 100, `WORKER_MAX_ATTEMPTS` 5) + 4 nombres en `CONFIG_ENV_VARS`. `loadConfig` y `/health` intactos.
- `apps/api/src/main.ts` — pool propio del worker, composición (stores + `createIncidentLifecycle`), bucle gated por `config.worker.enabled`, parada que espera el ciclo activo y cierra el pool con el resto (espejo de la recuperación de #3).
- `.env.example` y `docs/conventions.md` — las 4 variables documentadas con valores de ejemplo no secretos (AGENTS.md §4, exige el implementer).
- `specs/event-worker/design.md` — mención a `run-worker-cycle` y puertos exportables para #7.
- `specs/event-worker/traceability.md` — 13/13 filas completas, sin "pendiente".

## Requisitos cubiertos
- R1: test `db-migrate…` no; test `apps/api/src/config/worker-config.test.ts::R1…` + `drizzle-event-queue.integration.test.ts::R1…`, commits `1ecd504` + `5234b1e`
- R2: test `classification.test.ts::R2…`, commit `1c5f64b`
- R3: tests `normalize.test.ts::R3…` + `drizzle-telemetry.integration.test.ts::R3…`, commits `1c5f64b` + `17fc3b1`
- R4: tests `normalize.test.ts::R4…` + `drizzle-telemetry…::R4…`, commits `1c5f64b` + `17fc3b1`
- R5: test `tolerant-date.test.ts::R5…`, commit `1c5f64b`
- R6: tests `manage-incident.use-case.test.ts::R6…` + `drizzle-incidents.integration.test.ts::R6…`, commit `639cd45`
- R7: tests `manage-incident.use-case.test.ts::R7…` + `drizzle-incidents.integration.test.ts::R7…`, commit `639cd45`
- R8: tests `worker-config` + `drizzle-event-queue` + `process-event.use-case` + `process-event.integration`, commits `1ecd504` + `5234b1e` + `d951cd9`
- R9: test `process-event.integration.test.ts::R9…`, commit `d951cd9`
- R10: test `drizzle-event-queue.integration.test.ts::R10…`, commit `5234b1e`
- R11: tests `worker-config` + `run-worker-cycle` + `worker-loop` + `main.worker.integration`, commits `1ecd504` + `8aae7e4`
- R12: tests `normalize.test.ts::R12…` + `drizzle-telemetry…::R12…`, commits `1c5f64b` + `17fc3b1`
- R13: test `processing-module.test.ts::R13…`, commit `8aae7e4`

## Decisiones de diseño
- Sin migraciones: el esquema de #2 ya tenía todo (unicidades, parcial de `incidents(alert_id)`, checks). Los numerics de Drizzle son strings: el adaptador convierte con `String(v)`.
- `ON CONFLICT … DO NOTHING` + `returning({id})` distingue insertado/duplicado sin segunda consulta.
- Reclamo y marcado en transacciones separadas por fila salvo el claim (una transacción): un fallo no revierte el lote (decisión 14 de la revisión).
- `processEvent` nunca lanza por el evento: los errores permanentes van directos a `error` con código; los transitorios reintentan hasta `maxAttempts`.
- El bucle traga fallos de ciclo (DB caída) y sigue intentando; la parada solo interrumpe la espera, nunca un ciclo activo.
- `main.ts` crea el pool del worker siempre (perezoso: sin conexión hasta el primer uso) pero el bucle solo arranca con `WORKER_ENABLED=true`.
- Sin logger nuevo: la observabilidad es la tabla (`status`/`attempts`/`last_error` códigos, sin payload) más el conteo del ciclo.

## Verificación de la entrega
`./init.sh` en el worktree: exit 0 (15 s; `Tests pasados (15 s)`).
```
✅ Tests pasados (15 s)
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```
Suites: apps/api unit 166/166, raíz unit 24/24, apps/api integración 72/72, raíz integración 4/4; `fail 0`, `skipped 0` en todas (360 ✔ en total, incluidos boot tests y `architecture.test.ts`).
- `pnpm typecheck` estricto verde (`erasableSyntaxOnly`: sin enums ni parameter properties; `verbatimModuleSyntax` con `import type`).
`graphify update .` ejecutado (sin `graphify-out/graph.json` previo: no hubo consultas previas; el grafo quedó actualizado e ignorado por git).

## Notas para el reviewer
- La spec no se contradice en nada implementable: H1 se cumple (ningún código toca `incidents.status`; la lista «Abierta · condición cerrada» es de #11). Sin envíos/dispositivos nuevos, sin cambios de esquema.
- Revisar especialmente: `claimBatch` (`FOR UPDATE SKIP LOCKED` + `UPDATE` en la misma transacción, `IN (${sql.join(...)})` en vez de `ANY(array)`), la transición `closed` sin `opened` previo (provisional + corrección al mínimo), y que `last_error` nunca contiene el payload (solo códigos).
- R9 se probó reinyectando `pending` manualmente y reprocesando: conteos idénticos en las 5 tablas.
