---
feature: "project-foundation"
status: approved     # draft | approved
tags: [harness, spec]
---

# Requisitos — [[project-foundation]]

> Feature #1 · issue TIV-11 · prioridad P1.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]]
> para las reglas de arquitectura que la implementación debe respetar.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| `pnpm install` instala todo el workspace sin errores | R1, R2 |
| `docker compose` levanta Postgres y queda healthy | R3 |
| `GET /health` responde 200 con la base arriba y 503 con la base caída | R4, R5, R6, R7 |
| `./init.sh` termina en verde con install, test y typecheck reales | R10, R11, R12, R13 |
| (estructura Clean Architecture, `.env.example`) | R8, R9 |

## Requisitos funcionales

### Workspace y toolchain

- **R1**: WHEN se ejecuta `pnpm install --frozen-lockfile` en la raíz de un
  checkout limpio con Node 26 y pnpm 12, THE SYSTEM SHALL instalar las
  dependencias de todos los paquetes declarados en `pnpm-workspace.yaml`
  (como mínimo `apps/api`) y terminar con exit code 0, usando el
  `pnpm-lock.yaml` versionado sin modificarlo.
- **R2**: THE SYSTEM SHALL fijar la toolchain en el `package.json` raíz:
  `packageManager` con una versión exacta `pnpm@12.x.y`, y `devEngines`
  declarando `runtime` `node` con rango `^26` y `packageManager` `pnpm` con
  rango `^12`, ambos con `onFail: "error"`. Verificable con un test que lee
  el `package.json` raíz y comprueba esos campos.

### Base de datos local

- **R3**: WHEN se ejecuta `docker compose up -d` en la raíz con un `.env`
  copiado de `.env.example`, THE SYSTEM SHALL levantar un único servicio
  Postgres con imagen `postgres:18` (tag mayor 18 fijado) que declara un
  `healthcheck` basado en `pg_isready` y que alcanza el estado `healthy`
  en 60 s o menos, con los datos en un volumen nombrado. El servicio SHALL
  tomar `POSTGRES_USER`, `POSTGRES_PASSWORD` y `POSTGRES_DB` del `.env` (no
  fijos en `docker-compose.yml`) y publicar el puerto `5432` del host.

### Endpoint de salud

- **R4**: WHEN la API recibe `GET /health` y la base de datos responde a la
  consulta de comprobación, THE SYSTEM SHALL responder `200` con
  `Content-Type: application/json` y cuerpo `{"status":"ok","database":"up"}`.
- **R5**: IF la base de datos no es alcanzable o la consulta de comprobación
  falla cuando la API recibe `GET /health`, THEN THE SYSTEM SHALL responder
  `503` con `Content-Type: application/json` y cuerpo
  `{"status":"error","database":"down"}`, sin incluir en el cuerpo mensajes
  de error, stack traces, host, usuario ni cadena de conexión.
- **R6**: IF la consulta de comprobación de la base no termina en
  `HEALTH_DB_TIMEOUT_MS` milisegundos (variable de entorno opcional, por
  defecto `2000`), THEN THE SYSTEM SHALL tratar la base como caída y
  responder `503` (como en R5) en menos de `HEALTH_DB_TIMEOUT_MS + 1000` ms
  (3000 ms con el valor por defecto) desde que recibió la petición.
- **R7**: WHEN el adaptador Postgres de comprobación de salud se ejecuta
  contra la instancia de `docker compose` levantada, THE SYSTEM SHALL
  reportar la base como arriba; y WHEN se ejecuta contra una dirección donde
  no escucha ningún Postgres, THE SYSTEM SHALL reportarla como caída sin
  lanzar una excepción no controlada. (Test de integración del adaptador
  real; R4–R6 se prueban con un puerto falso.)

### Arquitectura y configuración

- **R8**: THE SYSTEM SHALL organizar la comprobación de salud en `apps/api`
  siguiendo las capas de [[../../docs/architecture|architecture]]: el caso
  de uso de `application` depende solo de una interfaz (puerto) declarada en
  `domain`, y ningún archivo bajo `domain/` ni `application/` importa
  `hono`, el driver de Postgres ni módulos de `infrastructure/`. Verificable
  con un test que recorre los imports de esos directorios y falla si
  encuentra alguno prohibido.
- **R9**: WHEN la API arranca, THE SYSTEM SHALL leer su configuración
  (`DATABASE_URL`, `PORT` con valor por defecto `3000` y
  `HEALTH_DB_TIMEOUT_MS` con valor por defecto `2000`) solo desde variables
  de entorno; IF
  `DATABASE_URL` falta o está vacía, THEN THE SYSTEM SHALL abortar el
  arranque con exit code distinto de 0 y un mensaje que nombra la variable
  sin imprimir el valor de ninguna variable. Además, toda variable que lee
  el módulo de configuración SHALL aparecer en `.env.example` con un valor
  de ejemplo no secreto (verificable con un test que compara ambas listas).

### Comandos del harness

- **R10**: WHEN se ejecuta `pnpm test` en la raíz, THE SYSTEM SHALL ejecutar
  con `node:test` todos los archivos `*.test.ts` del workspace excepto los
  `*.integration.test.ts` (TypeScript ejecutado directamente por Node 26, sin
  paso de build), sin requerir una base de datos, y terminar con exit code 0
  si todos pasan y distinto de 0 si alguno falla.
- **R11**: WHEN se ejecuta `pnpm typecheck` en la raíz, THE SYSTEM SHALL
  ejecutar `tsc --noEmit` en modo `strict` sobre todos los paquetes del
  workspace y terminar con exit code distinto de 0 si existe algún error de
  tipos.
- **R12**: THE SYSTEM SHALL definir en `init.config.sh` `INSTALL_CMD`,
  `TEST_CMD` y `TYPECHECK_CMD` no vacíos que invocan R1, R10 + R13
  (levantando antes Postgres con `docker compose up -d --wait`) y R11, de
  modo que `./init.sh` (sin argumentos) termine con exit code 0 sin ningún
  aviso "vacío — se salta" para install, test o typecheck.
- **R13**: WHEN se ejecuta `pnpm test:integration` en la raíz, THE SYSTEM
  SHALL ejecutar con `node:test` todos los archivos `*.integration.test.ts`
  del workspace (incluido el test de R7) contra la instancia de
  `docker compose`; IF la base no es alcanzable, THEN THE SYSTEM SHALL
  terminar con exit code distinto de 0 (nunca saltar los tests en silencio).

## Fuera de alcance

- Drizzle ORM, esquema, migraciones y tablas (feature #2 `data-model`).
- Cualquier endpoint distinto de `GET /health` (webhook, API de Tive, auth).
- `apps/web` y todo el front (feature #11).
- Linter/formatter (`LINT_CMD` queda vacío) y paso de build (`BUILD_CMD`
  queda vacío: Node 26 ejecuta TypeScript directamente).
- Imagen Docker de la API, despliegue en el VPS, proxy HTTPS y CI.
- Logging estructurado, métricas y observabilidad más allá de `/health`.
- Gestión de secretos reales: solo `.env.example` con valores de ejemplo.

## Decisiones tomadas (antes preguntas abiertas)

> Resueltas por el humano al aprobar la spec (2026-12-07).

1. **Driver de Postgres**: `pg` (node-postgres), compatible con Drizzle en #2.
2. **Cuerpo de `/health`**: el de R4/R5, sin versión ni uptime por ahora.
3. **Test de integración**: fuera de `pnpm test`; va en `pnpm test:integration`
   (R13), que `./init.sh` también ejecuta con Postgres levantado (R12).
4. **Timeouts de R6**: 2000 ms de consulta y 3000 ms en total, configurables
   con `HEALTH_DB_TIMEOUT_MS` (R6, R9).
5. **Puertos**: Postgres en `5432` del host y API en `PORT=3000` (ambos libres
   en la máquina de desarrollo al aprobar).
6. **Credenciales de Postgres en Compose**: se leen de `.env` (R3).
7. **Módulo de salud**: `apps/api/src/health/` con `domain/`, `application/`
   e `infrastructure/`, más `apps/api/src/main.ts` de composición.
8. **Gate de `spec_ready` en `init.sh`**: se acepta el rojo temporal mientras
   una spec espera aprobación; no se cambia el harness.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-07) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
