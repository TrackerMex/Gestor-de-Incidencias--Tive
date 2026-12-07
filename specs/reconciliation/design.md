---
feature: "reconciliation"
status: draft
tags: [harness, spec]
---

# Diseño — [[reconciliation]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.

## Decisiones técnicas

- **Módulo `apps/api/src/reconciliation/` en Clean Architecture (`domain/` → `application/` → `infrastructure/`)**:
  - `domain/`: tipos (`ReconciliationRoundResult`, `ReconciliationErrorItem`, `ReconciliationStatus`), errores y puertos (`ReconciliationLock`, `CheckpointStore`, `ReconciliationStatusStore`).
  - `application/`: `RunReconciliationRound` (adquiere lock → lee checkpoint → lista envíos `Active` y `Completed` recién finalizados → recupera `trackerData` y `alerts` → normaliza REST y delega en `ReadingStore`, `AlertStore`, `IncidentLifecycle` de #6 con `source = 'api'` → avanza checkpoint solo si no hubo errores → guarda estado → libera lock) y `GetReconciliationStatus`.
  - `infrastructure/`: `PostgresReconciliationLock` (`pg_try_advisory_lock` / `pg_advisory_unlock` sobre conexión dedicada), `DrizzleCheckpointStore` sobre `sync_checkpoints`, `reconciliation-rest-mapper.ts` (fechas con `parseTolerantDate`, `is_closed = reasons.includes('Closed')`), `reconciliation-loop.ts` (bucle periódico configurable cada 15 min) y `reconciliation.routes.ts` (`POST /api/reconciliation/run`, `GET /api/reconciliation/status` protegidos con `requireAuth` + `requirePermission('tive:sync:run')`). → R1–R9
- **Reutilización de `TiveApiClient` (#5) y puertos de #6**:
  `main.ts` crea una única instancia de `HttpTiveApiClient` (compartiendo caché de token y rate limiter de 100 req/min) y la inyecta en `RunReconciliationRound`. Los upserts reutilizan `DrizzleReadingStore`, `DrizzleAlertStore` y `createIncidentLifecycle` de #6 para garantizar el mismo dedupe que el webhook sin duplicar lógica. → R2, R4, R9
- **Manejo de errores parciales**:
  Cada envío se procesa dentro de un `try/catch`; si un envío falla, se añade a `errors[]`, la ronda continúa con los demás envíos y al final `sync_checkpoints` NO se avanza (`status = 'partial'` o `'failed'`), reintentando la ventana en la siguiente ronda. → R5
- **Configuración `loadReconciliationConfig(env)`**:
  En `apps/api/src/config/config.ts`, lee `RECONCILIATION_ENABLED`, `RECONCILIATION_INTERVAL_MS`, `RECONCILIATION_OVERLAP_MINUTES` y `RECONCILIATION_INITIAL_LOOKBACK_HOURS` sin alterar `loadConfig`. Si faltan credenciales de Tive, el bucle automático no arranca pero `/health` y el tablero público siguen activos. → R6
- **UI «Administración → Conciliación» en `apps/web/`**:
  Panel exclusivo de `admin` con resumen de última ronda en `America/Mexico_City` y botón «Conciliar ahora» conectado a `POST /api/reconciliation/run`. → R8

## Archivos afectados

- `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` — `loadReconciliationConfig` y las 4 variables `RECONCILIATION_*`.
- `apps/api/src/reconciliation/domain/` — tipos y puertos de lock, checkpoints y estado. **domain**.
- `apps/api/src/reconciliation/application/` — `RunReconciliationRound`, `GetReconciliationStatus` + tests unitarios con puertos/transporte falsos de #5. **application**.
- `apps/api/src/reconciliation/infrastructure/` — `PostgresReconciliationLock`, `DrizzleCheckpointStore`, mapper REST, bucle periódico, rutas Hono + tests HTTP y de integración contra Postgres. **infrastructure**.
- `apps/api/src/app.ts` y `apps/api/src/main.ts` — montaje de `/api/reconciliation/*`, instancia única de `HttpTiveApiClient` y parada limpia del bucle.
- `apps/web/` — vista «Administración → Conciliación» + tests Playwright.

## Alternativas descartadas

- **Encolar respuestas REST en `tive_events_raw` para que #6 las procese**: el clasificador de #6 espera la forma PascalCase del webhook y exigiría un adaptador extra; reutilizar directamente `ReadingStore`, `AlertStore` e `IncidentLifecycle` (#6) permite contar exactamente lo recuperado en la ronda y mantiene el mismo dedupe.
- **Lock en memoria en lugar de `pg_try_advisory_lock`**: no protegería si se lanzan procesos/CLI en paralelo contra la misma base.
- **Abortar toda la ronda al primer fallo de envío**: impediría recuperar los demás envíos sanos cuando uno tiene error puntual.
