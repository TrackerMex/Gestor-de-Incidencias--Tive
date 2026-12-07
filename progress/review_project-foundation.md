# review: project-foundation
Fecha: 2026-12-07
Veredicto: APROBADO

Feature #1 · TIV-11 · rama `TIV-11-project-foundation` (commits `26b2090`..`4cc4b1d` sobre `main`).
Revisado contra: `specs/project-foundation/requirements.md` (R1–R13 + "Decisiones tomadas"),
`design.md`, `traceability.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer, no tomada del reporte)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos | exit 0; sin avisos "vacío — se salta" para install, test ni typecheck (solo build y lint, fuera de alcance) |
| `pnpm test` | apps/api 20/20 y raíz 24/24, skipped 0 |
| `pnpm test:integration` con la base arriba | apps/api 4/4 y raíz 4/4, skipped 0 |
| API real (`pnpm --filter @tive/api start`) + base arriba | `200`, `Content-Type: application/json`, `{"status":"ok","database":"up"}` (R4) |
| `docker compose stop` → `GET /health` | `503`, JSON, `{"status":"error","database":"down"}` en 3 ms, sin detalles (R5) |
| `docker compose pause` (consulta colgada) → `GET /health` | `503` en 2,003 s (< 3000 ms) (R6); tras `unpause` vuelve a `200` |
| `pnpm test:integration` con la base parada | **exit 1**: falla `R7 … reporta "up"`, `skipped 0` (R13: falla, no se salta) |
| `docker compose up -d --wait` tras la parada | healthy; `/health` vuelve a `200` |
| Base al terminar | `postgres healthy` (levantada). API parada, puerto 3000 libre |

## Checklist C2 — Estado coherente
- [x] Solo 1 feature in_progress (`project-foundation`; el resto `pending`)
- [x] progress/current.md actualizado (describe la sesión activa; cambio sin commitear, del leader)

## Checklist C3 — Arquitectura
- [x] domain sin imports de infrastructure (`health/domain/*` solo se importan entre sí)
- [x] repositories/contratos en domain son interfaces puras (`DatabaseHealthProbe` es `interface`)
- [x] application depende de interfaces, no implementaciones (`CheckHealth` recibe el puerto por constructor; solo `import type` de domain)
- [x] infrastructure sin lógica de negocio (adaptador `SELECT 1` y rutas que traducen up/down → 200/503)
- R8 lo hace cumplir `architecture.test.ts` (detecta hono, @hono/*, pg e infrastructure, incluidos imports dinámicos y re-exports).

## Checklist C4 — TDD
- [x] Cada R<n> tiene al menos un test que lo nombra (R1–R13, comprobado en los `describe` de la salida de `./init.sh`)
- [x] Historial de commits por grupo de requisitos, no todo junto (6 commits `feat`, cada uno con sus tests y su implementación)

## Checklist C5 — Trazabilidad
- [x] traceability.md sin filas "pendiente" (13 de 13 filas completas)
- [x] Los 6 hashes existen en `main..HEAD`, sus mensajes coinciden con la tabla y cada commit contiene los tests y el código del R-id que se le atribuye (R1/R2/R10/R11 → `26b2090`; R4/R5/R6/R8 → `7714d76`; R3 → `e4f70d7`; R7/R13 → `af5cea1`; R9 → `2c8b942`; R12 → `3007edf`)
- [x] Los nombres archivo::test de la tabla coinciden con los `describe` reales
- [x] Commits siguen el formato `feat(<scope>): <desc> (R-ids)`

## Checklist C6 — Spec aprobada
- [x] requirements.md con `status: approved` y casilla humana marcada (2026-12-07)
- [x] `requirements.md` y `design.md` sin cambios desde el commit de aprobación `76001f6`
- [x] Las 8 "Decisiones tomadas" se cumplen: `pg`; cuerpos de R4/R5 sin versión ni uptime; integración fuera de `pnpm test` y dentro de `./init.sh`; 2000/3000 ms configurables; puertos 5432/3000; credenciales desde `.env`; módulo `apps/api/src/health/{domain,application,infrastructure}` + `main.ts`; harness sin cambios

## Checklist C7 — Sin código huérfano
- [x] N/A — esta feature no reemplaza nada existente (primera feature de código)

## Observaciones (no bloqueantes)
1. **R13, test lento (~60 s)**: `tests/integration-scripts.test.ts` › "sin DATABASE_URL el test de integración falla en lugar de saltarse" tarda 60,2 s y hace que `pnpm test` dure unos 61 s. Causa reproducida: `PostgresDatabaseHealthProbe` con `connectionString: ''` (pg usa los valores por defecto, localhost:5432) devuelve `down` y `close()` termina en 25 ms, pero el proceso no sale hasta 60 s después, porque queda un handle vivo. Con una URL con contraseña incorrecta o un host inalcanzable sale enseguida. En producción no ocurre, porque `loadConfig` rechaza la URL vacía. Aun así, la suite unitaria se alarga 60 s.
2. **`docs/conventions.md` líneas 27–28**: quedan restos de la plantilla debajo de la tabla de nombres (`---|---|---|` y `| — | — | — |`), que se muestran como texto suelto.
3. **`apps/api/src/app.ts`** importa `health/infrastructure/health.routes.ts`. `design.md` dice que `main.ts` es "el único sitio que conoce todas las capas". `app.ts` actúa como segunda pieza de composición, está fuera de cualquier módulo y está documentado en `docs/architecture.md`, así que no viola la regla de dependencia. Se anota por coherencia con el diseño.
4. **`traceability.md`** mantiene `status: draft` en el frontmatter, aunque todas las filas están completas.
5. Cada commit agrupa test e implementación (no hay commits "rojo" separados). Se acepta porque C4 pide "no todo en un commit" y el trabajo está dividido en 6 commits por requisitos.

## Output de ./init.sh
(Salida del reviewer, sin colores ANSI y sin las líneas `✔` de cada subtest.)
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
Done in 28ms using pnpm v12.26.0
✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
⚠️  Feature en progreso: project-foundation
✅ Feature 'project-foundation' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Running 
 Container gestor-de-incidencias--tive-postgres-1 Waiting 
 Container gestor-de-incidencias--tive-postgres-1 Healthy 
$ pnpm -r test && node --test 'tests/**/!(*.integration).test.ts'
$ node --test 'src/**/!(*.integration).test.ts'
▶ R4: GET /health con la base arriba responde 200
✔ R4: GET /health con la base arriba responde 200 (44.421921ms)
▶ R5: GET /health con la base caída responde 503 sin filtrar detalles
✔ R5: GET /health con la base caída responde 503 sin filtrar detalles (2.482992ms)
▶ R6: GET /health responde 503 antes de HEALTH_DB_TIMEOUT_MS + 1000 ms
✔ R6: GET /health responde 503 antes de HEALTH_DB_TIMEOUT_MS + 1000 ms (2205.166782ms)
▶ R8: domain y application no importan hono, pg ni infrastructure
✔ R8: domain y application no importan hono, pg ni infrastructure (17.912575ms)
▶ R9: configuración solo desde variables de entorno
✔ R9: configuración solo desde variables de entorno (385.836635ms)
▶ R4: la base responde → la salud reporta la base arriba
✔ R4: la base responde → la salud reporta la base arriba (3.267638ms)
▶ R5: la base no es alcanzable o la consulta falla → base caída
✔ R5: la base no es alcanzable o la consulta falla → base caída (0.902838ms)
▶ R6: la consulta no termina en el timeout → base caída
✔ R6: la consulta no termina en el timeout → base caída (51.933091ms)
ℹ tests 20
ℹ suites 8
ℹ pass 20
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2415.952895
▶ R3: docker-compose.yml declara un único Postgres 18 con healthcheck
✔ R3: docker-compose.yml declara un único Postgres 18 con healthcheck (6.004414ms)
▶ R12: init.config.sh define install, test y typecheck reales
✔ R12: init.config.sh define install, test y typecheck reales (22.184822ms)
▶ R13: pnpm test:integration ejecuta los *.integration.test.ts contra Postgres
✔ R13: pnpm test:integration ejecuta los *.integration.test.ts contra Postgres (60750.540884ms)
▶ R10: pnpm test ejecuta node:test sobre los tests unitarios del workspace
✔ R10: pnpm test ejecuta node:test sobre los tests unitarios del workspace (24.466547ms)
▶ R11: pnpm typecheck ejecuta tsc --noEmit estricto en todo el workspace
✔ R11: pnpm typecheck ejecuta tsc --noEmit estricto en todo el workspace (297.420683ms)
▶ R2: toolchain fijada en el package.json raíz
✔ R2: toolchain fijada en el package.json raíz (3.820762ms)
ℹ tests 24
ℹ suites 6
ℹ pass 24
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 60911.520441
$ pnpm -r test:integration && node --test --test-concurrency=1 'tests/**/*.integration.test.ts'
$ node --env-file-if-exists=../../.env --test --test-concurrency=1 'src/**/*.integration.test.ts'
▶ R7: el adaptador Postgres reporta el estado real de la base
✔ R7: el adaptador Postgres reporta el estado real de la base (350.239522ms)
ℹ tests 4
ℹ suites 1
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 532.180827
▶ R3: docker compose up deja Postgres healthy en 60 s o menos
✔ R3: docker compose up deja Postgres healthy en 60 s o menos (762.065521ms)
▶ R1: pnpm install --frozen-lockfile instala el workspace
✔ R1: pnpm install --frozen-lockfile instala el workspace (80.827646ms)
ℹ tests 4
ℹ suites 2
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1121.957768
✅ Tests pasados (67 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
$ tsc --noEmit -p .
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.
  Features: 0/11 completadas | 10 pendientes
  Próxima feature:
  [#2] data-model (P1)
EXIT 0
```
