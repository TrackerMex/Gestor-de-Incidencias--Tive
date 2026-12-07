---
feature: "project-foundation"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[project-foundation]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Las decisiones marcadas "(propuesta)" dependen de las Preguntas abiertas de
> [[requirements]].

## Decisiones técnicas

- **Monorepo con pnpm workspaces** (`pnpm-workspace.yaml` con `apps/*`):
  un solo lockfile y comandos raíz que recorren el workspace con `pnpm -r`.
  Deja sitio para `apps/web` (#11) sin reestructurar. → R1
- **Toolchain fijada en el `package.json` raíz** con `packageManager`
  (versión exacta de pnpm) y `devEngines` (`runtime: node ^26`,
  `packageManager: pnpm ^12`, `onFail: error`): una versión equivocada falla
  al instalar en lugar de producir un lockfile distinto. → R2
- **TypeScript ejecutado directamente por Node 26** (type stripping nativo),
  sin `tsx`, `ts-node` ni paso de build. El `tsconfig` usa `strict`,
  `noEmit`, `erasableSyntaxOnly` y `verbatimModuleSyntax` para que solo se
  escriba TypeScript que Node puede ejecutar sin transpilar (nada de `enum`,
  `namespace` ni parameter properties). `tsc` solo se usa para typecheck.
  → R10, R11
- **Runner `node:test`** (convención de `docs/conventions.md`): `*.test.ts`
  junto al código; `pnpm test` en la raíz delega en el script `test` de cada
  paquete. Sin dependencias de test externas. → R10
- **Hono + `@hono/node-server`** como capa HTTP, solo en `infrastructure`.
  La app Hono se construye con una función fábrica que recibe el caso de uso
  ya cableado, para poder probar `GET /health` con `app.request()` y un
  puerto falso, sin red ni base real. → R4, R5, R6
- **Módulo `health` en Clean Architecture** (propuesta):
  - `domain`: el puerto `DatabaseHealthProbe` (interfaz: comprobar si la base
    responde) y el tipo del resultado (arriba/caída). Sin dependencias.
  - `application`: el caso de uso `CheckHealth`, que invoca el puerto,
    aplica el timeout de R6 y traduce cualquier fallo o expiración a
    "caída". Depende solo del puerto.
  - `infrastructure`: el adaptador Postgres del puerto (`SELECT 1` con el
    driver elegido) y el handler Hono que mapea arriba→200 / caída→503 con
    los cuerpos de R4/R5.
  → R4–R8
- **Raíz de composición** `apps/api/src/main.ts`: lee la configuración,
  crea el adaptador Postgres, el caso de uso y la app Hono, y arranca el
  servidor en `PORT`. Es el único sitio que conoce todas las capas.
- **Configuración** en un módulo pequeño de `apps/api` que lee
  `process.env`, valida `DATABASE_URL` y `PORT` y falla al arrancar sin
  imprimir valores. Sin librería de validación por ahora (dos variables).
  → R9
- **Test de arquitectura** con `node:test`: recorre los `.ts` de `domain/` y
  `application/` y falla si importan `hono`, el driver de Postgres o rutas de
  `infrastructure/`. Es la versión automática de CHECKPOINTS C3. → R8
- **Postgres 18 en Docker Compose**: servicio único `postgres:18` con
  `healthcheck` `pg_isready`, volumen nombrado y credenciales tomadas de
  `.env` (propuesta). → R3, R7
- **Variables de entorno** nuevas (`DATABASE_URL`, `PORT` y, según la
  pregunta 6, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`) se añaden a
  `.env.example` y a la tabla de `docs/conventions.md` en el mismo cierre
  (regla de AGENTS.md §4). `REQUIRED_ENV_VARS` de `init.config.sh` incluye
  `DATABASE_URL`. → R9, R12
- **Comandos reales en `init.config.sh`**: `INSTALL_CMD="pnpm install
  --frozen-lockfile"`, `TEST_CMD="pnpm test"`,
  `TYPECHECK_CMD="pnpm typecheck"`; `BUILD_CMD` y `LINT_CMD` quedan vacíos
  (fuera de alcance). → R12
- **Docs**: completar en el mismo cierre la sección "Estructura de módulo"
  de `docs/architecture.md` y la tabla "Nombres de archivos" de
  `docs/conventions.md` con la convención real que fije esta feature.

## Archivos afectados

- `package.json` (raíz) — `packageManager`, `devEngines`, scripts `test` y
  `typecheck` que recorren el workspace. Tooling.
- `pnpm-workspace.yaml` — paquetes `apps/*`; `allowBuilds` si alguna
  dependencia lo exige. Tooling.
- `pnpm-lock.yaml` — generado y versionado. Tooling.
- `tsconfig.base.json` (raíz) — opciones compartidas (`strict`,
  `erasableSyntaxOnly`, `verbatimModuleSyntax`, `noEmit`). Tooling.
- `docker-compose.yml` — servicio Postgres 18 con healthcheck y volumen.
  Infraestructura local.
- `.env.example` — `DATABASE_URL`, `PORT` (+ variables de Postgres según
  pregunta 6). Configuración.
- `init.config.sh` — comandos reales y `REQUIRED_ENV_VARS`. Harness.
- `apps/api/package.json`, `apps/api/tsconfig.json` — paquete de la API con
  sus scripts `start`, `test`, `typecheck`.
- `apps/api/src/health/domain/` — puerto `DatabaseHealthProbe` y tipo de
  resultado. **domain**.
- `apps/api/src/health/application/` — caso de uso `CheckHealth` y su test.
  **application**.
- `apps/api/src/health/infrastructure/` — adaptador Postgres, handler Hono y
  sus tests. **infrastructure**.
- `apps/api/src/config/` — lectura y validación de variables de entorno.
  **infrastructure** (borde del sistema).
- `apps/api/src/main.ts` — raíz de composición y arranque del servidor.
- `apps/api/src/architecture.test.ts` (o similar) — test de reglas de
  dependencia (R8).
- `docs/architecture.md`, `docs/conventions.md` — estructura de módulo,
  nombres de archivo y variables de entorno.

## Alternativas descartadas

- **`tsx` / `ts-node` / build con `tsc` antes de ejecutar**: Node 26 ejecuta
  TypeScript directamente; una herramienta más solo añade dependencias y un
  paso de build que el proyecto no necesita todavía.
- **Vitest / Jest**: `node:test` ya está fijado en `docs/conventions.md` y no
  requiere dependencias.
- **Paquete único sin workspaces**: obligaría a reestructurar al añadir
  `apps/web`.
- **Introducir Drizzle ya en esta feature para `/health`**: el esquema y las
  migraciones son de #2; para un `SELECT 1` basta el driver que Drizzle usará
  después.
- **`/health` que siempre responde 200 (liveness simple)**: no cumple el
  criterio de 503 con la base caída.
- **Validación de configuración con una librería (zod, envalid)**: excesivo
  para dos variables; se puede revisar cuando crezca la configuración.
- **Contenedor de la API en Docker Compose**: el despliegue está fuera de
  alcance; en desarrollo la API corre con Node en el host.

## Decisiones aprobadas (2026-12-07)

Las propuestas marcadas en este documento quedan confirmadas tal como se
recogen en [[requirements]] § "Decisiones tomadas": driver `pg`; tests de
integración en `pnpm test:integration` (R13, archivos `*.integration.test.ts`);
timeout configurable con `HEALTH_DB_TIMEOUT_MS`; Postgres en 5432 y API en
3000; credenciales de Compose desde `.env`; módulo `apps/api/src/health/`.
