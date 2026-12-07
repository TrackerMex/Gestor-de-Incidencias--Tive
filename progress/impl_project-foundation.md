# impl: project-foundation
Fecha: 2026-12-07

Rama: `TIV-11-project-foundation` (sin push ni merge). Spec `approved` con la casilla marcada (2026-12-07).

## Archivos creados
- `package.json`: raíz privada; `packageManager: pnpm@12.26.0`, `devEngines` (node ^26, pnpm ^12, `onFail: error`); scripts `test`, `test:integration` y `typecheck`, que recorren el workspace con `pnpm -r` y después ejecutan los tests de `tests/`.
- `pnpm-workspace.yaml`: paquetes `apps/*`.
- `pnpm-lock.yaml`: lockfile versionado.
- `tsconfig.base.json`: opciones compartidas (`strict`, `noEmit`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `allowImportingTsExtensions`, `module nodenext`, `noUncheckedIndexedAccess`).
- `tsconfig.json`: typecheck de `tests/` en la raíz.
- `docker-compose.yml`: servicio único `postgres:18`, healthcheck `pg_isready`, puerto 5432, volumen nombrado `pgdata` en `/var/lib/postgresql` y credenciales `${POSTGRES_*:?}` tomadas de `.env`.
- `.env.example`: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `PORT=3000` y `HEALTH_DB_TIMEOUT_MS=2000`, todos con valores de ejemplo.
- `apps/api/package.json`, `apps/api/tsconfig.json`: paquete `@tive/api` con los scripts `start`, `test`, `test:integration` y `typecheck`. Dependencias: hono 4.13.23, @hono/node-server 2.1.11 y pg 8.23.1. Dependencias de desarrollo: typescript 7.0.2, @types/node y @types/pg.
- `apps/api/src/health/domain/database-status.ts`: tipos `DatabaseStatus` (`'up' | 'down'`) y `HealthReport`.
- `apps/api/src/health/domain/database-health-probe.ts`: puerto `DatabaseHealthProbe`.
- `apps/api/src/health/application/check-health.use-case.ts`: caso de uso `CheckHealth`. Aplica el timeout (R6), traduce cualquier excepción a `down` y limpia su timer.
- `apps/api/src/health/infrastructure/health.routes.ts`: rutas Hono; `up` → 200 y `down` → 503, con los cuerpos fijos de R4 y R5.
- `apps/api/src/health/infrastructure/postgres-database-health-probe.ts`: adaptador `pg` (`Pool` + `SELECT 1`, con `connectionTimeoutMillis` y `query_timeout`). Tiene un listener de `error` en el pool y un método `close()`.
- `apps/api/src/app.ts`: `createApp({ checkHealth })`, que monta `/health`.
- `apps/api/src/config/config.ts`: `loadConfig(env)`, `ConfigError` y `CONFIG_ENV_VARS`. Valida `DATABASE_URL` (obligatoria), `PORT` (1–65535, por defecto 3000) y `HEALTH_DB_TIMEOUT_MS` (por defecto 2000). Los mensajes de error nunca incluyen valores.
- `apps/api/src/main.ts`: raíz de composición. Si la configuración es inválida, escribe en stderr y sale con exit 1. Cierra limpio con SIGINT/SIGTERM.
- Tests: `tests/workspace.ts` (helpers), `tests/toolchain.test.ts`, `tests/test-scripts.test.ts`, `tests/integration-scripts.test.ts`, `tests/docker-compose.test.ts`, `tests/init-config.test.ts`, `tests/workspace-install.integration.test.ts`, `tests/docker-compose.integration.test.ts`, `apps/api/src/architecture.test.ts`, `apps/api/src/app.test.ts`, `apps/api/src/health/application/check-health.use-case.test.ts`, `apps/api/src/health/infrastructure/postgres-database-health-probe.integration.test.ts` y `apps/api/src/config/config.test.ts`.

## Archivos modificados
- `init.config.sh`: `REQUIRED_ENV_VARS=("DATABASE_URL")`, `INSTALL_CMD="pnpm install --frozen-lockfile"`, `TEST_CMD="docker compose up -d --wait && pnpm test && pnpm test:integration"` y `TYPECHECK_CMD="pnpm typecheck"`. `BUILD_CMD` y `LINT_CMD` siguen vacíos (fuera de alcance).
- `docs/architecture.md`: sección "Estructura de módulo" con la estructura real de `apps/api`.
- `docs/conventions.md`: tabla de nombres de archivo, nota sobre unit e integración y tabla de variables de entorno.
- `specs/project-foundation/traceability.md`: las 13 filas completas.

## Requisitos cubiertos
- R1: `tests/workspace-install.integration.test.ts::R1: pnpm install --frozen-lockfile instala el workspace`, commit `26b2090`
- R2: `tests/toolchain.test.ts::R2: toolchain fijada en el package.json raíz`, commit `26b2090`
- R3: `tests/docker-compose.test.ts::R3: docker-compose.yml declara un único Postgres 18 con healthcheck` + `tests/docker-compose.integration.test.ts::R3: docker compose up deja Postgres healthy en 60 s o menos`, commit `e4f70d7`
- R4: `apps/api/src/app.test.ts::R4: GET /health con la base arriba responde 200` + test del caso de uso, commit `7714d76`
- R5: `apps/api/src/app.test.ts::R5: GET /health con la base caída responde 503 sin filtrar detalles` + test del caso de uso, commit `7714d76`
- R6: `apps/api/src/app.test.ts::R6: GET /health responde 503 antes de HEALTH_DB_TIMEOUT_MS + 1000 ms` + test del caso de uso, commit `7714d76`
- R7: `apps/api/src/health/infrastructure/postgres-database-health-probe.integration.test.ts::R7: el adaptador Postgres reporta el estado real de la base`, commit `af5cea1`
- R8: `apps/api/src/architecture.test.ts::R8: domain y application no importan hono, pg ni infrastructure`, commit `7714d76`
- R9: `apps/api/src/config/config.test.ts::R9: configuración solo desde variables de entorno`, commit `2c8b942`
- R10: `tests/test-scripts.test.ts::R10: pnpm test ejecuta node:test sobre los tests unitarios del workspace`, commit `26b2090`
- R11: `tests/test-scripts.test.ts::R11: pnpm typecheck ejecuta tsc --noEmit estricto en todo el workspace`, commit `26b2090`
- R12: `tests/init-config.test.ts::R12: init.config.sh define install, test y typecheck reales` + ejecución real de `./init.sh`, commit `3007edf`
- R13: `tests/integration-scripts.test.ts::R13: pnpm test:integration ejecuta los *.integration.test.ts contra Postgres`, commit `af5cea1`

## Decisiones de diseño
- **Tests de tooling en `tests/` de la raíz**: R1, R2, R3, R10–R13 hablan del repo y no de la API. El `pnpm -r` de pnpm no incluye la raíz, así que los scripts raíz encadenan `pnpm -r <script>` y luego `node --test 'tests/...'`. Así no hay recursión.
- **Separar unitarios de integración con extglob**: `'**/!(*.integration).test.ts'` usa el glob nativo de `node --test`, sin dependencias. R10 y R13 comprueban que la unión de globs cubre exactamente todos los `*.test.ts` del repo, así ningún test queda huérfano.
- **El test de integración nunca se salta**: si falta `DATABASE_URL`, el test falla. `test:integration` carga `.env` con `node --env-file-if-exists=../../.env` y corre con `--test-concurrency=1`, para que el `pnpm install` de R1 y el `docker compose up` de R3 no compitan con otros tests.
- **R1 y R3 van como tests de integración**: necesitan pnpm y docker. El test de R1 ejecuta `pnpm install --frozen-lockfile --offline` y comprueba que el hash del lockfile no cambia.
- **Timeout en dos niveles (R6)**: `CheckHealth` hace `Promise.race` con un timer, que es lo que garantiza el 503 a tiempo. El adaptador además fija `connectionTimeoutMillis`/`query_timeout` para no acumular conexiones colgadas.
- **Ubicación de `app.ts`**: está en `apps/api/src/`, junto a `main.ts`, y monta las rutas de cada módulo. Las rutas de salud viven en `health/infrastructure/health.routes.ts`.
- **`typescript@7.0.2`**: es la última versión estable en el registro. Soporta `erasableSyntaxOnly` y `--showConfig`, que usa el test de R11.

## Verificación de la entrega
```
./init.sh   (sin argumentos)  →  exit 0
✅ Dependencias instaladas (0 s)          [pnpm install --frozen-lockfile]
⚠️  BUILD_CMD vacío — se salta build      [fuera de alcance según la spec]
pnpm test               → apps/api: tests 20 pass 20 fail 0 | raíz: tests 24 pass 24 fail 0
pnpm test:integration   → apps/api: tests 4 pass 4 fail 0 skipped 0 | raíz: tests 4 pass 4 fail 0 skipped 0
✅ Tests pasados (67 s)
⚠️  LINT_CMD vacío — se salta lint        [fuera de alcance según la spec]
✅ Typecheck sin errores                  [pnpm typecheck: tsc --noEmit en apps/api y en la raíz]
✅ Todo verde. Listo para trabajar.
```
No sale ningún aviso "vacío — se salta" para install, test ni typecheck.

Comprobaciones manuales adicionales:
- `pnpm --filter @tive/api start` + `curl localhost:3000/health` → `200 {"status":"ok","database":"up"}` (Content-Type application/json). Con `docker compose stop` → `503 {"status":"error","database":"down"}` en unos 18 ms. Tras `docker compose up -d --wait` → vuelve a 200.
- Con `docker compose stop`, `pnpm test:integration` → exit 1 (falla R7 "up", skipped 0).
- Al añadir temporalmente `import type { Hono } from 'hono'` en `domain/`, el test de R8 falla y señala el archivo. Después se revirtió.

Contenedor Postgres arriba al terminar (`gestor-de-incidencias--tive-postgres-1`, healthy). `.env` copiado de `.env.example` y en `.gitignore`.

## Notas para el reviewer
- El test de R3 (`docker-compose.integration.test.ts`) mide los 60 s incluido el `docker compose up`. La primera vez, en una máquina sin la imagen `postgres:18`, el pull cuenta en ese tiempo (aquí tardó unos 36 s con pull).
- El primer commit de código (`26b2090`) añade `apps/api` sin fuentes. En ese commit aislado `pnpm typecheck` falla ("No inputs were found") hasta `7714d76`. Los tests de ese commit pasan, y desde `7714d76` todo está en verde.
- La raíz es un paquete más para R10/R11 (tiene `test`/`typecheck` propios para `tests/`). Conviene revisar que esa lectura de "todos los paquetes del workspace" sea la esperada.
- `tests/integration-scripts.test.ts` lanza un `node --test` hijo. Para eso quita `NODE_TEST_CONTEXT` del entorno: si no, el hijo reporta al runner padre y termina con exit 0 aunque falle.
- `main.ts` imprime el puerto al arrancar con éxito ("API escuchando en el puerto N"). R9 solo prohíbe imprimir valores en el aborto, y eso está probado con valores centinela.
- Las tablas de los requisitos de `feature_list.json`, `STATUS.md` y `progress/current.md` no se tocaron.
