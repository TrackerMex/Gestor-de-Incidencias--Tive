# review: web-dashboard
Fecha: 2026-12-07
Veredicto: APROBADO

Feature #11 · TIV-10 · rama `TIV-10-web-dashboard` (worktree `.worktrees/impl-web-dashboard/`, commits `0b9312e`..`f96d12f` sobre `main`).
Revisado contra: `specs/web-dashboard/requirements.md` (R1–R12, "Decisiones tomadas" y "Enmienda 2026-12-07"),
`design.md`, `traceability.md`, `specs/auth-roles/traceability.md` (deuda R1 y R11 de #9),
`docs/design/maqueta.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos (incl. Playwright) | **exit 0** (`Tests pasados (77 s)`): `apps/web` `vite build` + unit (3/3) + Playwright Chromium `24 passed (56.1s)`; `apps/api` unit verde; raíz unit 24/24; `apps/api` integration 97/97; raíz integration 4/4 (`fail 0`, `skipped 0`); typecheck (`tsc --noEmit` + `svelte-check` 0 errors/0 warnings). |
| Datos del webhook públicos sin sesión (R2, R4, R5) | `GET /api/dashboard/{incidents,incidents/:id,incidents/:id/telemetry,events}` responden sin cookie con la misma proyección pública (IDs, ubicación exacta, lecturas); sin llamadas a Tive ni datos privados sin sesión. |
| Fechas en `America/Mexico_City` (R7, R8) | `apps/web/src/lib/format-mx.ts` y `format-mx.test.ts` verifican `America/Mexico_City` («Hora de México») incluso en cruces de día UTC. |
| Mapa OSM sin red en tests (R8, H5) | `Detail.svelte` muestra atribución visible `© OpenStreetMap contributors`; `tests/helpers/tiles.ts` intercepta `**tile.openstreetmap.org**` localmente (y prueba fallo de teselas). |
| Etiqueta «Abierta · condición cerrada» (R7, H1) | Verificada en `dashboard-labels.ts` y `apps/web/src/lib/types.ts` para `status === 'open'` con `closedAt !== null`. |
| SSE sin datos privados y reconexión (R9, R10) | `0006_dashboard-notify.sql` (`FOR EACH STATEMENT` con tablas de transición) + `dashboard.routes.ts` (`ReadableStream` con `cleanup()` en `abort`/`cancel`, payload `{}`) + `r10-live.spec.ts` (reconexión y snapshot). |
| Paginación, estados vacío/error y accesibilidad (R3, R6, R11, R12) | Cursor opaco en `dashboard-cursor.ts`; `r11-states.spec.ts` cubre carga/vacío/404/sin datos/error/reintentar; `r12-keyboard.spec.ts` cubre navegación por teclado y 360 px sin scroll horizontal. |
| Sin XSS (`{@html}`) | `rg -n "\{@html" apps/web/src` devuelve 0 coincidencias. |
| Deuda de #9 (`auth-roles` R1 y R11) | `dashboard-boot.integration.test.ts::R1 de #9` cubre las 4 rutas públicas E2E; `auth-session.spec.ts::R11 de #9` cubre login/logout/401→login/403→aviso en Playwright; `specs/auth-roles/traceability.md` actualizado con ambos tests y commit `1acc998`. |
| Compatibilidad con #3, #5, #6 y #9 | Todas las suites previas siguen en verde en `./init.sh`. |

## Checklist C2 — Estado coherente
- [x] Solo `web-dashboard` `in_progress` en el worktree (`./init.sh` supera gates de `in_progress`)
- [x] `progress/impl_web-dashboard.md` completo y consistente con `git log main..HEAD`

## Checklist C3 — Arquitectura
- [x] `apps/api/src/dashboard/` organizado en `domain/`, `application/` e `infrastructure/`
- [x] `rg` confirma `dashboard/domain` y `dashboard/application` sin imports de `drizzle`, `pg`, `hono` ni `infrastructure/`

## Checklist C4 — TDD
- [x] Cada requisito R1–R12 de `web-dashboard` (y R1/R11 de `auth-roles`) tiene test que lo nombra
- [x] Historial de commits incremental por grupo de requisitos (`0b9312e`, `8566cd0`, `57ff23c`, `e875633`, `9d4b57c`, `1acc998`, `037c687`, `48265e9`, `f96d12f`)

## Checklist C5 — Trazabilidad
- [x] `specs/web-dashboard/traceability.md` sin filas "pendiente" (12/12 completas) y `specs/auth-roles/traceability.md` coherente
- [x] Todos los hashes existen en `main..HEAD` y corresponden a los tests y código de cada requisito

## Checklist C6 — Spec aprobada
- [x] `specs/web-dashboard/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — módulo nuevo (`dashboard/`) y paquete nuevo (`apps/web/`), no reemplaza código existente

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
⚠️  Feature en progreso: web-dashboard
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para done
✅ Feature 'webhook-receiver' supera los gates para done
✅ Feature 'tive-api-client' supera los gates para done
✅ Feature 'event-worker' supera los gates para done
✅ Feature 'auth-roles' supera los gates para done
✅ Feature 'web-dashboard' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/web: vite build + node --test (3/3) + Playwright Chromium 24 passed (56.1s)
apps/api unit: pass, 0 fail, 0 skipped
raíz unit: 24/24 pass, 0 fail, 0 skipped
apps/api integration: 97/97 pass, 0 fail, 0 skipped
raíz integration: 4/4 pass, 0 fail, 0 skipped
✅ Tests pasados (77 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
svelte-check found 0 errors and 0 warnings
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.
  Features: 6/15 completadas | 8 pendientes
  Próxima feature:
  [#4] webhook-live-test (P1)
```
