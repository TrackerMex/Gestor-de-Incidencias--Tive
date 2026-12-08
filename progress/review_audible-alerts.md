# review: audible-alerts
Fecha: 2026-12-08
Veredicto: APROBADO

Feature #13 · TIV-13 · rama `TIV-13-audible-alerts` (worktree `.worktrees/impl-audible-alerts/`, commits `fea4aa0`..`da8624a` sobre `main`).
Revisado contra: `specs/audible-alerts/requirements.md` (R1–R14, "Decisiones tomadas" y "Respuestas del humano"),
`design.md`, `traceability.md`, `docs/design/maqueta.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos (incl. Playwright) | **exit 0** (`Tests pasados (142 s)`): `apps/web` `vite build` + unit + Playwright Chromium `49 passed (1.7m)`; `apps/api` unit verde; `apps/api` integration 143/143; raíz integration 4/4 (`fail 0`, `skipped 0`); typecheck (`tsc --noEmit` + `svelte-check` 0 errors/0 warnings). |
| Modo inicial, gesto y preferencias (R5–R7) | `DEFAULT_AUDIO_MODE = 'all'` («Todas»); motor inactivo hasta pulsar «Activar audio»; preferencia y silencio recordados y cancelación limpia al silenciar. |
| Solo altas nuevas y sin repetir en reconexión/recarga (R2, R3, R11) | `0011_audio-arrivals.sql` (`AFTER INSERT ON incidents`) registra solo inserciones nuevas con contador bloqueado; `arrivals-consumer.ts` fija línea base en `ready` y deduplica por UUID; altas en desconexión van a lista y bitácora sin audio. Bitácora en `sessionStorage` con tope `100` (`AUDIO_LOG_LIMIT`). |
| Voces, degradación y recuperación (R4, R9, R14) | `selectVoice` prefiere `es-MX`, luego otra `es*`, y degrada a pitido + aviso visual; severidad y etiqueta vienen del resolvedor de #12; `origin === 'api'` no suena y registra «Recuperada por conciliación · sin audio» (`RECOVERED_LOG_TEXT`). |
| Regla única de simulación (R13) | `apps/api/src/simulation/domain/simulation.ts`: `classifySimulation`, `isSimulatedRaw` (`IsSimulation === true` únicamente; resto real) y `simulationSqlPredicate`; `simulation-sql.integration.test.ts` verifica equivalencia dominio↔SQL en Postgres sobre 12 casos; reutilizable por #8, #14 y #15. En UI `decideArrival` descarta simulaciones sin audio. |
| Público, sin secretos ni XSS (R1, R10) | Funciona sin sesión ni llamadas a Tive y no expone observaciones/operadores; `rg -n "\{@html" apps/web/src` devuelve 0 coincidencias. |
| Compatibilidad con #6, #7, #10, #11 y #12 | Todas las suites previas pasan sin regresiones en `./init.sh`. |

## Checklist C2 — Estado coherente
- [x] Solo `audible-alerts` `in_progress` en el worktree (`./init.sh` supera gates de `in_progress`)
- [x] `progress/impl_audible-alerts.md` completo y consistente con `git log main..HEAD`

## Checklist C3 — Arquitectura
- [x] `apps/api/src/simulation/` (dominio + tests) y extensiones de `dashboard/`/`alert-catalog/` respetan `docs/architecture.md` y `architecture.test.ts`

## Checklist C4 — TDD
- [x] Cada requisito R1–R14 tiene al menos un test que lo nombra
- [x] Historial de commits incremental por grupo de requisitos (`fea4aa0`, `9e085fb`, `ebc12b2`, `ca01fb2`, `34e3a66`, `e571b82`, `960bb4c`, `da8624a`)

## Checklist C5 — Trazabilidad
- [x] `specs/audible-alerts/traceability.md` sin filas "pendiente" (14/14 completas)
- [x] Todos los hashes del informe (`fea4aa0`, `9e085fb`, `ebc12b2`, `ca01fb2`, `34e3a66`, `e571b82`, `960bb4c`) existen en `main..HEAD` (la tabla usa etiquetas `C1`..`C6`).

## Checklist C6 — Spec aprobada
- [x] `specs/audible-alerts/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — módulo `simulation/` nuevo y extensiones sobre `dashboard/`/`apps/web/`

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
Done in 30ms using pnpm v12.26.0
✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
⚠️  Feature en progreso: audible-alerts
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para done
✅ Feature 'webhook-receiver' supera los gates para done
✅ Feature 'tive-api-client' supera los gates para done
✅ Feature 'event-worker' supera los gates para done
✅ Feature 'reconciliation' supera los gates para done
✅ Feature 'gap-detection' supera los gates para spec_ready
✅ Feature 'auth-roles' supera los gates para done
✅ Feature 'alert-status-sync' supera los gates para done
✅ Feature 'web-dashboard' supera los gates para done
✅ Feature 'alert-catalog' supera los gates para done
✅ Feature 'audible-alerts' supera los gates para in_progress
✅ Feature 'dashboard-filters' supera los gates para spec_ready
✅ Feature 'analytics' supera los gates para spec_ready
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/web: vite build + node --test + Playwright Chromium 49 passed (1.7m)
apps/api unit: pass, 0 fail, 0 skipped
apps/api integration: 143/143 pass, 0 fail, 0 skipped
raíz integration: 4/4 pass, 0 fail, 0 skipped
✅ Tests pasados (142 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
svelte-check found 0 errors and 0 warnings
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.

  Features: 10/15 completadas | 1 pendientes

  Próxima feature:
  [#4] webhook-live-test (P1)
```
