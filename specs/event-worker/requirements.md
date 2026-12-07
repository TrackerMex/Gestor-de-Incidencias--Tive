---
feature: "event-worker"
status: draft        # draft | approved
tags: [harness, spec]
---

# Requisitos — [[event-worker]]

> Feature #6 · issue TIV-4 · prioridad P2.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]]
> para las reglas de arquitectura que la implementación debe respetar.
> Las referencias de Tive viven en [[../../docs/tive/webhook|webhook]] y
> [[../../docs/tive/api|api]]: lo que esas referencias marcan como duda va a
> § Preguntas abiertas (con propuesta por defecto), no a los requisitos.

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

- **R2**: WHEN el worker procese una fila reclamada, THE SYSTEM SHALL clasificarla como alerta si el payload contiene un objeto en `Alert`, como lectura si contiene `DeviceId` sin objeto `Alert`, y en cualquier otro caso marcarla `error` con `last_error` de forma (p. ej. `unknown-shape`, sin volcar el payload) sin escribir en `readings` ni `alerts`. [[../../docs/tive/webhook#Flujos y suscripción|Referencia Tive — Flujos y suscripción]] · [[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]]
- **R3**: WHEN la fila sea una lectura, THE SYSTEM SHALL insertarla en `readings` con `INSERT … ON CONFLICT (device_id, entry_time) DO NOTHING`, con `device_id` de `DeviceId` (ausente → `error` con código), `entry_time` de `EntryTimeEpoch` (milisegundos Unix) con fallback a `EntryTimeUtc` parseada y en última instancia a `received_at`, `shipment_id` de `ShipmentId` y en su defecto de `Shipment.Id` (ambos ausentes → `null`), `source` heredado de la fila cruda y este mapeo de telemetría: `Temperature.Celsius` → `temperature_celsius`, `Temperature.Fahrenheit` → `temperature_fahrenheit`, `Humidity.Percentage` → `humidity_percent`, `Pressure.Psi` → `pressure_psi`, `Light.Lux` → `light_lux`, `Battery.Percentage` → `battery_percent`, `Battery.IsCharging` → `is_charging`, `Location.Latitude` → `latitude`, `Location.Longitude` → `longitude`, `Location.FormattedAddress` → `location_address`, `Location.LocationMethod` → `location_method`. Todo lo demás (`Cellular`, `Accelerometer`, `Shock`, `Weather`, `ProbeTemperature`, `MinLight`, `MaxLight`, `Address`, `Accuracy`, contenedor, vía aérea) se ignora en columnas pero queda en `raw`. Faltantes → `null`; payload íntegro en `raw`. [[../../docs/tive/webhook#Campos de tracker y shipment|Referencia Tive — Campos de tracker y shipment]] · [[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]]
- **R4**: WHEN la fila sea una alerta, THE SYSTEM SHALL insertarla en `alerts` con `INSERT … ON CONFLICT (alert_id, is_closed) DO NOTHING`, con `alert_id` de `Alert.AlertId` (ausente → `error` con código), `is_closed` de `Alert.IsClosed` (ausente o no booleano → `error` con código, porque define la identidad de la fila), `device_id` de `Alert.DeviceId` y en su defecto de `DeviceId` (ambos ausentes → `error`), `shipment_id` de `Alert.ShipmentId` y en su defecto de `ShipmentId` y en última instancia de `Shipment.Id` (todos ausentes → `null`), `occurred_at` de `RealDate` con fallback a `AlertDate` y en última instancia a `received_at`, `alert_type` de `Alert.AlertType` y en su defecto del `AlertType` de nivel superior, `source` heredado de la fila cruda y payload íntegro en `raw`. WHEN lleguen apertura y cierre (mismo `alert_id`, distinto `is_closed`), THEN quedarán dos filas; WHEN llegue dos veces la misma fase, THEN quedará una sola fila. [[../../docs/tive/webhook#Campos de alert|Referencia Tive — Campos de alert]] · [[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]]
- **R5**: WHEN el worker interprete fechas, THE SYSTEM SHALL aceptar enteros de 13 dígitos como milisegundos Unix (y de 10 dígitos como segundos), strings ISO-8601 con `Z`, con `+00:00`, sin sufijo de zona (asumiendo UTC) y con fracciones de hasta 7 decimales, incluidas las fechas extremas documentadas (`0001-01-01T00:00:00`, `1970-01-01T00:00:00Z`); un valor no parseable resultará en `null` donde la columna lo permite, y para `entry_time` (NOT NULL) se usará `received_at`. [[../../docs/tive/webhook#Fechas|Referencia Tive — Fechas]] · [[../../docs/tive/api#Fechas de la API|Referencia Tive — Fechas]]

### Incidencias

- **R6**: WHEN procese una alerta de apertura (`is_closed = false`) cuyo `alert_id` no tenga incidencia, THE SYSTEM SHALL crear una fila en `incidents` con `status = 'open'` y una fila en `incident_events` con `kind = 'opened'` y `detail = {alert_id, is_closed, source}`; WHEN reprocese la misma apertura, THEN no creará filas nuevas (el evento solo se registra al crear la incidencia). Verificable con tests de integración de apertura, reapertura tras cierre y reproceso idempotente.
- **R7**: WHEN procese una alerta de cierre (`is_closed = true`) cuya incidencia exista con `closed_at` nulo, THE SYSTEM SHALL fijar `closed_at` y añadir un evento `kind = 'closed'` (con el mismo `detail`), manteniendo `status` intacto (la resolución es operativa y pertenece a #10); WHEN el cierre llegue antes que la apertura, THEN creará igualmente la incidencia (`status = 'open'`) con eventos `opened` y `closed` en ese orden de registro, y la apertura tardía limpiará `closed_at` y añadirá un evento `reopened`; WHEN reprocese un cierre ya aplicado, THEN no habrá cambios. Verificable con tests de integración en orden normal, invertido y reprocesado.

### Robustez del ciclo

- **R8**: WHEN el procesamiento de una fila termine sin errores, THE SYSTEM SHALL marcarla `done`; IF falle (excepción, forma desconocida o validación), THEN incrementará `attempts` y la dejará en `pending` mientras `attempts` sea menor que `WORKER_MAX_ATTEMPTS` (por defecto `5`), o la aparcará en `error` con `last_error` de motivo (código corto, nunca el payload) en caso contrario. Un evento venenoso no abortará el lote ni el ciclo. Verificable con tests de integración (veneno en mitad del lote, transición a `error` al superar el umbral, `last_error` sin el payload).
- **R9**: WHEN se procesen dos veces las mismas filas (simulando una caída antes de marcar `done`), THE SYSTEM SHALL no duplicar nada en `readings`, `alerts`, `incidents` ni `incident_events` (upserts por clave natural y eventos solo en transición). Verificable con un test de integración que ejecuta el ciclo dos veces sobre las mismas filas y compara conteos.
- **R10**: WHEN el worker arranque con filas en `processing` (de una ejecución interrumpida), THE SYSTEM SHALL devolverlas a `pending` antes del primer ciclo, conservando `attempts`. Verificable con un test de integración que deja filas en `processing` y arranca el worker.
- **R11**: WHEN el worker ejecute un ciclo, THE SYSTEM SHALL procesar como máximo `WORKER_BATCH_SIZE` filas pendientes en orden FIFO y devolver `{claimed, done, errored}`; y WHILE esté habilitado, THE SYSTEM SHALL ejecutar un ciclo al arrancar y después cada `WORKER_POLL_INTERVAL_MS` milisegundos (por defecto `5000`) hasta recibir la señal de parada, terminando el ciclo activo de forma limpia. Verificable con tests de integración del conteo y del bucle con reloj falso (patrón del bucle de recuperación de #3).

### Capas y esquema

- **R12**: THE SYSTEM SHALL ignorar en columnas toda clave no mapeada en R3/R4 (incluidos bloques de contenedor o vía aérea aún no documentados) y exponer los campos mapeados ausentes como `null`, conservando el payload equivalente (`deep-equal`, no necesariamente byte-idéntico) en `readings.raw` / `alerts.raw`. Verificable con tests que insertan claves desconocidas y `null`s y comprueban columnas y `raw`.
- **R13**: THE SYSTEM SHALL organizar el worker en `apps/api/src/processing/` (reclamación, clasificación, normalización y upserts) y `apps/api/src/incidents/` (apertura y actualización de incidencias), cada uno con `domain/`, `application/` e `infrastructure/` según [[../../docs/architecture|architecture]], sin imports prohibidos (`hono`, `pg`, `infrastructure` ajena) en `domain/` ni `application/`. No requiere cambios de esquema: todas las columnas, checks e índices ya existen en #2 (si una feature futura los necesitara, los añadiría con su propia migración, según [[../data-model/design|data-model]]). Verificable con un test de presencia y aislamiento por módulo (estilo `architecture.test.ts` de #1) más el test de arquitectura existente.

## Fuera de alcance

- Llamadas a la API REST de Tive, conciliación, checkpoints y huecos (features #5 ya hecha como cliente, #7 `reconciliation` y #8 `gap-detection` la consumen).
- Actualización del estado de resolución en Tive (`PUT …/status`, feature #10); el worker nunca llama a Tive.
- Endpoint HTTP del webhook, firma y respaldo en disco (feature #3).
- Semillas, purga o retención de `tive_events_raw` (futura feature; sin purga, según [[../data-model/requirements|data-model]] decisión 10).
- Tablas maestras de envíos o dispositivos, permisos, sesiones y tablero (features #9 `auth-roles` y #11 `web-dashboard`).
- Coordinación entre varias réplicas del worker (una sola instancia; `SKIP LOCKED` hace seguros los ciclos solapados, pero solo corre un bucle).
- Reprocesado de filas ya marcadas `done` (el worker solo toma `pending`; las filas en `error` se reencolan manualmente a `pending`).

## Preguntas abiertas

> Cada pregunta lleva la propuesta por defecto. El humano confirma o cambia
> al aprobar; lo confirmado pasa a "Decisiones tomadas" (estilo #2).

1. **Disparo del worker: ¿bucle propio en `main.ts` o invocación externa?** Propuesta por defecto: bucle propio como el de recuperación de #3 (un ciclo al arrancar y luego cada `WORKER_POLL_INTERVAL_MS`, por defecto `5000` ms; termina el ciclo activo ante SIGTERM/SIGINT).
2. **¿Tamaño de lote por defecto?** Propuesta por defecto: `WORKER_BATCH_SIZE = 100` filas por ciclo, configurable por entorno.
3. **¿Intentos antes de aparcar en `error`?** Propuesta por defecto: `WORKER_MAX_ATTEMPTS = 5`, configurable por entorno; al superarlo, `status = 'error'` con `last_error` de motivo.
4. **¿Un payload de alerta genera también una fila en `readings`?** Propuesta por defecto: no; el payload con objeto `Alert` produce solo la fila en `alerts` y su telemetría queda en `alerts.raw`. Evita doble conteo y respeta la clasificación por flujos de [[../../docs/tive/webhook#Flujos y suscripción|Referencia Tive — Flujos y suscripción]]. #4 puede revisarlo con muestras reales.
5. **¿Payload con forma desconocida: `error` o `done` silencioso?** Propuesta por defecto: `error` con `last_error` de motivo (visible y revisable), nunca `done` silencioso; la duda sobre contenedor/vía aérea la resuelve #4.
6. **¿Identidad del envío (`ShipmentId` vs `Shipment.Id` vs `PublicShipmentId`)?** Propuesta por defecto: `ShipmentId` de nivel superior, luego `Shipment.Id`; se ignora `PublicShipmentId`. Pendiente de #4 (ver [[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]]).
7. **¿Equivale `Alert.AlertId` del webhook al `alertId` de la REST?** Sin decisión nueva: vale lo acordado en [[../data-model/requirements|data-model]] decisión 7 (mismo ID hasta que #4 lo confirme; si difiere, #7 añade `api_alert_id`).
8. **¿El cierre de alerta resuelve la incidencia (`status = 'resolved'`)?** Propuesta por defecto: no; el cierre solo fija `closed_at` y registra el evento. Resolver es una decisión operativa de #10 (ver [[../../docs/tive/api#Actualizar el estado de resolución|Referencia Tive — Actualizar el estado]]).
9. **¿Zona horaria de fechas sin sufijo?** Propuesta por defecto: UTC (coherente con que Tive emite en UTC según [[../../docs/tive/webhook#Fechas|Referencia Tive — Fechas]]).
10. **¿`EntryTimeEpoch` de 10 dígitos (segundos)?** Propuesta por defecto: el parser acepta 13 dígitos como ms y 10 dígitos como segundos (convirtiendo a ms), en línea con [[../data-model/requirements|data-model]] decisión 15 y [[../../docs/tive/api#Fechas de la API|Referencia Tive — Fechas]].

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
