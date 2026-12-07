# review: alert-catalog
Fecha: 2026-12-07
Veredicto: APROBADO

Feature #12 · TIV-12 · rama `TIV-12-alert-catalog` (worktree `.worktrees/impl-alert-catalog/`, commits `c6c464c`..`0ba2186` sobre `main`).
Revisado contra: `specs/alert-catalog/requirements.md` (R1–R10 + "Decisiones tomadas"),
`design.md`, `traceability.md`, `docs/design/maqueta.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos (incl. Playwright) | **exit 0** (`Tests pasados (91 s)`): `apps/web` `vite build` + unit + Playwright Chromium `31 passed (1.2m)`; `apps/api` unit verde; `apps/api` integration 105/105; raíz integration 4/4 (`fail 0`, `skipped 0`); typecheck (`tsc --noEmit` + `svelte-check` 0 errors/0 warnings). |
| Valores iniciales exactos (R2) | `alert-catalog-initial.ts`: Crítica 5 min = `temperature`, `shock`, `light`; Relevante 10 min = `geofence`, `humidity`, `pressure`, `delay`; Ordinaria 30 min = `battery`, `connectivity`, `stop`. |
| Seed idempotente y tipos desconocidos (R2, R3) | `seed-catalog.ts` usa `ON CONFLICT DO NOTHING` y no sobrescribe ediciones de `admin` (`seed-catalog.integration.test.ts::R2`); un tipo desconocido se materializa con `ON CONFLICT DO NOTHING` como pendiente (`is_default_pending = true`, `Relevante`, `10` min) sin carreras (`drizzle-alert-catalog-repository.integration.test.ts::R3`). |
| Lectura pública y escritura solo `admin` (R5, R6) | `GET /api/alert-catalog` y el enriquecimiento del tablero son públicos; `POST`/`PUT` exigen `requireAuth` (`401` sin sesión) + `requirePermission('catalog:manage')` (`403` para `monitorista`), con validación `400` de severidad, pasos no vacíos y meta `> 0`. |
| Auditoría en `audit_log` (R7) | `alert-catalog-audit.integration.test.ts::R7` verifica registro en `audit_log` con actor, acción, objetivo y resumen sin secretos. |
| Migración nueva (R1) | `apps/api/drizzle/0007_alert-catalog.sql` crea `alert_catalog` con UNIQUE, CHECKs y FK `ON DELETE RESTRICT` sin romper migraciones previas. |
| UI y ausencia de XSS (R8, R9) | Cola y detalle muestran severidad, marca pendiente y checklist local de protocolo sin romper las pruebas de #11; `Admin.svelte` expone «Administración → Catálogo» solo para `admin` (`catalog-severity.spec.ts`, `admin-catalog.spec.ts`); `rg -n "\{@html" apps/web/src` devuelve 0 coincidencias. |
| Capas y aislamiento (R10, C3) | `rg` y `alert-catalog-module.test.ts` confirman `alert-catalog/domain` y `application` sin imports de `drizzle`, `pg`, `hono` ni `infrastructure/`. |

## Checklist C2 — Estado coherente
- [x] Solo `alert-catalog` `in_progress` en el worktree (`./init.sh` supera gates de `in_progress`)
- [x] `progress/impl_alert-catalog.md` completo y consistente con `git log main..HEAD`

## Checklist C3 — Arquitectura
- [x] `alert-catalog/` organizado en `domain/`, `application/` e `infrastructure/`
- [x] Puertos en `domain/` son interfaces puras; `application/` depende solo de interfaces

## Checklist C4 — TDD
- [x] Cada requisito R1–R10 tiene al menos un test (`describe`/`test` nombrando `R1`..`R10`)
- [x] Historial de commits incremental por grupo de requisitos (`c6c464c`, `c86d42a`, `7272c42`, `dcef7d6`, `4a73b00`, `0ba2186`)

## Checklist C5 — Trazabilidad
- [x] `specs/alert-catalog/traceability.md` sin filas "pendiente" (10/10 completas)
- [x] Todos los hashes de `traceability.md` (`c6c464c`, `c86d42a`, `7272c42`, `dcef7d6`, `4a73b00`) existen en `main..HEAD` (nota menor: la fila R10 cita `C1` en lugar del hash `c6c464c`, junto a `7272c42` + `dcef7d6`).

## Checklist C6 — Spec aprobada
- [x] `specs/alert-catalog/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — módulo nuevo (`alert-catalog/`), no reemplaza código existente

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
⚠️  Feature en progreso: alert-catalog
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para done
✅ Feature 'webhook-receiver' supera los gates para done
✅ Feature 'tive-api-client' supera los gates para done
✅ Feature 'event-worker' supera los gates para done
✅ Feature 'auth-roles' supera los gates para done
✅ Feature 'alert-status-sync' supera los gates para spec_ready
✅ Feature 'web-dashboard' supera los gates para done
✅ Feature 'alert-catalog' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/web: vite build + node --test + Playwright Chromium 31 passed (1.2m)
apps/api unit: pass, 0 fail, 0 skipped
apps/api integration: 105/105 pass, 0 fail, 0 skipped
raíz integration: 4/4 pass, 0 fail, 0 skipped
✅ Tests pasados (91 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
svelte-check found 0 errors and 0 warnings
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.
  Features: 7/15 completadas | 6 pendientes
  Próxima feature:
  [#4] webhook-live-test (P1)
```
