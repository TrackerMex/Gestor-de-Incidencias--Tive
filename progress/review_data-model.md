# review: data-model
Fecha: 2026-12-07
Veredicto: APROBADO

Feature #2 · TIV-2 · rama `TIV-2-data-model` (worktree `.worktrees/impl-data-model/`, commits `998ae8b`..`d48d2d6` sobre `main`).
Revisado contra: `specs/data-model/requirements.md` (R1–R14 + "Decisiones tomadas"),
`design.md`, `traceability.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos en el worktree | **exit 0** (10 s; `Tests pasados (9 s)`): apps/api unit 28/28, raíz unit 24/24, apps/api integration 42/42, raíz integration 4/4 (`skipped 0`, `fail 0`); typecheck estricto sin errores. |
| Migraciones desde base vacía (R1–R3) | 5 migraciones versionadas (`0000_init.sql`..`0004_indexes.sql`) + journal íntegro; `db-migrate.integration.test.ts` crea las 7 tablas desde base scratch vacía y re-ejecuta `db:migrate` con exit 0 sin cambiar el esquema. |
| `tive_events_raw` (R4, R5) | `receipt_id uuid NOT NULL UNIQUE` sin default, `source text NOT NULL DEFAULT 'webhook' CHECK (source IN ('webhook', 'api'))`, `status` CHECK, `received_at timestamptz DEFAULT now()`, `payload jsonb NOT NULL`; doble inserción con `ON CONFLICT (receipt_id) DO NOTHING` verificada (1 fila, 0 afectadas). |
| Unicidades de `readings` y `alerts` (R6, R7) | `readings`: `unique('readings_device_entry_unique').on(t.deviceId, t.entryTime)`; `alerts`: `unique('alerts_id_closed_unique').on(t.alertId, t.isClosed)`; inserciones repetidas con `ON CONFLICT DO NOTHING` dejan 1 fila y devuelven `rowCount === 0`. |
| Índice único parcial de `incidents` (R8) | `CREATE UNIQUE INDEX "incidents_alert_id_unique" ON "incidents" USING btree ("alert_id") WHERE "incidents"."alert_id" IS NOT NULL` en `0003_ops.sql` y `schema.ts`; doble apertura con `ON CONFLICT (alert_id) WHERE alert_id IS NOT NULL DO NOTHING` verificada. |
| Índices y `timestamptz` (R11, R12) | 12 índices btree esperados presentes en `0004_indexes.sql` / `0003_ops.sql` y verificados en `pg_indexes`, sin GIN sobre `tive_events_raw(payload)`. Todas las columnas temporales en `timestamp with time zone`, 0 `without time zone`. |
| Capas y aislamiento (R14, C3) | `apps/api/src/db/{schema,client}.ts` presentes; `rg` y `db-tooling.test.ts` confirman que ningún archivo bajo `domain/` o `application/` importa `drizzle`, `pg` ni `src/db/`. |
| Commit `fb9f03e` (`allowBuilds`) | Mínimo: añade únicamente `allowBuilds: { esbuild: true }` en `pnpm-workspace.yaml` para `drizzle-kit`, sin abrir builds de otros paquetes. |

## Checklist C2 — Estado coherente
- [x] Solo esta feature en revisión en el worktree (`./init.sh` reporta sesión limpia en `feature_list.json` del worktree; la gestión de estado la lleva el leader).
- [x] `progress/impl_data-model.md` completo y consistente con `git log main..HEAD`.

## Checklist C3 — Arquitectura
- [x] `domain/` y `application/` sin imports de `infrastructure/`, `drizzle` ni `pg`
- [x] `apps/api/src/db/` ubicado en infraestructura compartida según `design.md`

## Checklist C4 — TDD
- [x] Cada requisito R1–R14 tiene al menos un test (`describe('R<n>: ...')`) que lo nombra
- [x] Historial de commits incremental por grupo de requisitos (`998ae8b`, `4ce7c19`, `39544ce`, `d7172a9`, `55fda70`, `3632065`, `fb9f03e`, `d48d2d6`)

## Checklist C5 — Trazabilidad
- [x] `specs/data-model/traceability.md` sin filas "pendiente" (14/14 completas)
- [x] Todos los hashes de `traceability.md` (`998ae8b`, `4ce7c19`, `39544ce`, `d7172a9`, `55fda70`, `fb9f03e`) existen en `main..HEAD` y corresponden a los tests y código de cada requisito
- [x] Commits siguen la convención `feat(db): ... (R-ids)`

## Checklist C6 — Spec aprobada
- [x] `specs/data-model/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — primera feature de esquema y persistencia; no reemplaza módulos existentes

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
Done in 36ms using pnpm v12.26.0
✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
✅ Sin features en progreso (sesión limpia)
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para spec_ready
✅ Feature 'webhook-receiver' supera los gates para spec_ready
✅ Feature 'tive-api-client' supera los gates para spec_ready
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/api unit: 28/28 pass, 0 fail, 0 skipped (duration_ms 2457.19)
raíz unit: 24/24 pass, 0 fail, 0 skipped (duration_ms 1326.32)
apps/api integration: 42/42 pass, 0 fail, 0 skipped (duration_ms 3181.59)
raíz integration: 4/4 pass, 0 fail, 0 skipped (duration_ms 1008.43)
✅ Tests pasados (9 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
$ tsc --noEmit -p .
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.
```
