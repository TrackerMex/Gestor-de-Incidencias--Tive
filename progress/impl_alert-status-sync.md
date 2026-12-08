# Informe de implementación — alert-status-sync (feature #10 · TIV-9)

Rama: `TIV-9-alert-status-sync` (worktree `.worktrees/impl-alert-status-sync`).
Spec aprobada por humano: 2026-12-07. Todos los R-ids nombran sus tests en `specs/alert-status-sync/traceability.md` (sin filas pendientes).

## Commits (todos con `Co-Authored-By: OpenCode <noreply@opencode.ai>`)

- `1d0b1fe` feat(incidents): recibos y outbox con migración versionada (R15)
- `ac72751` feat(incidents): política, casos de uso y validación (R2,R3,R5,R6,R13,R16)
- `cc8c740` feat(incidents): store transaccional, rutas y cableado (R1,R2,R3,R4,R5,R6,R7,R8,R13,R16)
- `66bf6fe` feat(incidents): orden total del outbox con `seq` (R11,R16)
- `5ca73e7` feat(incidents): dispatcher y consumidor del outbox (R9,R10,R11)
- `afa506d` feat(incidents): integración de reclamación y SSE del outbox (R9,R11)
- `40795f8` feat(web,incidents): operativa del detalle con sesión (R9,R12,R13,R14,R16)

## Qué se implementó

- **API operativa** `GET/POST /api/incidents/:id/{attend,resolve,observations,sync/requeue,operations}` con `requireAuth` + permiso `tive:alert:write`; requeue solo admin. `202` con `syncStatus: pending` tras commit sin esperar a Tive; `200` local en R8; `409 {error:'conflict', status}`; fallos locales → `503 {error:'unavailable'}`.
- **Persistencia**: `incident_action_receipts` + `incident_tive_outbox` (UNIQUE por incidencia/actor/clave; `seq bigserial` para orden total), escritura en una sola transacción (estado, evento, auditoría, recibo, job, `pg_notify`).
- **Outbox**: `DispatchOutboxJob` con cliente de #5 (fake transport en tests), backoff 30/60/120/240 s, máx. 5 ejecuciones, solo objetivo vigente; `runOutboxLoop` cableado en `main.ts` con cliente dedicado; sin `TIVE_*` el consumidor queda deshabilitado pero las rutas locales responden.
- **SPA**: sección «Acciones operativas» solo con sesión — «En progreso · <email>» / «Resuelta», sync («Pendiente», «Reintentando» + próximo intento, «Sincronizada», «Sincronización fallida» + motivo, «No aplicable…», «Bloqueada…»), Atender, Resolver (resultado obligatorio, notas obligatorias, checklist `step-{i}` o «Protocolo no disponible»), observaciones, bitácora con autor y hora en `America/Mexico_City`, reprogramación solo admin. 409 refresca y conserva campos; 401/403 van a los guardias de #9.

## Decisiones vinculantes aplicadas

Resolución directa open→resolved sin evento intermedio; sin vínculo Tive se confirma local con `not_applicable`/`blocked`; checklist incompleto no bloquea; solo admin reprograma (auditado); observaciones/notas/identidad/sync solo con sesión y nunca salen a Tive; SSE `dashboard_invalidate` refresca la proyección.

## Verificación

- `tsc --noEmit` API + `svelte-check`/`tsc` web: 0 errores.
- API: 66 tests de `src/incidents/**` + boot ops en verde (unit + integración con Postgres).
- Web: 3 unit + 7 Playwright `tests/ops-actions.spec.ts` en verde (construye `dist` antes).
- `./init.sh` final: ✅ verde (install, 111 s de tests, typecheck API + web sin errores). Rama sin pushes; `feature_list.json`, `STATUS.md` y `progress/current.md` intactos.

## Para el reviewer

`progress/review_alert-status-sync.md` pendiente. Puntos a mirar: doble prefijo de rutas (`/:id/*` montado en `/api/incidents`), `failedOperationId` = job id en requeue, y que `checkedSteps` se reinicia con cada SSE (aceptado: el 409 conserva campos, el SSE refresca datos).
