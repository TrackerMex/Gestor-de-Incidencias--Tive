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
  - `domain/`: tipos (`ReconciliationRoundResult`, `ReconciliationErrorItem`, `ReconciliationStatus`, `ReconciliationTriggerInput`, `ReconciliationTriggerResult`), errores y puertos (`ReconciliationLock`, `CheckpointStore`, `ReconciliationStatusStore`, `ReconciliationTrigger` y almacén de la instantánea de R10).
  - `application/`: `RunReconciliationRound` (adquiere lock → lista envíos `Active` y `Completed` recién finalizados, o el `shipmentId` puntual si viene de #8 → lee checkpoint por envío → recupera `trackerData` y `alerts` → normaliza REST y delega en `ReadingStore`, `AlertStore`, `IncidentLifecycle` de #6 con `source = 'api'` en lecturas/alertas → avanza el checkpoint de cada envío sano inmediatamente y aparta tras `RECONCILIATION_MAX_SHIPMENT_FAILURES` fallos → guarda estado → libera lock) y `GetReconciliationStatus`.
  - `infrastructure/`: `PostgresReconciliationLock` (`pg_try_advisory_lock` / `pg_advisory_unlock` sobre conexión dedicada), `DrizzleCheckpointStore` sobre `sync_checkpoints`, `reconciliation-rest-mapper.ts` (fechas con `parseTolerantDate`, `is_closed = reasons.includes('Closed')`), `reconciliation-loop.ts` (bucle periódico configurable cada 15 min, sin ronda inmediata al arrancar porque la dispara #8 vía `ReconciliationTrigger`) y `reconciliation.routes.ts` (`POST /api/reconciliation/run` responde `202 Accepted` inmediatamente ejecutando en segundo plano, `GET /api/reconciliation/status`, protegidos con `requireAuth` + `requirePermission('tive:sync:run')`). → R1–R9
- **Reutilización de `TiveApiClient` (#5), puertos de #6 y coordinación con #8**:
  `main.ts` crea una única instancia de `HttpTiveApiClient` (compartiendo caché de token y rate limiter de 100 req/min) y la inyecta en `RunReconciliationRound`. Los upserts reutilizan `DrizzleReadingStore`, `DrizzleAlertStore` y `createIncidentLifecycle` de #6 para garantizar el mismo dedupe que el webhook sin duplicar lógica. `ReconciliationTrigger` se comparte con #8 (`gap-detection`) para admitir rondas por arranque, silencio global o silencio de dispositivo bajo el mismo advisory lock. → R1, R2, R4, R9
- **Checkpoint por envío y manejo de errores parciales**:
  Cada envío procesado tiene su propia entrada `reconciliation:shipment:<shipmentId>` en `sync_checkpoints`. Si un envío falla, su checkpoint no avanza y su contador de fallos consecutivos aumenta hasta `RECONCILIATION_MAX_SHIPMENT_FAILURES` (defecto 5), mientras todos los demás envíos sanos avanzan normalmente. → R5
- **Configuración `loadReconciliationConfig(env)`**:
  En `apps/api/src/config/config.ts`, lee `RECONCILIATION_ENABLED`, `RECONCILIATION_INTERVAL_MS`, `RECONCILIATION_OVERLAP_MINUTES`, `RECONCILIATION_INITIAL_LOOKBACK_HOURS` y `RECONCILIATION_MAX_SHIPMENT_FAILURES` sin alterar `loadConfig`. Si faltan credenciales de Tive, el bucle automático no arranca pero `/health` y el tablero público siguen activos. → R6
- **UI «Administración → Conciliación» en `apps/web/`**:
  Panel exclusivo de `admin` con resumen de última ronda en `America/Mexico_City` (incluyendo `incidentsAffected` y envíos apartados) y botón «Conciliar ahora» conectado a `POST /api/reconciliation/run` (`202` + sondeo de `/api/reconciliation/status`). → R8

## Instantánea de envíos activos para #8 (R10)

- **Lectura a Tive.** Cada ronda admitida obtiene todas las páginas de `listShipments({ states: ['Active'] })`. Una ronda completa comparte ese resultado con R2. Una puntual refresca el contexto global y limita la recuperación y los checkpoints al envío solicitado. Registrar `observedAt` en UTC al completar la consulta paginada de activos, antes del enriquecimiento. Si un elemento del listado omite los dispositivos, consultar el detalle del envío para leer `deviceIds`. Si tampoco se puede confirmar allí, marcar las asociaciones de ese envío como desconocidas. Usar la misma instancia de `TiveApiClient` para todas las consultas, con su paginación, reintentos y límite por método, plantilla y cuenta. [Tive — Envíos](../../docs/tive/api.md#envíos) · [Cliente #5](../tive-api-client/design.md)
- **Contenido e intervalos.** Guardar el ID de envío usado en R2 y su inicio activo documentado, si se conoce. Por asociación guardar `deviceId`, `activeSince` y `transmissionIntervalMinutes`. Usar la fecha de asociación si está disponible. En su ausencia, usar la primera observación local confirmada del par en una instantánea, conservar esa referencia mientras siga confirmado y reiniciarla si posteriormente se confirma que dejó de estar activo o asociado. El comienzo de asociación no se infiere de la fecha del envío. Consultar el dispositivo una vez por ID distinto en la ronda y usar el valor positivo documentado de `transmissionInterval` en minutos. Una respuesta fallida, ausente o inválida deja el intervalo en null y se registra mediante una causa operativa acotada. La pertenencia del envío al listado activo sigue disponible para la alarma global. [Tive — Trackers](../../docs/tive/api.md#trackers) · [Tive — Transmisión y medición](https://developers.tive.com/docs/transmission-and-measurement)
- **Persistencia y lectura.** La migración de #7 crea `reconciliation_active_shipment_context`, con una fila por cuenta, `observed_at` como `timestamptz` y el contenido normalizado en `jsonb`. Reemplazar la fila de forma atómica al terminar la consulta y el enriquecimiento. Una lista parcial, una consulta fallida o una publicación fallida dejan intacta la fila anterior. Una consulta completa con cero activos publica una fila con lista vacía. Si todavía no existe una fila, devolver ausencia. La lectura local de esta proyección alimenta el puerto `ActiveShipmentContextReader` de #8, que determina su vigencia. La composición inyecta este lector en #8 y mantiene la escritura a cargo de #7.

## Archivos afectados

- `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` — `loadReconciliationConfig` y las 5 variables `RECONCILIATION_*`.
- `apps/api/src/reconciliation/domain/` — tipos y puertos de lock, checkpoints, estado y `ReconciliationTrigger`. **domain**.
- `apps/api/src/reconciliation/application/` — `RunReconciliationRound`, `GetReconciliationStatus` + tests unitarios con puertos/transporte falsos de #5. **application**.
- `apps/api/src/reconciliation/infrastructure/` — `PostgresReconciliationLock`, `DrizzleCheckpointStore`, mapper REST, bucle periódico, rutas Hono (`202` asíncrono) + tests HTTP y de integración contra Postgres. **infrastructure**.
- `apps/api/src/db/schema.ts` y `apps/api/drizzle/` — tabla y migración propia de #7 para la instantánea; adaptador de persistencia y lectura en infraestructura de conciliación.
- `apps/api/src/app.ts` y `apps/api/src/main.ts` — montaje de `/api/reconciliation/*`, instancia única de `HttpTiveApiClient` y parada limpia del bucle.
- `apps/web/` — vista «Administración → Conciliación» + tests Playwright.

## Alternativas descartadas

- **Checkpoint global único bloqueado por cualquier envío fallido**: un envío borrado en Tive congelaría indefinidamente toda la conciliación.
- **Respuesta síncrona `200` en `POST /api/reconciliation/run` esperando toda la ronda**: con el límite de 100 req/min de Tive la petición HTTP caducaría; `202 Accepted` con ejecución en segundo plano evita timeouts.
- **Ejecutar una segunda ronda inmediata al arrancar dentro de #7**: duplicaría el disparo de arranque ya diseñado en #8 (`gap-detection` R3) sobre `ReconciliationTrigger`.
- **Encolar respuestas REST en `tive_events_raw` para que #6 las procese**: el clasificador de #6 espera la forma PascalCase del webhook; reutilizar `ReadingStore`, `AlertStore` e `IncidentLifecycle` (#6) permite contar exactamente lo recuperado y mantiene el mismo dedupe.
