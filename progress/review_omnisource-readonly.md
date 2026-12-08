# review: enmienda Omnisource en solo lectura (#4, TIV-1; A1–A4)
Fecha: 2026-12-08
Rama: `TIV-1-omnisource-readonly` (HEAD revisado `8187c4f`)
Veredicto: APROBADO

---

## Prioridad 1 — Seguridad en modo solo lectura (`TIVE_READ_ONLY=true`)

- [x] **Cliente REST (`apps/api/src/tive-api/infrastructure/http-tive-api-client.ts`)**: `call()` rechaza antes de la red/limitador cualquier método distinto de `GET` cuando `readOnly` es `true`, y `fetchFn` fija `redirect: 'error'`.
- [x] **Composición (`apps/api/src/main.ts`)**: `outboxActive = tiveConfig !== undefined && !tiveReadOnly` desactiva el consumidor del outbox cuando `TIVE_READ_ONLY=true`, manteniendo activo `HttpTiveApiClient` para conciliación y «Consultar en Tive» (`GET`).
- [x] **Persistencia y acciones (`apps/api/src/incidents/infrastructure/drizzle-operator-store.ts`)**: `requeue` rechaza con `OperatorConflictError`; `attend` y `resolve` persisten localmente sin encolar trabajos de outbox (y cancelan trabajos previos de la misma incidencia); `getOperations` devuelve `state: 'read_only'`, `reasonCode: 'read_only'`.
- [x] **Interfaz (`apps/web/src/pages/Detail.svelte`, `apps/web/tests/ops-readonly.spec.ts`)**: mapea `read_only` → «Solo lectura: no se envía a Tive» en `--muted` (en tarjeta «Estado en Tive» y en «Acciones operativas»), sin botón de reintento ni aunque exista `failedJobId`.

## Prioridad 2 — Compatibilidad A1/A2 y no regresión

| Requisito | Evidencia verificada | Estado |
|---|---|---|
| **A1** | `http-tive-api-client.ts` (`mapAlert`, `mapAlertDetail`) extrae tipo de `details[].type` con respaldo en `trigger.type` y `record.type`, fecha más reciente de `details[].dateTime` y conserva `accountId` e `isClosed`; `http-tive-api-client.test.ts` + `reconciliation-rest-mapper.ts` | Aprobado |
| **A2** | `http-tive-api-client.ts` (`mapAccount` usa `accountName ?? name`; `mapShipment` traduce `autoCompleteMinutesDelay`; `mapShipmentStatus` y `mapTrackerPoint` soportan `measurementTime`, `temperature`, `humidity`, `pressure`, `light`, `battery` conservando campos previos) | Aprobado |
| **A3** | `tive-config.test.ts` (`TIVE_READ_ONLY` por defecto `false`, documentado en `.env.example`, `docs/conventions.md`, `docs/probar-en-local.md`), `operator-store.integration.test.ts`, `main.operations.boot.integration.test.ts`, `ops-readonly.spec.ts` | Aprobado |
| **A4** | `main.operations.boot.integration.test.ts` (arranque con `TIVE_READ_ONLY=true`, conciliación REST y exposición en tablero con tipo y severidad del catálogo) | Aprobado |

## Prioridad 3 — Higiene de secretos y capturas

- [x] Sin credenciales ni IDs reales versionados en `git diff main..HEAD` (fixtures anonimizados y valores de ejemplo `example-client` / `example-secret`).
- [x] Capturas regeneradas (`detalle-tive-live.png`, `main-sesion-oscuro.png`, `main-sesion-claro.png`) sin regresiones visuales.

---

## Verificación ejecutada
- `./init.sh`: detenido únicamente en `docker compose up` porque el puerto `5432` ya está asignado por el contenedor activo `gestor-de-incidencias--tive-postgres-1` (sin ejecutar `docker compose down`).
- `pnpm -r test && node --test 'tests/**/!(*.integration).test.ts'` contra el Postgres activo:
  - `apps/web` unitarias: `58/58 pass` (`0 fail`)
  - Playwright E2E: `111 passed (4.3m)`
  - Raíz unitarias: `24/24 pass` (`6 suites`, `0 fail`)
- `pnpm -r test:integration`: `apps/api` `173/173 pass` (`78 suites`, `0 fail`)
- `pnpm typecheck` y `pnpm exec tsc --noEmit -p .`: exit `0` (`svelte-check found 0 errors and 0 warnings`)
- `tests/pnpm-install.integration.test.ts`: `3/3 pass` (solo `tests/docker-compose.integration.test.ts` falla por puerto `5432` ya ocupado en el host).
