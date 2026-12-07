---
feature: "event-worker"
status: approved        # draft | approved
tags: [harness, spec]
---

# Requisitos — [[event-worker]]

> Feature #6 · issue TIV-4 · prioridad P2.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]]
> para las reglas de arquitectura que la implementación debe respetar.
> Las referencias de Tive viven en [[../../docs/tive/webhook|webhook]] y
> [[../../docs/tive/api|api]]: lo que esas referencias marcan como duda quedó
> resuelto en § Decisiones tomadas (revisión cruzada #6/#9/#11, aprobada
> 2026-12-07), no en los requisitos.

La API ya recibe entregas en `tive_events_raw` (#3) con el contrato de #2 (`receipt_id`, `received_at`, `payload`, `source`, estados `pending`/`processing`/`done`/`error`). Este worker las normaliza a `readings` y `alerts` y abre o actualiza `incidents`. Respeta el dedupe de [[../data-model/requirements|data-model]] (decisiones 2 y 16): lecturas por (`device_id`, `entry_time`), alertas por (`alert_id`, `is_closed`), una incidencia por `alert_id`.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Procesar el mismo evento dos veces no duplica nada | R8, R9 |
| Eventos fuera de orden quedan correctos | R4, R7, R9 |
| Una alerta nueva abre incidencia y su cierre la marca | R6, R7 |
| Campos desconocidos se ignoran y faltantes quedan en null | R3, R4, R12 |

## Requisitos funcionales

### Reclamación de la cola

- **R1**: WHEN haya filas con `status = 'pending'` en `tive_events_raw`, THE SYSTEM SHALL reclamar hasta `WORKER_BATCH_SIZE` filas (por defecto `100`) en orden FIFO por `id` con `SELECT … FOR UPDATE SKIP LOCKED` dentro de una transacción, marcándolas `processing`, sin tomar filas ya reclamadas por otro consumidor. Verificable con un test de integración que inserta N filas y comprueba que dos reclamaciones concurrentes devuelven conjuntos disjuntos en orden de `id`.

### Clasificación y normalización

- **R2**: WHEN el worker procese una fila reclamada, THE SYSTEM SHALL clasificarla como alerta si el payload contiene un objeto en `Alert`, como lectura si contiene `DeviceId` sin objeto `Alert`, y en cualquier otro caso marcarla `error` de forma permanente con `last_error = 'unknown-shape'` (sin volcar el payload, sin reintentos) sin escribir en `readings` ni `alerts`. [[../../docs/tive/webhook#Flujos y suscripción|Referencia Tive — Flujos y suscripción]] · [[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]]
- **R3**: WHEN la fila sea una lectura, THE SYSTEM SHALL insertarla en `readings` con `INSERT … ON CONFLICT (device_id, entry_time) DO NOTHING`, con `device_id` de `DeviceId` (ausente → `error` permanente con código), `entry_time` de `EntryTimeEpoch` (milisegundos Unix) con fallback a `EntryTimeUtc` parseada y en última instancia a `received_at`, `shipment_id` de `ShipmentId` y en su defecto de `Shipment.Id` (ambos ausentes → `null`), `source` heredado de la fila cruda y este mapeo de telemetría: `Temperature.Celsius` → `temperature_celsius`, `Temperature.Fahrenheit` → `temperature_fahrenheit`, `Humidity.Percentage` → `humidity_percent`, `Pressure.Psi` → `pressure_psi`, `Light.Lux` → `light_lux`, `Battery.Percentage` → `battery_percent`, `Battery.IsCharging` → `is_charging`, `Location.Latitude` → `latitude`, `Location.Longitude` → `longitude`, `Location.FormattedAddress` → `location_address`, `Location.LocationMethod` → `location_method`. Todo lo demás (`Cellular`, `Accelerometer`, `Shock`, `Weather`, `ProbeTemperature`, `MinLight`, `MaxLight`, `Address`, `Accuracy`, contenedor, vía aérea) se ignora en columnas pero queda en `raw`. Faltantes → `null`; payload equivalente (`deep-equal`) en `raw`. [[../../docs/tive/webhook#Campos de tracker y shipment|Referencia Tive — Campos de tracker y shipment]] · [[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]]
- **R4**: WHEN la fila sea una alerta, THE SYSTEM SHALL insertarla en `alerts` con `INSERT … ON CONFLICT (alert_id, is_closed) DO NOTHING`, con `alert_id` de `Alert.AlertId` (ausente → `error` permanente con código), `is_closed` de `Alert.IsClosed` (ausente o no booleano → `error` permanente con código, porque define la identidad de la fila), `device_id` de `Alert.DeviceId` y en su defecto de `DeviceId` (ambos ausentes → `error` permanente), `shipment_id` de `Alert.ShipmentId` y en su defecto de `ShipmentId` y en última instancia de `Shipment.Id` (todos ausentes → `null`), `occurred_at` de `RealDate` con fallback a `AlertDate` y en última instancia a `received_at`, `alert_type` de `Alert.AlertType` y en su defecto del `AlertType` de nivel superior, `source` heredado de la fila cruda y payload equivalente en `raw`. WHEN lleguen apertura y cierre (mismo `alert_id`, distinto `is_closed`), THEN quedarán dos filas; WHEN llegue dos veces la misma fase, THEN quedará una sola fila. [[../../docs/tive/webhook#Campos de alert|Referencia Tive — Campos de alert]] · [[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]]
- **R5**: WHEN el worker interprete fechas, THE SYSTEM SHALL aceptar enteros de 13 dígitos como milisegundos Unix y de 10 dígitos como segundos, strings ISO-8601 con `Z`, con `+00:00`, sin sufijo de zona (asumiendo UTC) y con fracciones de hasta 7 decimales, incluidas las fechas extremas documentadas (`0001-01-01T00:00:00`, `1970-01-01T00:00:00Z`); un valor no parseable resultará en `null` donde la columna lo permite, y para `entry_time` (NOT NULL) se usará `received_at`. [[../../docs/tive/webhook#Fechas|Referencia Tive — Fechas]] · [[../../docs/tive/api#Fechas de la API|Referencia Tive — Fechas]]

### Incidencias

- **R6**: WHEN procese una notificación de apertura (`is_closed = false`), THE SYSTEM SHALL ejecutar la lógica de incidencia aunque el upsert de la alerta no haya insertado nada (duplicado): si no existe incidencia para su `alert_id`, la creará con `status = 'open'`, `opened_at` igual al `occurred_at` de la apertura y un evento `kind = 'opened'` con `detail = {alert_id, is_closed, source}`; si ya existe, corregirá `opened_at` al menor entre su valor y el `occurred_at` de la apertura y solo añadirá el evento `opened` si la incidencia aún no tiene ninguno; y nunca modificará `closed_at`. Verificable con tests de integración de apertura, apertura tardía tras cierre y reproceso idempotente.
- **R7**: WHEN procese una notificación de cierre (`is_closed = true`), THE SYSTEM SHALL ejecutar la lógica de incidencia aunque el upsert no haya insertado nada: si no existe incidencia para su `alert_id`, la creará con `status = 'open'` y `opened_at` igual al `occurred_at` del cierre (provisional, se corrige según R6); si su `closed_at` es nulo, lo fijará al `occurred_at` del cierre y añadirá un evento `kind = 'closed'` con el mismo `detail`; y en ningún caso modificará `status` (el cierre del sensor no resuelve la incidencia: la resolución es una acción humana de #10 y la lista mostrará «Abierta · condición cerrada» cuando `closed_at` no sea nulo, según la decisión humana H1). `incident_events.occurred_at` tomará siempre el `occurred_at` de la alerta que provoca el evento. WHEN reprocese un cierre ya aplicado, THEN no habrá cambios. Verificable con tests de integración en orden normal, invertido y reprocesado.

### Robustez del ciclo

- **R8**: WHEN el procesamiento de una fila termine sin errores, THE SYSTEM SHALL marcarla `done`; IF falle por una excepción de base de datos o un error inesperado (fallo transitorio), THEN incrementará `attempts` y la dejará en `pending` mientras `attempts` sea menor que `WORKER_MAX_ATTEMPTS` (por defecto `5`), o la aparcará en `error` con `last_error` de motivo (código corto, nunca el payload) en caso contrario —este reintento con `pending` es el reencolado `error → pending` de la decisión 14 de [[../data-model/requirements|data-model]]—. Los fallos permanentes de validación (forma desconocida de R2; `DeviceId`, `AlertId` o `IsClosed` ausentes o inválidos de R3/R4) irán directos a `error` con su código, sin reintentos. Un evento venenoso no abortará el lote ni el ciclo. Verificable con tests de integración (veneno en mitad del lote, transición a `error` al superar el umbral, `last_error` sin el payload).
- **R9**: WHEN se procesen dos veces las mismas filas (simulando una caída antes de marcar `done`), THE SYSTEM SHALL no duplicar nada en `readings`, `alerts`, `incidents` ni `incident_events` (upserts por clave natural y eventos solo en transición o creación). Verificable con un test de integración que ejecuta el ciclo dos veces sobre las mismas filas y compara conteos.
- **R10**: WHEN el worker arranque con filas en `processing` (de una ejecución interrumpida), THE SYSTEM SHALL devolverlas a `pending` antes del primer ciclo, conservando `attempts`. Verificable con un test de integración que deja filas en `processing` y arranca el worker.
- **R11**: WHEN el worker ejecute un ciclo, THE SYSTEM SHALL procesar como máximo `WORKER_BATCH_SIZE` filas pendientes en orden FIFO, confirmando cada fila en su propia transacción, y devolver `{claimed, done, errored}`; y WHILE esté habilitado, THE SYSTEM SHALL ejecutar un ciclo al arrancar y después cada `WORKER_POLL_INTERVAL_MS` milisegundos (por defecto `5000`) hasta recibir la señal de parada, terminando el ciclo activo de forma limpia. El worker está siempre habilitado al arrancar la API (solo depende de `DATABASE_URL`); `WORKER_ENABLED` (por defecto `true`) permite apagarlo. Verificable con tests de integración del conteo y del bucle con reloj falso (patrón del bucle de recuperación de #3).

### Capas y esquema

- **R12**: THE SYSTEM SHALL ignorar en columnas toda clave no mapeada en R3/R4 (incluidos bloques de contenedor o vía aérea aún no documentados) y exponer los campos mapeados ausentes como `null`, conservando el payload equivalente (`deep-equal`, no necesariamente byte-idéntico) en `readings.raw` / `alerts.raw`. Verificable con tests que insertan claves desconocidas y `null`s y comprueban columnas y `raw`.
- **R13**: THE SYSTEM SHALL organizar el worker en `apps/api/src/processing/` (reclamación, clasificación, normalización y upserts) y `apps/api/src/incidents/` (apertura y actualización de incidencias), cada uno con `domain/`, `application/` e `infrastructure/` según [[../../docs/architecture|architecture]], con los puertos (`ReadingStore`, `AlertStore`, `IncidentLifecycle`, normalizador) en `domain/` para que #7 pueda reutilizarlos, y sin imports prohibidos (`hono`, `pg`, `infrastructure` ajena) en `domain/` ni `application/`. No requiere cambios de esquema: todas las columnas, checks e índices ya existen en #2 (si una feature futura los necesitara, los añadiría con su propia migración). Verificable con un test de presencia y aislamiento por módulo (estilo `architecture.test.ts` de #1) más el test de arquitectura existente.

## Fuera de alcance

- Llamadas a la API REST de Tive, conciliación, checkpoints y huecos (features #5 ya hecha como cliente, #7 `reconciliation` y #8 `gap-detection` la consumen; #7 reutilizará el normalizador y `IncidentLifecycle` de esta feature).
- Actualización del estado de resolución en Tive (`PUT …/status`, feature #10); el worker nunca llama a Tive. La resolución de incidencias es una acción humana de #10.
- Endpoint HTTP del webhook, firma y respaldo en disco (feature #3).
- Semillas, purga o retención de `tive_events_raw` (futura feature; sin purga, según [[../data-model/requirements|data-model]] decisión 10). Las filas en `error` definitivo solo se reencolan a `pending` manualmente.
- Tablas maestras de envíos o dispositivos, permisos, sesiones, auditoría persistente y tablero (features #9 `auth-roles` —incluida su tabla `audit_log` con migración propia— y #11 `web-dashboard`).
- Coordinación entre varias réplicas del worker (una sola instancia; `SKIP LOCKED` hace seguros los ciclos solapados, pero solo corre un bucle).
- Reprocesado de filas ya marcadas `done` (el worker solo toma `pending`).

## Decisiones tomadas (2026-12-07)

> Resuelven las preguntas originales según la revisión cruzada #6/#9/#11
> (propuestas por defecto de su § 4) o la decisión humana vinculante H1.
> Las dudas que solo #4 puede confirmar quedan aisladas tras el parser
> tolerante o la interfaz opaca indicadas.

1. **Disparo y habilitado.** Bucle propio en `main.ts` como la recuperación de #3: un ciclo al arrancar y luego cada `WORKER_POLL_INTERVAL_MS` (por defecto `5000` ms), terminando el ciclo activo ante SIGTERM/SIGINT. Siempre habilitado al arrancar (solo depende de `DATABASE_URL`); `WORKER_ENABLED` (por defecto `true`) permite apagarlo.
2. **Lote e intentos.** `WORKER_BATCH_SIZE = 100` filas por ciclo y `WORKER_MAX_ATTEMPTS = 5` reintentos, ambos configurables por entorno (los documenta el implementer en `docs/conventions.md` y `.env.example`, regla de AGENTS.md §4).
3. **Alerta con telemetría.** Un payload con objeto `Alert` produce solo la fila en `alerts`; su telemetría queda en `alerts.raw`. Sin doble conteo; #4 puede revisarlo con muestras reales.
4. **Forma desconocida.** `error` directo con código (`unknown-shape`), sin reintentos: es un error permanente y aparcarlo visible permite revisarlo. La duda sobre contenedor/vía aérea la resuelve #4.
5. **Identidad del envío.** `ShipmentId` de nivel superior, luego `Shipment.Id`; se ignora `PublicShipmentId`. Pendiente de #4. #11 filtra por `device_id` y solo exige igualdad de envío cuando ambos lados no son null.
6. **Equivalencia `Alert.AlertId` ↔ `alertId` REST.** Sin decisión nueva: vale lo acordado en [[../data-model/requirements|data-model]] decisión 7 (mismo ID hasta que #4 lo confirme; si difiere, #7 añade `api_alert_id`).
7. **El cierre no resuelve (H1, vinculante).** El worker solo fija `closed_at` y registra el evento; la resolución es una acción humana de #10 y la lista mostrará «Abierta · condición cerrada» cuando `closed_at` no sea nulo (#11).
8. **Zona horaria sin sufijo.** UTC, coherente con que Tive emite en UTC ([[../../docs/tive/webhook#Fechas|Referencia Tive — Fechas]]).
9. **Epoch de 10 dígitos.** Se interpretan como segundos (conversión a ms), en línea con [[../data-model/requirements|data-model]] decisión 15 y [[../../docs/tive/api#Fechas de la API|Referencia Tive — Fechas]].
10. **Semántica fuera de orden.** El estado del sensor se deriva del conjunto de filas de `alerts`: una apertura tardía nunca limpia `closed_at` ni reabre; sin evento `reopened`. La lógica de incidencia corre en cada notificación procesada aunque su upsert sea duplicado.
11. **Valores temporales.** `opened_at` toma el `occurred_at` de la apertura (provisional del cierre si este llega antes, corregido al menor al llegar la apertura); `closed_at` toma el `occurred_at` del cierre; `incident_events.occurred_at` toma el `occurred_at` de la alerta que provoca el evento.
12. **Permanentes frente a transitorios.** Permanentes (`unknown-shape`, falta de `DeviceId`/`AlertId`/`IsClosed`) van directos a `error`; transitorios (base de datos, inesperados) siguen la política de reintentos de R8.
13. **Reutilización por #7.** Los puertos del normalizador y `IncidentLifecycle` quedan en `domain/` exportables; si #7 encola filas REST con `source = 'api'`, necesitará un adaptador para la forma REST del clasificador (trabajo futuro de #7, no de esta spec).
14. **Transacciones por fila.** Cada fila se confirma en su propia transacción (recomendación de la revisión: un lote produce una sola notificación SSE si #11 agrupa, y un fallo no revierte el lote).
15. **Decisión 14 de #2.** Se cumple con R8 (mientras `attempts` < máximo, la fila vuelve a `pending`); el reencolado manual solo aplica al `error` definitivo.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-07) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
