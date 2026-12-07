---
feature: "event-worker"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[event-worker]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Las decisiones aplicadas provienen de § Decisiones tomadas de
> [[requirements]] (revisión cruzada #6/#9/#11, aprobada 2026-12-07;
> H1 vinculante del humano).

## Decisiones técnicas

- **Dos módulos, `processing/` e `incidents/`** (según `files_affected` de la
  feature): `processing/` reclama, clasifica, normaliza y hace upsert en
  `readings`/`alerts`; `incidents/` expone el puerto de ciclo de vida
  (`openFromAlert`, `closeFromAlert`) que `processing/` consume. Cada módulo
  con `domain/` (tipos y puertos puros, exportables para que #7 reutilice el
  normalizador y `IncidentLifecycle`), `application/` (casos de uso que solo
  conocen puertos) e `infrastructure/` (adaptador Drizzle sobre el esquema
  de #2 y bucle de sondeo). Sin repositorios ni casos de uso huérfanos: el
  worker no expone HTTP. → R1–R13
- **Reclamación con `SELECT … FOR UPDATE SKIP LOCKED` en transacción**
  (`ORDER BY id ASC LIMIT batch`, `status: pending → processing` en el
  mismo commit): dos consumidores concurrentes nunca toman la misma fila y
  el orden es FIFO. Al arrancar, las filas en `processing` vuelven a
  `pending` (eran de una ejecución interrumpida; el apagado limpio termina
  el ciclo activo, como el bucle de recuperación de #3). Cada fila se
  confirma después en su propia transacción (recomendación de la revisión:
  un fallo no revierte el lote). → R1, R8, R10, R11
- **Clasificación por forma, no por flujo declarado**: objeto `Alert` →
  alerta; `DeviceId` sin `Alert` → lectura; resto → `error` con código.
  No se usa `EntityName` ni URLs para clasificar (no están garantizados).
  → R2
- **Upserts por clave natural sobre el esquema de #2, sin tocarlo**:
  `ON CONFLICT (device_id, entry_time)` y `ON CONFLICT (alert_id,
  is_closed)` ya existen; `incidents(alert_id)` parcial ya existe. El
  worker reutiliza el cliente Drizzle de `src/db/` (solo desde
  `infrastructure/`, como #3). Ninguna migración nueva en esta feature. →
  R3, R4, R6, R7, R13
- **Parser tolerante por campo con cadenas de fallback documentadas**:
  cada columna se resuelve con una cadena explícita (`EntryTimeEpoch →
  EntryTimeUtc → received_at`; `RealDate → AlertDate → received_at`;
  `Alert.DeviceId → DeviceId`; `Alert.ShipmentId → ShipmentId →
  Shipment.Id`); lo no mapeado va a `raw` y lo ausente queda `null`. Las
  fechas aceptan epoch ms/s, ISO con `Z`, con `+00:00`, sin zona (UTC) y
  fracciones largas; lo no parseable es `null` (o `received_at` para
  `entry_time`). → R3, R4, R5, R12
- **Incidencias dirigidas por el estado de `alerts`, sin reaperturas**:
  el sensor está cerrado si existe la fila `is_closed = true` de su
  `alert_id`; `opened_at` toma el `occurred_at` de la apertura (provisional
  del cierre si este llega antes, corregido al menor al llegar la apertura),
  `closed_at` toma el `occurred_at` del cierre y nunca se limpia; evento
  `opened` solo al crear la fila o al conocer tardíamente la apertura,
  `closed` solo en transición `closed_at null → fecha`; `status` nunca
  cambia por el worker (H1: la resolución es humana, #10). Esto hace
  idempotente cualquier reproceso y correcto cualquier orden de llegada. →
  R6, R7, R9
- **Fallos por fila, permanentes frente a transitorios**: cada fila se
  procesa en su propio `try/catch`; los fallos permanentes de validación
  (`unknown-shape`, falta de `DeviceId`/`AlertId`/`IsClosed`) van directos
  a `error` con `last_error` de motivo, y los transitorios (base de datos,
  inesperados) hacen `attempts + 1` y vuelven a `pending` salvo que
  alcancen `WORKER_MAX_ATTEMPTS` (defecto `5`), en cuyo caso también se
  aparcan en `error`. `last_error` es auditable por SQL (código corto, sin
  payload); no se define infraestructura de logs nueva (el ciclo devuelve
  `{claimed, done, errored}`). → R2–R4, R8, R11
- **Bucle de sondeo espejo del de recuperación de #3**: primer ciclo al
  arrancar (siempre habilitado: solo depende de `DATABASE_URL`;
  `WORKER_ENABLED`, por defecto `true`, permite apagarlo), luego cada
  `WORKER_POLL_INTERVAL_MS` (por defecto `5000`, ver decisión 1) con reloj
  inyectable para tests, parada limpia esperando el ciclo activo; `main.ts`
  lo compone y lo cierra junto al resto. Lote `WORKER_BATCH_SIZE` (por
  defecto `100`, ver decisión 2). Las cuatro variables van a
  `CONFIG_ENV_VARS`, `.env.example` y la tabla de
  [[../../docs/conventions|conventions]] (regla de AGENTS.md §4;
  lo hace el implementer). → R1, R11
- **Puertos exportables para reutilización de #7**: normalizador e
  `IncidentLifecycle` viven en `domain/` para que #7 los consuma al
  conciliar (alertas REST → mismas incidencias). Si #7 encola filas con
  `source = 'api'` de forma REST en vez de PascalCase, necesitará un
  adaptador de forma para el clasificador: trabajo futuro de #7, no de
  esta spec. → R13
- **Estrategia de test**: unitarios con puertos falsos y fixtures JSON
  fijas (parser, clasificación, reglas de incidencia, reintentos, bucle
  con reloj falso); integración contra Postgres de Compose con base
  scratch derivada de `DATABASE_URL` (patrón de #2: reclamar concurrente,
  upserts reales, venueo en mitad de lote, arranque con `processing`
  pendientes, ciclo completo). Nombres `R<n>` y `*.integration.test.ts`
  según [[../../docs/conventions|conventions]]. → todos

## Archivos afectados

- `apps/api/src/processing/domain/` — tipos (`NormalizedReading`,
  `NormalizedAlert`), puertos (`RawEventClaim`, `ReadingStore`,
  `AlertStore`) y errores con código (`WorkerError` con `reason`, sin
  payload). **domain**. → R1–R5, R8, R12
- `apps/api/src/processing/application/` — casos de uso `claim-batch`,
  `process-event` y `run-worker-cycle` (reclamar → clasificar → normalizar →
  upsert → marcar; el ciclo compone a los anteriores y cuenta
  `{claimed, done, errored}`). **application**. → R1–R5, R8, R9, R11
- `apps/api/src/processing/infrastructure/` — adaptador Drizzle (claim con
  `SKIP LOCKED`, upserts), parser tolerante de fechas y bucle de sondeo.
  **infrastructure**. → R1, R3–R5, R8, R10–R12
- `apps/api/src/incidents/domain/` — puerto `IncidentLifecycle`
  (`openFromAlert`, `closeFromAlert`) y `IncidentEventKind`
  (`opened`|`closed`). **domain**. → R6, R7
- `apps/api/src/incidents/application/` — caso de uso que aplica las
  reglas de transición sobre el puerto. **application**. → R6, R7, R9
- `apps/api/src/incidents/infrastructure/` — adaptador Drizzle (find-or-create
  por `alert_id` con el índice parcial, eventos condicionales).
  **infrastructure**. → R6, R7
- `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` —
  sección de worker (`WORKER_ENABLED` por defecto `true`,
  `WORKER_POLL_INTERVAL_MS`, `WORKER_BATCH_SIZE`,
  `WORKER_MAX_ATTEMPTS`) siguiendo el patrón de la sección de ingesta de
  #3. Configuración. → R1, R8, R11
- `apps/api/src/main.ts` — composición y arranque/parada del bucle (espejo
  de la recuperación de #3). Raíz de composición. → R10, R11
- `apps/api/src/processing/**/*.test.ts`,
  `apps/api/src/incidents/**/*.test.ts` — tests unitarios y de integración
  por requisito (`R<n>` en el `describe`). Tests. → todos

## Alternativas descartadas

- **Un solo módulo `processing/` con incidencias dentro**: contradice
  `files_affected` y mezcla dos responsabilidades (normalización vs ciclo
  de vida de incidencias) que #7/#10 también rozan; el puerto
  `IncidentLifecycle` deja sitio a #10 sin acoplarlo al parser.
- **Validación estricta del payload (Zod estricto o similar)**: rompería
  ante campos nuevos o variantes de #4; la referencia exige tolerancia
  ([[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]] y
  [[../../docs/tive/api|api]] § URL base y alcance).
- **Normalizar en la ruta de ingesta (#3)**: alargaría el `POST /webhooks/tive`
  y mezclaría recepción con interpretación; #3 ya decidió guardar crudo y
  responder pronto.
- **Borrado de filas crudas tras procesar**: la retención la decidirá una
  futura feature (decisión 10 de [[../data-model/requirements|data-model]]);
  el worker solo mueve estados.
- **Scheduler externo (cron del SO / pg_cron)**: acopla el despliegue y
  complica los tests; el bucle interno con reloj inyectado ya probó su
  valor en #3.
- **Reintento con backoff temporizado por fila**: el reintento es el propio
  sondeo (la fila vuelve a `pending` y se reclama en el siguiente ciclo);
  evita timers por fila y estados intermedios.
- **`status = 'resolved'` automático al cerrar la alerta**: la resolución
  es operativa y pertenece a #10 (decisión humana H1; ver [[../../docs/tive/api#Actualizar el estado de resolución|Referencia Tive — Actualizar el estado]]); el worker
  solo marca `closed_at`.
