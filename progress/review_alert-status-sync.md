# review: alert-status-sync
Fecha: 2026-12-07
Veredicto: APROBADO

Feature #10 · TIV-9 · rama `TIV-9-alert-status-sync` (worktree `.worktrees/impl-alert-status-sync/`, commits `1d0b1fe`..`92c19fb` sobre `main`).
Revisado contra: `specs/alert-status-sync/requirements.md` (R1–R16 + "Decisiones tomadas"),
`design.md`, `traceability.md`, `docs/design/maqueta.md`, `docs/tive/api.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos (incl. Playwright) | **exit 0** (`Tests pasados (111 s)`): `apps/web` `vite build` + unit + Playwright Chromium `38 passed (1.3m)`; `apps/api` unit verde; `apps/api` integration 125/125; raíz integration 4/4 (`fail 0`, `skipped 0`); typecheck (`tsc --noEmit` + `svelte-check` 0 errors/0 warnings). |
| Sesión y permisos en backend (R1, R16) | `operator.routes.ts` exige `requireAuth` (`401`) y `requirePermission('tive:alert:write')` (`403`) en `attend`, `resolve`, `observations` y `operations`; `sync/requeue` exige rol vigente `admin` (`403` para `monitorista`). |
| Atomicidad e idempotencia (R4, R6, R7) | `drizzle-operator-store.ts` persiste estado, `incident_events`, `audit_log`, `incident_action_receipts` (`Idempotency-Key`), `incident_tive_outbox` y `pg_notify` en una única `this.db.transaction(...)`; concurrencia y `seq` cubiertos en `operator-store.integration.test.ts` y `outbox-claim.integration.test.ts`. |
| Outbox, Tive #5 y sin vínculo (R8–R11) | `DispatchOutboxJob` usa `TiveApiClient` (#5) con objetivos `1` (`InProgress`) y `2` (`Resolved`), backoff `30/60/120/240` s hasta 5 intentos sin bloquear la respuesta (`202` tras commit); sin destino válido confirma local (`200` `not_applicable`/`blocked`) sin hacer `PUT`; errores saneados sin secretos (`classify`). |
| Observaciones y resolución guiada (R3, R5, R13) | `observation_added` nunca crea trabajo en el outbox ni llama a Tive; resolver exige resultado y notas, permite `open → resolved` directo y checklist incompleto guardando los pasos marcados. |
| Privacidad, SSE y XSS (R12, R14) | Rutas públicas (`/api/dashboard/*`) y SSE (`{}`) no exponen observaciones, notas, operador ni estado de sincronización; `rg -n "\{@html" apps/web/src` devuelve 0 coincidencias. |
| Migraciones y compatibilidad (R15) | `0008_incident-sync.sql` y `0009_incident-sync-seq.sql` aplican limpias; pruebas usan transporte falso (sin llamadas a la API real); #3, #5, #6, #9, #11 y #12 pasan sin regresiones. |
| Capas y aislamiento (C3) | `rg` confirma `incidents/domain` y `incidents/application` sin imports de `drizzle`, `pg`, `hono` ni `infrastructure/`. |

## Checklist C2 — Estado coherente
- [x] Solo `alert-status-sync` `in_progress` en el worktree (`./init.sh` supera gates de `in_progress`)
- [x] `progress/impl_alert-status-sync.md` completo y consistente con `git log main..HEAD`

## Checklist C3 — Arquitectura
- [x] `incidents/` organizado en `domain/`, `application/` e `infrastructure/`
- [x] Puertos en `domain/` son interfaces puras; `application/` depende solo de interfaces

## Checklist C4 — TDD
- [x] Cada requisito R1–R16 tiene al menos un test que lo nombra
- [x] Historial de commits incremental por grupo de requisitos (`1d0b1fe`, `ac72751`, `cc8c740`, `66bf6fe`, `5ca73e7`, `afa506d`, `40795f8`, `92c19fb`)

## Checklist C5 — Trazabilidad
- [x] `specs/alert-status-sync/traceability.md` sin filas "pendiente" (16/16 completas)
- [x] Todos los hashes del informe (`1d0b1fe`, `ac72751`, `cc8c740`, `66bf6fe`, `5ca73e7`, `afa506d`, `40795f8`) existen en `main..HEAD` (nota menor: la tabla usa etiquetas `C1`..`C5` mapeadas en `progress/impl_alert-status-sync.md`).

## Checklist C6 — Spec aprobada
- [x] `specs/alert-status-sync/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — extiende `incidents/` y `apps/web/` sin dejar módulos huérfanos

## Observaciones
Ninguna bloqueante.

## Output de ./init.sh
```
══════════════════════════════════════════
  INIT — Tive · Gestor de Incidencias (Harness SDD)
══════════════════════════════════════════
→ Verificando entorno...
✅ node disponible (/home/pakotako/.local/share/pnpm/bin/node)
✅ pnpm disponible (/home/pakotako/.local/share/pnpm/bin/pnpm)
✅ docker disponible (/usr/bin/docker)
✅ graphify disponible (/home/pakotako/.local/bin/graphify)
→ Verificando variables de entorno...
✅ .env encontrado
✅   DATABASE_URL definida
→ Instalando dependencias...
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Done in 29ms using pnpm v12.26.0
✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
⚠️  Feature en progreso: alert-status-sync
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para done
✅ Feature 'webhook-receiver' supera los gates para done
✅ Feature 'tive-api-client' supera los gates para done
✅ Feature 'event-worker' supera los gates para done
✅ Feature 'auth-roles' supera los gates para done
✅ Feature 'alert-status-sync' supera los gates para in_progress
✅ Feature 'web-dashboard' supera los gates para done
✅ Feature 'alert-catalog' supera los gates para done
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/web: vite build + node --test + Playwright Chromium 38 passed (1.3m)
apps/api unit: pass, 0 fail, 0 skipped
apps/api integration: 125/125 pass, 0 fail, 0 skipped
raíz integration: 4/4 pass, 0 fail, 0 skipped
✅ Tests pasados (111 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
svelte-check found 0 errors and 0 warnings
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.

  Features: 8/15 completadas | 6 pendientes

  Próxima feature:
  [#4] webhook-live-test (P1)
```
