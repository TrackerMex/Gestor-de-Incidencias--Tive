# Conventions — Tive · Gestor de Incidencias

> Reglas de estilo, nombres y patrones que todo el código de este proyecto
> debe seguir. Cuando tengas duda sobre cómo hacer algo, busca aquí primero.
>
> **Rellenar en la primera sesión del proyecto.** Este archivo es un esqueleto
> a completar con las convenciones reales de `Node 26 + pnpm 12 · Hono · Drizzle ORM · PostgreSQL · Svelte 5 + Vite + Tailwind` — no lo dejes vacío
> más de una sesión de trabajo.

---

## Nombres de archivos

Archivos en kebab-case; el sufijo indica el rol.

| Tipo | Patrón | Ejemplo |
|---|---|---|
| Tipo / entidad de dominio | `domain/<concepto>.ts` | `health/domain/database-status.ts` |
| Puerto (interfaz) | `domain/<nombre-del-puerto>.ts` | `health/domain/database-health-probe.ts` |
| Caso de uso | `application/<accion>.use-case.ts` (clase `PascalCase`) | `health/application/check-health.use-case.ts` → `CheckHealth` |
| Adaptador de un puerto | `infrastructure/<tecnologia>-<puerto>.ts` | `health/infrastructure/postgres-database-health-probe.ts` |
| Rutas HTTP (Hono) | `infrastructure/<module>.routes.ts` | `health/infrastructure/health.routes.ts` |
| Test unitario | `<archivo>.test.ts` junto al código | `check-health.use-case.test.ts` |
| Test de integración (Postgres real) | `<archivo>.integration.test.ts` | `postgres-database-health-probe.integration.test.ts` |
| Test de tooling del repo | `tests/<tema>.test.ts` en la raíz | `tests/toolchain.test.ts` |

---

## Tokens de inyección / resolución de dependencias

<!-- Si el stack usa inyección de dependencias con tokens string (como NestJS),
     documentar aquí la regla de que el token en el registro y el token en el
     punto de inyección deben ser byte-idénticos. -->

---

## DTOs / validación de entrada

<!-- Librería de validación usada, patrón de DTOs de creación vs actualización. -->

---

## Manejo de errores

<!-- Tabla situación → tipo de excepción/error → código HTTP o equivalente. -->

| Situación | Excepción/Error | Código |
|---|---|---|
| Recurso no encontrado | — | 404 |
| Conflicto | — | 409 |
| Sin autenticación | — | 401 |
| Sin permisos | — | 403 |
| Datos inválidos | — | 400 |

---

## Tests

<!-- Framework de test, convención de nombres de archivo, cómo se nombra un
     test que cubre un requisito (ver docs/verification.md para la disciplina
     TDD completa): -->

```
describe('R1: <resumen del requisito>', () => { ... })
```

Runner: `node:test` (incluido en Node 26, sin dependencias). Archivos `*.test.ts` junto al
código que prueban. `pnpm test` ejecuta los unitarios de todo el workspace (sin base de
datos); `pnpm test:integration` ejecuta los `*.integration.test.ts` contra el Postgres de
`docker compose` y falla (nunca se salta) si la base no es alcanzable. Cada `describe`/`test` empieza con el R-id que cubre:

```ts
import { describe, test } from 'node:test';
describe('R2: rechaza firmas inválidas', () => { test('...', () => { /* ... */ }); });
```

---

## Commits

Conventional commits, en inglés:

```
feat(<scope>): <descripción> (R1,R2)
fix(<scope>): <descripción> (R3)
refactor(<scope>): <descripción>
```

El `<scope>` es el nombre de la feature o módulo. Los R-ids referencian los
requisitos de `specs/<feature>/requirements.md` que ese commit satisface.

---

## Variables de entorno

<!-- Lista de variables requeridas por el proyecto, sin valores reales. -->

| Variable | Para qué | Introducida en |
|---|---|---|
| `POSTGRES_USER` | Usuario del Postgres local de `docker-compose.yml` | #1 project-foundation |
| `POSTGRES_PASSWORD` | Contraseña del Postgres local de `docker-compose.yml` | #1 project-foundation |
| `POSTGRES_DB` | Base de datos que crea el Postgres local de `docker-compose.yml` | #1 project-foundation |
| `DATABASE_URL` | Cadena de conexión de la API a Postgres (obligatoria; sin ella la API no arranca) | #1 project-foundation |
| `PORT` | Puerto HTTP de la API (por defecto `3000`) | #1 project-foundation |
| `HEALTH_DB_TIMEOUT_MS` | Límite en ms de la comprobación de la base en `GET /health` (por defecto `2000`) | #1 project-foundation |
| `TIVE_WEBHOOK_SECRET` | Secreto del webhook de Tive (`x-tive-signature`); ausente deshabilita la ingesta (503) | #3 webhook-receiver |
| `INGESTION_SPOOL_DIR` | Directorio privado fuera del repo para el respaldo en disco; obligatorio con la ingesta habilitada, en un volumen persistente y privado | #3 webhook-receiver |
| `INGESTION_DB_TIMEOUT_MS` | Plazo único en ms de la escritura primaria (por defecto `2000`) | #3 webhook-receiver |
| `INGESTION_RECOVERY_INTERVAL_MS` | Intervalo en ms entre ciclos de recuperación (por defecto `5000`) | #3 webhook-receiver |
| `TIVE_CLIENT_ID` | ID de cliente OAuth2 de Tive (obligatorio para el cliente REST) | #5 tive-api-client |
| `TIVE_CLIENT_SECRET` | Secreto de cliente OAuth2 de Tive (obligatorio; nunca se registra ni se incluye en errores) | #5 tive-api-client |
| `TIVE_ACCOUNT_ID` | Cuenta de Tive (`x-tive-account-id`), entero positivo (obligatoria) | #5 tive-api-client |
| `TIVE_READ_ONLY` | Por defecto `false`. Con `true`, conserva las lecturas REST y guarda las acciones humanas solo en local. | #4 webhook-live-test |
| `TIVE_API_BASE_URL` | Base de la API de Tive (por defecto `https://api.tive.com/public/v3`) | #5 tive-api-client |
| `TIVE_API_TIMEOUT_MS` | Plazo de cada petición HTTP en ms (por defecto `10000`) | #5 tive-api-client |
| `TIVE_LIVE_LOOKUP_TIMEOUT_MS` | Plazo total de una consulta en vivo en ms (por defecto `8000`) | #18 audit-and-tive-live |
| `TIVE_TOKEN_REFRESH_MARGIN_S` | Margen en segundos para renovar el token antes de vencer (por defecto `60`) | #5 tive-api-client |
| `WORKER_ENABLED` | Maestro del bucle del worker; en `false` no arranca (por defecto `true`) | #6 event-worker |
| `WORKER_POLL_INTERVAL_MS` | Milisegundos entre el fin de un ciclo y el inicio del siguiente (por defecto `5000`) | #6 event-worker |
| `WORKER_BATCH_SIZE` | Filas máximas por ciclo, en orden FIFO (por defecto `100`) | #6 event-worker |
| `WORKER_MAX_ATTEMPTS` | Reintentos de un fallo transitorio antes de aparcar en `error` (por defecto `5`) | #6 event-worker |
| `AUTH_SESSION_SECRET` | Secreto HMAC de la cookie de sesión (mínimo 32 caracteres; sin él, `/api/auth/*` responde `503`) | #9 auth-roles |
| `AUTH_SESSION_TTL_HOURS` | TTL de la sesión en horas (por defecto `12`) | #9 auth-roles |
| `ADMIN_EMAIL` | Email del admin inicial para `auth:seed-admin` | #9 auth-roles |
| `ADMIN_PASSWORD` | Contraseña del admin inicial (mínimo 8 caracteres; nunca se registra ni se incluye en errores) | #9 auth-roles |
| `RECONCILIATION_ENABLED` | Maestro del bucle automático de conciliación; en `false` no arranca (por defecto `true`) | #7 reconciliation |
| `RECONCILIATION_INTERVAL_MS` | Milisegundos entre ciclos de conciliación (por defecto `900000` = 15 min) | #7 reconciliation |
| `RECONCILIATION_OVERLAP_MINUTES` | Solape en minutos restado al checkpoint de cada envío (por defecto `30`) | #7 reconciliation |
| `RECONCILIATION_INITIAL_LOOKBACK_HOURS` | Ventana inicial en horas sin checkpoint propio (por defecto `24`) | #7 reconciliation |
| `RECONCILIATION_MAX_SHIPMENT_FAILURES` | Fallos consecutivos antes de apartar un envío (por defecto `5`) | #7 reconciliation |
| `RECONCILIATION_PARKED_RETRY_MINUTES` | Minutos antes de reintentar solo un envío apartado (por defecto `60`) | #7 reconciliation |
| `GAP_WEBHOOK_SILENCE_MS` | Umbral de silencio global en ms (por defecto `900000` = 15 min) | #8 gap-detection |
| `GAP_EVALUATION_INTERVAL_MS` | Espera entre evaluaciones en ms (por defecto `30000` = 30 s) | #8 gap-detection |
| `GAP_DEVICE_GRACE_MS` | Margen adicional al intervalo de transmisión en ms (por defecto `300000` = 5 min; admite `0`) | #8 gap-detection |
| `GAP_CONTEXT_MAX_AGE_MS` | Antigüedad máxima de la instantánea de envíos en ms (por defecto `900000` = 15 min) | #8 gap-detection |
| `GAP_TRIGGER_COOLDOWN_MS` | Separación mínima entre admisiones aceptadas en ms (por defecto `120000` = 2 min) | #8 gap-detection |
| `EXPORT_MAX_ROWS` | Filas máximas del `.xlsx`; se exportan las más recientes (por defecto `5000`) | #14 dashboard-filters |
| `ANALYTICS_REPEAT_THRESHOLD` | Incidencias del mismo tipo en el periodo para marcar un dispositivo como reincidente (por defecto `3`) | #15 analytics |

Se agregan aquí en el mismo cierre de la feature que las introduce. La API lee su configuración
solo desde `process.env` en `apps/api/src/config/config.ts`; `pnpm start` y
`pnpm test:integration` cargan el `.env` de la raíz con `node --env-file-if-exists`.

Ninguna variable lleva valores reales en el repo: solo `.env.example`. Los secretos de Tive
(`secretKey` del webhook, `client_secret` de la API) nunca se pegan en chats ni en commits.

---

## Gestor de paquetes

pnpm 12 para todo (`pnpm add`, `pnpm -r`, `pnpm -C <app>`). Nunca `npm` ni `yarn`. Los scripts de
instalación de dependencias están bloqueados por defecto: se autorizan uno a uno con
`pnpm approve-builds <paquete>` (queda en `allowBuilds` de `pnpm-workspace.yaml`).

---

## Tablero IA (issues TIV)

Cada feature de `feature_list.json` tiene su issue en el Tablero IA (campo `issue`). Al cambiar de
estado una feature, se mueve su issue (ver tabla en `STATUS.md`) y se registra un comentario. Las
ramas se nombran `<issue>-<feature>` (ej. `TIV-11-project-foundation`).
