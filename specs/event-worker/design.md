---
feature: "event-worker"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[event-worker]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Las decisiones marcadas "(propuesta)" dependen de § Preguntas abiertas de
> [[requirements]].

## Decisiones técnicas

- **Dos módulos, `processing/` e `incidents/`** (según `files_affected` de la
  feature): `processing/` reclama, clasifica, normaliza y hace upsert en
  `readings`/`alerts`; `incidents/` expone el puerto de ciclo de vida
  (`openFromAlert`, `closeFromAlert`) que `processing` consume. Cada módulo
  con `domain/` (tipos y puertos puros), `application/` (casos de uso que
  solo conocen puertos) e `infrastructure/` (adaptador Drizzle sobre el
  esquema de #2 y bucle de sondeo). Sin `application/` huérfana: los casos de
  uso viven donde se ejecutan. → R1–R13
- **Reclamación con `SELECT … FOR UPDATE SKIP LOCKED` en transacción**
  (`ORDER BY id ASC LIMIT batch`, `status: pending → processing` en el
  mismo commit): dos consumidores concurrentes nunca toman la misma fila y
  el orden es FIFO. Al arrancar, las filas en `processing` vuelven a
  `pending` (eran de una ejecución interrumpida; el apagado limpio termina
  el ciclo activo, como el bucle de recuperación de #3). → R1, R10, R11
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
- **Incidencias dirigidas por transiciones, no por notificaciones**:
  evento `opened` solo al crear la fila, `closed` solo en transición
  `closed_at null → fecha`, `reopened` solo en transición inversa; `status`
  nunca cambia por el worker (la resolución es de #10). Esto hace
  idempotente cualquier reproceso y correcto cualquier orden de llegada. →
  R6, R7, R9
- **Fallos por fila, nunca por lote**: cada fila se procesa en su propio
  `try/catch`; `attempts + 1` y a `pending`, o a `error` con `last_error`
  de motivo (código corto, sin payload) al superar `WORKER_MAX_ATTEMPTS`.
  `last_error` es auditable por SQL; no se define infraestructura de logs
  nueva (el ciclo devuelve `{claimed, done, errored}`). → R8, R11
- **Bucle de sondeo espejo del de recuperación de #3**: primer ciclo al
  arrancar, luego cada `WORKER_POLL_INTERVAL_MS` (propuesta: `5000`, ver pregunta 1) con reloj inyectable para tests,
  parada limpia esperando el ciclo activo; `main.ts` lo compone y lo cierra
  junto al resto. Lote `WORKER_BATCH_SIZE` (propuesta: `100`, ver pregunta
  2). Las tres variables van a `CONFIG_ENV_VARS`, `.env.example` y la
  tabla de [[../../docs/conventions|conventions]] (regla de AGENTS.md §4;
  lo hace el implementer). → R11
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
- `apps/api/src/processing/application/` — casos de uso `claim-batch` y
  `process-event` (clasificar → normalizar → upsert → marcar). **application**.
  → R1–R5, R8, R9
- `apps/api/src/processing/infrastructure/` — adaptador Drizzle (claim con
  `SKIP LOCKED`, upserts), parser tolerante de fechas y bucle de sondeo.
  **infrastructure**. → R1, R3–R5, R8, R10–R12
- `apps/api/src/incidents/domain/` — puerto `IncidentLifecycle`
  (`openFromAlert`, `closeFromAlert`) e `IncidentEventKind`
  (`opened`|`closed`|`reopened`). **domain**. → R6, R7
- `apps/api/src/incidents/application/` — caso de uso que aplica las
  reglas de transición sobre el puerto. **application**. → R6, R7, R9
- `apps/api/src/incidents/infrastructure/` — adaptador Drizzle (find-or-create
  por `alert_id` con el índice parcial, eventos condicionales).
  **infrastructure**. → R6, R7
- `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` —
  sección de worker (`WORKER_POLL_INTERVAL_MS`, `WORKER_BATCH_SIZE`,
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
  es operativa y pertenece a #10 (ver [[../../docs/tive/api#Actualizar el estado de resolución|Referencia Tive — Actualizar el estado]]); el worker
  solo marca `closed_at`.
