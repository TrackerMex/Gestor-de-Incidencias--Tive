# review: reconciliation
Fecha: 2026-12-08
Veredicto: APROBADO

Feature #7 · TIV-6 · rama `TIV-6-reconciliation` (worktree `.worktrees/impl-reconciliation/`, commits `0e96444`..`329977a` sobre `main`).
Revisado contra: `specs/reconciliation/requirements.md` (R1–R10, "Decisiones tomadas" y "Respuestas del humano"),
`design.md`, `traceability.md`, `docs/tive/api.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos (incl. Playwright) | **exit 0** (`Tests pasados (121 s)`): `apps/web` `vite build` + unit + Playwright Chromium `42 passed (1.4m)`; `apps/api` unit verde; `apps/api` integration 135/135; raíz integration 4/4 (`fail 0`, `skipped 0`); typecheck (`tsc --noEmit` + `svelte-check` 0 errors/0 warnings). |
| Candado exclusivo y `ReconciliationTrigger` (R1) | `PostgresReconciliationLock` (`pg_try_advisory_lock`) exclusivo en test concurrente; `ReconciliationTriggerService` devuelve `accepted`, `busy` o `unavailable` (desactivada o sin Tive) y libera el candado en `finally`. |
| Checkpoints por envío y apartados (R5, Resp. 5) | `shipment-checkpoint.ts` y `DrizzleCheckpointStore`: avance por envío, apartado tras 5 fallos, reintento automático cada `RECONCILIATION_PARKED_RETRY_MINUTES` (60 min), «Conciliar ahora» (`manual`) los incluye siempre y un éxito pone `consecutiveFailures = 0` y `parked = false`. |
| Dedupe `source='api'` y H1 (R4) | `run-reconciliation-round.integration.test.ts::R4` confirma `source = 'api'` en lecturas/alertas, cero duplicados frente al webhook y sin modificar `incidents.status`. |
| Cliente compartido #5, R10 y arranque (R2, R6, R10) | `main.ts` comparte una instancia de `HttpTiveApiClient` (límite 100 req/min); R10 consulta `transmissionInterval` (máx. 1 por dispositivo y ronda) y conserva la última instantánea si falla el listado (`0010_reconciliation-context.sql`); `reconciliation-loop.ts` no ejecuta ronda propia al arrancar; `/health` y tablero arrancan sin credenciales de Tive. |
| Disparo manual, auditoría y UI (R7, R8) | `POST /api/reconciliation/run` responde `202`/`409`/`401`/`403`/`503` según caso, solo `admin` (`tive:sync:run`), y audita en `audit_log`; `Admin.svelte` + `reconciliation.spec.ts` verifican vista en hora de México, `202` + sondeo y bloqueo para no-admin. |
| Seguridad, XSS y compatibilidad (R9) | Sin secretos en errores/logs; `rg -n "\{@html" apps/web/src` devuelve 0 coincidencias; #3, #5, #6, #9, #10, #11 y #12 pasan sin regresiones. |
| Capas y aislamiento (R9, C3) | `rg` y `architecture.test.ts` confirman `reconciliation/domain` y `application` sin imports de `drizzle`, `pg`, `hono` ni `infrastructure/`. |

## Checklist C2 — Estado coherente
- [x] Solo `reconciliation` `in_progress` en el worktree (`./init.sh` supera gates de `in_progress`)
- [x] `progress/impl_reconciliation.md` completo y consistente con `git log main..HEAD`

## Checklist C3 — Arquitectura
- [x] `reconciliation/` organizado en `domain/`, `application/` e `infrastructure/`
- [x] Puertos en `domain/` son interfaces puras; `application/` depende solo de interfaces

## Checklist C4 — TDD
- [x] Cada requisito R1–R10 tiene al menos un test que lo nombra
- [x] Historial de commits incremental por grupo de requisitos (`0e96444`, `e63dc47`, `1050d46`, `54a4eeb`, `62fe0ee`, `da0dbe2`, `7a3c2a1`, `329977a`)

## Checklist C5 — Trazabilidad
- [x] `specs/reconciliation/traceability.md` sin filas "pendiente" (10/10 completas)
- [x] Todos los hashes del informe (`0e96444`, `e63dc47`, `1050d46`, `54a4eeb`, `62fe0ee`, `da0dbe2`, `7a3c2a1`) existen en `main..HEAD` (la tabla usa etiquetas `C1`..`C7`).

## Checklist C6 — Spec aprobada
- [x] `specs/reconciliation/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — módulo nuevo (`reconciliation/`), no reemplaza código existente

## Observaciones
Ninguna bloqueante. Nota declarada en R4: la confirmación con payloads reales de la equivalencia `Alert.AlertId` ↔ `alertId` REST queda sujeta a la feature #4 (`webhook-live-test`).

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
Done in 27ms using pnpm v12.26.0
✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
⚠️  Feature en progreso: reconciliation
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para done
✅ Feature 'webhook-receiver' supera los gates para done
✅ Feature 'tive-api-client' supera los gates para done
✅ Feature 'event-worker' supera los gates para done
✅ Feature 'reconciliation' supera los gates para in_progress
✅ Feature 'gap-detection' supera los gates para spec_ready
✅ Feature 'auth-roles' supera los gates para done
✅ Feature 'alert-status-sync' supera los gates para done
✅ Feature 'web-dashboard' supera los gates para done
✅ Feature 'alert-catalog' supera los gates para done
✅ Feature 'audible-alerts' supera los gates para spec_ready
✅ Feature 'dashboard-filters' supera los gates para spec_ready
✅ Feature 'analytics' supera los gates para spec_ready
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/web: vite build + node --test + Playwright Chromium 42 passed (1.4m)
apps/api unit: pass, 0 fail, 0 skipped
apps/api integration: 135/135 pass, 0 fail, 0 skipped
raíz integration: 4/4 pass, 0 fail, 0 skipped
✅ Tests pasados (121 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
svelte-check found 0 errors and 0 warnings
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.

  Features: 9/15 completadas | 1 pendientes

  Próxima feature:
  [#4] webhook-live-test (P1)
```
