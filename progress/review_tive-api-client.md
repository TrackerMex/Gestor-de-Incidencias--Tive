# review: tive-api-client
Fecha: 2026-12-07
Veredicto: APROBADO

Feature #5 · TIV-5 · rama `TIV-5-tive-api-client` (worktree `.worktrees/impl-tive-api-client/`, commits `50569d0`..`b4a07a6` sobre `main`).
Revisado contra: `specs/tive-api-client/requirements.md` (R1–R12 + "Decisiones tomadas"),
`design.md`, `traceability.md`, `docs/tive/api.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos en el worktree | **exit 0** (`Tests pasados (9 s)`): apps/api unit 122/122 (2445,55 ms), raíz unit 24/24, apps/api integration 52/52 (3247,12 ms), raíz integration 4/4 (860,31 ms); `fail 0`, `skipped 0`; typecheck estricto sin errores. |
| `loadTiveConfig` y compatibilidad (#1/#3) | `loadTiveConfig(env)` en `apps/api/src/config/config.ts:108` independiente de `loadConfig(env)`; tests de `/health` e ingesta #3 pasan sin regresiones. Las 6 variables nuevas están en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`. |
| Token compartido, single-flight y `401` | `TiveTokenProvider` (`tive-token-provider.ts`) envía `FormData` sin `revoke_existing_tokens`, comparte `inFlight` (single-flight), renueva antes de vencer (`refreshMarginS`), `401` en `/authenticate` → `TiveAuthError` sin reintento; `performTiveRequest` invalida y reintenta 1 vez ante `401` y lanza `TiveAuthError` si persiste. |
| Cabeceras y operaciones | `performTiveRequest` envía `Authorization: Bearer ...` y `x-tive-account-id` en envíos/dispositivos/alertas, omitiendo `x-tive-account-id` en `GET /Accounts`. |
| Paginación `next` | `HttpTiveApiClient.getPaged` acota `PageSize` a 50, sigue `next`, reescribe origen completo (`protocol` + `host`) al de `baseUrl` en `rewriteNext` y corta bucles con `Set<string>`. |
| Rate limit y reintentos | `TiveRateLimiter` limita a 100 req / 60 000 ms por `method + routeTemplate + accountId`; `429` parsea `Retry-After` (segundos o HTTP-date) con tope `60_000` ms y máx. 3 reintentos; `5xx`/red/timeout → máx. 3 reintentos con backoff (`500`/`1000`/`2000` ms); `4xx` (`400`/`403`/`404`) → sin reintento (`TiveApiError`). |
| `PUT` estado de alerta y seguridad | `updateAlertStatus` acepta `0`/`1`/`2` con `200` vacío y rechaza `3` localmente sin HTTP; `tive-secret-hygiene.test.ts` y errores del módulo no exponen `client_secret`, `access_token` ni `Authorization`. |
| Tests aislados y rápidos | Sin llamadas a la API real ni esperas reales largas (`FetchFn` y `TiveClock` inyectados; 122 tests unitarios de `apps/api` en 2,45 s). |

## Checklist C2 — Estado coherente
- [x] Solo `tive-api-client` `in_progress` en el worktree (`./init.sh` supera gates de `in_progress`)
- [x] `progress/impl_tive-api-client.md` completo y consistente con `git log main..HEAD`

## Checklist C3 — Arquitectura
- [x] `apps/api/src/tive-api/` organizado sin `application/` (`domain/` + `infrastructure/`), conforme a `docs/architecture.md` y la spec
- [x] `domain/` puro (`tive-api-client.ts`, `tive-types.ts`, `tive-errors.ts`), sin imports HTTP externos ni de `infrastructure/`
- [x] `architecture.test.ts` y `tive-api-module.test.ts` en verde

## Checklist C4 — TDD
- [x] Cada requisito R1–R12 tiene al menos un test (`describe('R<n>: ...')`) que lo nombra
- [x] Historial de commits incremental por grupo de requisitos (`50569d0`, `964cf28`, `ae099e6`, `e16700d`, `90cd3a1`, `b5d9c54`, `b4a07a6`)

## Checklist C5 — Trazabilidad
- [x] `specs/tive-api-client/traceability.md` sin filas "pendiente" (12/12 completas)
- [x] Todos los hashes de `traceability.md` (`50569d0`, `964cf28`, `ae099e6`, `e16700d`, `90cd3a1`, `b5d9c54`) existen en `main..HEAD` y corresponden a los tests y código de cada requisito
- [x] Commits siguen la convención `feat(tive-api): ... (R-ids)`

## Checklist C6 — Spec aprobada
- [x] `specs/tive-api-client/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — módulo nuevo (`tive-api/`), no reemplaza código existente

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
Done in 23ms using pnpm v12.26.0
✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
⚠️  Feature en progreso: tive-api-client
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para done
✅ Feature 'webhook-receiver' supera los gates para done
✅ Feature 'tive-api-client' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/api unit: 122/122 pass, 0 fail, 0 skipped (duration_ms 2445.55)
raíz unit: 24/24 pass, 0 fail, 0 skipped
apps/api integration: 52/52 pass, 0 fail, 0 skipped (duration_ms 3247.12)
raíz integration: 4/4 pass, 0 fail, 0 skipped (duration_ms 860.31)
✅ Tests pasados (9 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
$ tsc --noEmit -p .
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.
  Features: 3/11 completadas | 7 pendientes
  Próxima feature:
  [#4] webhook-live-test (P1)
```
