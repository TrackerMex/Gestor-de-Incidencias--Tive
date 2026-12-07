# impl: data-model
Fecha: 2026-12-07 · Rama: `TIV-2-data-model` (worktree `.worktrees/impl-data-model/`)
Spec aprobada: `specs/data-model/requirements.md` (`status: approved`, casilla humana 2026-12-07).

## Archivos creados
- `apps/api/drizzle.config.ts` — configuración de `drizzle-kit` (esquema en `src/db/schema.ts`, salida en `drizzle/`).
- `apps/api/drizzle/0000_init.sql` … `0004_indexes.sql` + `meta/` — 5 migraciones versionadas generadas con `drizzle-kit generate` (journal íntegro).
- `apps/api/src/db/schema.ts` — las 7 tablas Drizzle con columnas, checks, unicidades, FK e índices.
- `apps/api/src/db/client.ts` — `createDbClient(pool)` sobre un `Pool` ya creado (lo crea y cierra `main.ts`).
- `apps/api/src/db/migrate.ts` — `runMigrations(connectionString)` + CLI para `db:migrate` (cierra su pool; `DATABASE_URL` obligatoria con mensaje que la nombra).
- `apps/api/src/db/test-helpers.ts` — base scratch por archivo (`<base>_test_<tag>`), crear/borrar, `runDbMigrate` en hijo, foto de esquema.
- `apps/api/src/db/db-tooling.test.ts` — R13 (versiones exactas, script `db:migrate`) y R14 (presencia de `schema.ts`/`client.ts`, sin imports desde `domain/`/`application/`).
- `apps/api/src/db/drizzle-journal.test.ts` — R2 (diario ↔ SQL).
- `apps/api/src/db/db-migrate.integration.test.ts` — R1 (7 tablas desde base vacía, exit 0) y R3 (re-ejecución idéntica, exit 0).
- `apps/api/src/db/db-raw-queue.integration.test.ts` — R4 (defectos, doble `receipt_id`, ciclo, rechazos, `received_at` explícito) y R5 (payload íntegro).
- `apps/api/src/db/db-telemetry.integration.test.ts` — R6 (unicidad, 0 afectadas, instantes) y R7 (fase repetida, apertura+cierre).
- `apps/api/src/db/db-ops.integration.test.ts` — R8 (parcial `alert_id`, cascada, RESTRICT, nulabilidades), R9 (uuid, roles, `lower(email)`, obligatorios) y R10 (cursor, PK, `cursor_at` obligatorio).
- `apps/api/src/db/db-audit.integration.test.ts` — R11 (12 índices, predicado parcial, sin GIN en `payload`) y R12 (todas las fechas `timestamptz`, ninguna `without time zone`).

## Archivos modificados
- `apps/api/package.json` — `drizzle-orm@0.45.4` exacto, `drizzle-kit@0.31.11` exacto (dev), script `db:migrate` con `--env-file-if-exists=../../.env` (sin variables nuevas: R13).
- `pnpm-lock.yaml` — dependencias nuevas.
- `pnpm-workspace.yaml` — `allowBuilds: esbuild: true` (postinstall de `drizzle-kit`; sin esto `./init.sh` falla con `ERR_PNPM_IGNORED_BUILDS`).
- `specs/data-model/traceability.md` — 14/14 filas completas, sin "pendiente".

## Requisitos cubiertos
- R1: test `apps/api/src/db/db-migrate.integration.test.ts::R1: db:migrate crea las 7 tablas desde una base vacía`, commit `998ae8b`
- R2: test `apps/api/src/db/drizzle-journal.test.ts::R2: diario de migraciones íntegro con su SQL`, commit `998ae8b`
- R3: test `apps/api/src/db/db-migrate.integration.test.ts::R3: reejecutar db:migrate no cambia el esquema y sale 0`, commit `998ae8b`
- R4: test `apps/api/src/db/db-raw-queue.integration.test.ts::R4: tive_events_raw con receipt_id único y ciclo de cola`, commit `4ce7c19`
- R5: test `apps/api/src/db/db-raw-queue.integration.test.ts::R5: payload con campos desconocidos se guarda íntegro`, commit `4ce7c19`
- R6: test `apps/api/src/db/db-telemetry.integration.test.ts::R6: readings únicas por (device_id, entry_time)`, commit `39544ce`
- R7: test `apps/api/src/db/db-telemetry.integration.test.ts::R7: alerts únicas por (alert_id, is_closed)`, commit `39544ce`
- R8: test `apps/api/src/db/db-ops.integration.test.ts::R8: incidents, eventos en cascada y nulabilidades fijadas`, commit `d7172a9`
- R9: test `apps/api/src/db/db-ops.integration.test.ts::R9: users con id uuid, roles y email único por lower()`, commit `d7172a9`
- R10: test `apps/api/src/db/db-ops.integration.test.ts::R10: sync_checkpoints clave-valor con cursor`, commit `d7172a9`
- R11: test `apps/api/src/db/db-audit.integration.test.ts::R11: índices por device_id, shipment_id y fecha`, commit `55fda70`
- R12: test `apps/api/src/db/db-audit.integration.test.ts::R12: todas las fechas en timestamptz`, commit `55fda70`
- R13: test `apps/api/src/db/db-tooling.test.ts::R13: drizzle fijado con versiones exactas y script db:migrate`, commits `998ae8b` + `fb9f03e`
- R14: test `apps/api/src/db/db-tooling.test.ts::R14: esquema y cliente fijos en apps/api/src/db/`, commit `998ae8b`

## Decisiones de diseño
- Migraciones incrementales reales (0000…0004, una por commit): cada commit deja un estado migrable y el journal íntegro; R2/R3 lo verifican.
- Unicidades compuestas como constraints (`unique().on()`), parcial con `.where()`, `lower(email)` con `sql` en el índice: todo el DDL sale del esquema, nada a mano.
- `numeric` para telemetría (llega como string por pg; los tests lo asumen) y `bigserial` leído como string int8 en SQL crudo (test R4 lo documenta).
- Tests de integración con SQL crudo sobre `pg` (no el query builder): verifican exactamente lo que la spec exige (`rowCount`, defaults, checks) sin acoplar al ORM.
- Cada archivo de integración usa su propia base scratch y cierra todos los pools (`before`/`after`); verificado: 0 bases `tive_test_*` restantes y sin handles colgados.
- Sin cambios en `health/`, `config/`, `main.ts`, `feature_list.json`, `STATUS.md` ni `progress/current.md`. Sin variables de entorno nuevas (el test de R9 de #1 sigue verde).
- `docs/conventions.md` no se tocó: la tabla de nombres no exige fila de Drizzle ("si la convención lo pide") y ningún requisito lo pide.

## Verificación de la entrega
`./init.sh` en el worktree: exit 0 (10 s; `Tests pasados (9 s)`).
```
✅ Dependencias instaladas
✅ Feature 'data-model' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
✅ Tests pasados (9 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```
Suites: apps/api unit 28/28, raíz unit 24/24, apps/api integración 42/42, raíz integración 4/4; `skipped 0`, `fail 0` en todas. Typecheck estricto verde.
`graphify update .` ejecutado (grafo al día en `graphify-out/`, ignorado por git). No existía `graphify-out/graph.json` al empezar, así que no hubo consultas previas.

## Notas para el reviewer
- La spec no se contradice en nada que afecte a #2; los puntos que tocan `feature_list.json` (C5) y `docs/architecture.md` (C8) quedan para el leader, como indican las reglas.
- R12 pasó en verde a la primera en C5 (las columnas ya eran `timestamptz` desde C2–C4); su fase roja se observó al redactar la auditoría (columnas ausentes) antes de existir las tablas.
- Revisar especialmente: predicado `WHERE alert_id IS NOT NULL` en `0003`, `ON CONFLICT (alert_id) WHERE ...` en el test R8, y que `db:migrate` falla con mensaje (sin volcar valores) si falta `DATABASE_URL`.
