# review: event-worker
Fecha: 2026-12-07
Veredicto: APROBADO

Feature #6 · TIV-4 · rama `TIV-4-event-worker` (worktree `.worktrees/impl-event-worker/`, commits `1ecd504`..`237457e` sobre `main`).
Revisado contra: `specs/event-worker/requirements.md` (R1–R13 + "Decisiones tomadas"),
`design.md`, `traceability.md`, `docs/tive/webhook.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos en el worktree | **exit 0** (`Tests pasados (14 s)`): apps/api unit 166/166 (2608,08 ms), raíz unit 24/24, apps/api integration 72/72 (8177,69 ms), raíz integration 4/4 (890,54 ms); `fail 0`, `skipped 0`; typecheck estricto sin errores. |
| Claim `FOR UPDATE SKIP LOCKED` (R1, R10) | `DrizzleEventQueue.claimBatch` ejecuta `SELECT … FOR UPDATE SKIP LOCKED` + `UPDATE` en `db.transaction`; `dos reclamaciones concurrentes devuelven conjuntos disjuntos` y `resetStuck` pasa en verde. |
| Idempotencia (R3, R4, R9) | `INSERT … ON CONFLICT DO NOTHING` en `readings` y `alerts`, más verificación en `process-event.integration.test.ts::R9: procesar dos veces no duplica nada` con conteos idénticos. |
| Fuera de orden y decisión H1 (R6, R7) | `createIncidentLifecycle`: `openFromAlert` crea si falta, corrige `opened_at` al mínimo y nunca limpia `closed_at` ni reabre; `closeFromAlert` crea provisional si falta, fija `closed_at` solo si es `null` y nunca modifica `status`. |
| Campos desconocidos, faltantes y fechas (R3–R5, R12) | Claves desconocidas ignoradas en columnas y preservadas `deep-equal` en `raw`; faltantes en `null`; `parseTolerantDate` cubre 13 dígitos (ms), 10 dígitos (s), ISO con `Z`, `+00:00`, sin zona (UTC), 7 decimales y fechas extremas. |
| Permanentes vs transitorios (R8) | `processEvent` envía `WorkerError` y `unknown-shape` directo a `error`; transitorios incrementan `attempts` y vuelven a `pending` hasta `WORKER_MAX_ATTEMPTS` (5), aparcando en `error` con código corto (sin payload). |
| Compatibilidad con #3 y `/health` | Todos los tests de `health` e ingesta de #3 siguen en verde dentro de `./init.sh`. |
| Capas y aislamiento (R13, C3) | `rg`, `processing-module.test.ts` y `architecture.test.ts` confirman `domain/` y `application/` de `processing/` e `incidents/` sin imports de `drizzle`, `pg`, `hono` ni `infrastructure/`. |

## Checklist C2 — Estado coherente
- [x] Solo `event-worker` `in_progress` en el worktree (`./init.sh` supera gates de `in_progress`)
- [x] `progress/impl_event-worker.md` completo y consistente con `git log main..HEAD`

## Checklist C3 — Arquitectura
- [x] `processing/` e `incidents/` con `domain/`, `application/` e `infrastructure/`
- [x] Puertos en `domain/` son interfaces puras; `application/` depende solo de interfaces

## Checklist C4 — TDD
- [x] Cada requisito R1–R13 tiene al menos un test (`describe('R<n>: ...')`) que lo nombra
- [x] Historial de commits incremental por grupo de requisitos (`1ecd504`, `1c5f64b`, `5234b1e`, `17fc3b1`, `639cd45`, `d951cd9`, `8aae7e4`, `237457e`)

## Checklist C5 — Trazabilidad
- [x] `specs/event-worker/traceability.md` sin filas "pendiente" (13/13 completas)
- [x] Todos los hashes de `traceability.md` (`1ecd504`, `5234b1e`, `1c5f64b`, `17fc3b1`, `639cd45`, `d951cd9`, `8aae7e4`) existen en `main..HEAD` y corresponden a los tests y código de cada requisito
- [x] Commits siguen la convención `feat(<scope>): <desc> (R-ids)`

## Checklist C6 — Spec aprobada
- [x] `specs/event-worker/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — módulos nuevos (`processing/`, `incidents/`), no reemplazan código existente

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
Done in 31ms using pnpm v12.26.0
✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
⚠️  Feature en progreso: event-worker
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para done
✅ Feature 'webhook-receiver' supera los gates para done
✅ Feature 'tive-api-client' supera los gates para done
✅ Feature 'event-worker' supera los gates para in_progress
✅ Feature 'auth-roles' supera los gates para spec_ready
✅ Feature 'web-dashboard' supera los gates para spec_ready
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/api unit: 166/166 pass, 0 fail, 0 skipped (duration_ms 2608.08)
raíz unit: 24/24 pass, 0 fail, 0 skipped
apps/api integration: 72/72 pass, 0 fail, 0 skipped (duration_ms 8177.69)
raíz integration: 4/4 pass, 0 fail, 0 skipped (duration_ms 890.54)
✅ Tests pasados (14 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
$ tsc --noEmit -p .
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.
  Features: 4/11 completadas | 4 pendientes
  Próxima feature:
  [#4] webhook-live-test (P1)
```
