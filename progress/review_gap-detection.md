# review: gap-detection
Fecha: 2026-12-08
Veredicto: APROBADO

Feature #8 · TIV-7 · rama `TIV-7-gap-detection` (worktree `.worktrees/impl-gap-detection/`, commits `624b73c`..`6a37ba2` sobre `main`).
Revisado contra: `specs/gap-detection/requirements.md` (R1–R12, "Decisiones tomadas" y "Respuestas del humano"),
`design.md`, `traceability.md`, `docs/design/maqueta.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos (incl. Playwright) | **exit 0** (`Tests pasados (161 s)`): `apps/web` `vite build` + unit + Playwright Chromium `56 passed (2.0m)`; `apps/api` unit verde; `apps/api` integration 146/146; raíz integration 4/4 (`fail 0`, `skipped 0`); typecheck (`tsc --noEmit` + `svelte-check` 0 errors/0 warnings). |
| Umbrales configurables (R1, Resp. 1) | `loadGapConfig` en `apps/api/src/config/config.ts`: `GAP_WEBHOOK_SILENCE_MS=900_000` (15 min), `GAP_DEVICE_GRACE_MS=300_000` (5 min), `GAP_EVALUATION_INTERVAL_MS=30_000` (30 s), `GAP_CONTEXT_MAX_AGE_MS=900_000` (15 min), `GAP_TRIGGER_COOLDOWN_MS=120_000` (2 min), documentados en `.env.example` y `docs/conventions.md`. |
| Arranque, silencio global y dispositivo callado (R3–R8) | `gap-detector.ts`: ronda temprana `full/startup` en cada arranque; silencio global con envíos activos dispara `full`; dispositivo callado (intervalo + margen) dispara `{ kind: 'shipment', shipmentId }`; usa solo `ReconciliationTrigger` (#7) sin llamar a Tive; `busy`/`unavailable` no consumen episodio y respetan antirrebote de 2 min; sin instantánea o con instantánea caducada suprime disparos de silencio. |
| Run Test y regla única de simulación (R2, Resp. 3) | `DrizzleWebhookReceptionStore` toma `max(received_at)` con `source = 'webhook'` (Run Test cuenta como actividad); `rg` confirma que no se creó otra regla de simulación fuera de `apps/api/src/simulation/`. |
| Indicador público y observabilidad (R9–R11, Resp. 4) | `GET /api/dashboard/webhook-status` público (200/503); `WebhookIndicator.svelte` y `webhook-status-view.ts` muestran las variantes, tono ámbar/rojo, «Sin eventos del webhook hace N min» y `role="status"` sin sonido, sin sesión, sin datos privados ni `{@html}`; `InMemoryGapMetrics` registra disparos del sistema sin IDs ni secretos. |
| Reloj falso y compatibilidad (R12) | Pruebas con reloj inyectado sin esperas reales; #3, #6, #7, #11 y #13 pasan sin regresiones en `./init.sh`. |
| Capas y aislamiento (C3) | `rg` y `gap-detector.test.ts` confirman `gap-detection/domain` y `application` sin imports de `drizzle`, `pg`, `hono` ni `tive-api`. |

## Checklist C2 — Estado coherente
- [x] Solo `gap-detection` `in_progress` en el worktree (`./init.sh` supera gates de `in_progress`)
- [x] `progress/impl_gap-detection.md` completo y consistente con `git log main..HEAD`

## Checklist C3 — Arquitectura
- [x] `gap-detection/` organizado en `domain/`, `application/` e `infrastructure/`
- [x] Puertos en `domain/` son interfaces puras; `application/` depende solo de interfaces

## Checklist C4 — TDD
- [x] Cada requisito R1–R12 tiene al menos un test que lo nombra
- [x] Historial de commits incremental por grupo de requisitos (`624b73c`, `ff4fbb3`, `5c215c8`, `aa7348d`, `ded265b`, `6a37ba2`)

## Checklist C5 — Trazabilidad
- [x] `specs/gap-detection/traceability.md` sin filas "pendiente" (12/12 completas)
- [x] Todos los hashes del trabajo (`624b73c`, `ff4fbb3`, `5c215c8`, `aa7348d`, `ded265b`) existen en `main..HEAD` (la tabla usa etiquetas `C1`..`C5`).

## Checklist C6 — Spec aprobada
- [x] `specs/gap-detection/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — módulo nuevo (`gap-detection/`), no reemplaza código existente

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
⚠️  Feature en progreso: gap-detection
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para done
✅ Feature 'webhook-receiver' supera los gates para done
✅ Feature 'tive-api-client' supera los gates para done
✅ Feature 'event-worker' supera los gates para done
✅ Feature 'reconciliation' supera los gates para done
✅ Feature 'gap-detection' supera los gates para in_progress
✅ Feature 'auth-roles' supera los gates para done
✅ Feature 'alert-status-sync' supera los gates para done
✅ Feature 'web-dashboard' supera los gates para done
✅ Feature 'alert-catalog' supera los gates para done
✅ Feature 'audible-alerts' supera los gates para done
✅ Feature 'dashboard-filters' supera los gates para spec_ready
✅ Feature 'analytics' supera los gates para spec_ready
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/web: vite build + node --test + Playwright Chromium 56 passed (2.0m)
apps/api unit: pass, 0 fail, 0 skipped
apps/api integration: 146/146 pass, 0 fail, 0 skipped
raíz integration: 4/4 pass, 0 fail, 0 skipped
✅ Tests pasados (161 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
svelte-check found 0 errors and 0 warnings
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.

  Features: 11/15 completadas | 1 pendientes

  Próxima feature:
  [#4] webhook-live-test (P1)
```
