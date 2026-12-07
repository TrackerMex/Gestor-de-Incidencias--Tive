---
feature: "data-model"
status: approved        # draft | approved
tags: [harness, spec]
---

# Requisitos — [[data-model]]

> Feature #2 · issue TIV-2 · prioridad P1.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]]
> para las reglas de arquitectura que la implementación debe respetar.
> Las referencias de Tive viven en [[../../docs/tive/webhook|webhook]] y
> [[../../docs/tive/api|api]]: lo que esas referencias marcan como duda queda
> aislado tras interfaces o parsers tolerantes (ver § Decisiones tomadas),
> no en los requisitos.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Migraciones versionadas crean todas las tablas desde una base vacía | R1, R2, R3 |
| Lecturas únicas por (device_id, entry_time) y alertas únicas por alert_id | R6, R7 |
| Índices por device_id, shipment_id y fecha | R11 |
| Escrituras idempotentes con INSERT ... ON CONFLICT | R4, R6, R7 |

Consumidores futuros que condicionan el modelo (sin implementarse aquí):
#3 `webhook-receiver` (escribe `tive_events_raw`), #6 `event-worker`
(normaliza a readings/alerts e incidencias), #7 `reconciliation`
(upsert con `source=api`, checkpoints), #9 `auth-roles` (roles y auditoría),
#10 `alert-status-sync` (estado de alerta en Tive).

## Requisitos funcionales

### Migraciones versionadas (Drizzle)

- **R1**: WHEN se ejecuta el comando de migración del proyecto
  (`db:migrate` en `apps/api`) contra una base Postgres vacía, THE SYSTEM
  SHALL crear las 7 tablas (`tive_events_raw`, `readings`, `alerts`,
  `incidents`, `incident_events`, `users`, `sync_checkpoints`) con sus
  columnas, constraints e índices, y terminar con exit code 0. Verificable
  con un test de integración que migra una base scratch vacía y comprueba
  las tablas en `pg_tables`.
- **R2**: THE SYSTEM SHALL versionar las migraciones como archivos SQL en
  `apps/api/drizzle/`, generados desde el esquema Drizzle, con un diario
  íntegro: cada entrada del diario SHALL tener su archivo SQL y cada archivo
  SQL SHALL estar referenciado por el diario. Verificable con un test
  unitario (sin base de datos) que recorre el diario y los archivos.
- **R3**: WHEN se ejecuta el comando de migración dos veces seguidas sobre
  la misma base, THE SYSTEM SHALL terminar con exit code 0 la segunda vez
  sin cambiar el esquema (migraciones idempotentes y reejecutables).
  Verificable con un test de integración que migra, registra el esquema y
  vuelve a migrar.

### Cola cruda (`tive_events_raw`)

> Sirve al flujo de #3 (guardar el payload crudo y responder 200) y al de
> #6 (tomar pendientes con `FOR UPDATE SKIP LOCKED`). Tive envía al menos
> una vez y puede duplicar o desordenar (ver
> [[../../docs/tive/webhook|webhook]] § Entrega, orden y reintentos).

- **R4**: THE SYSTEM SHALL crear `tive_events_raw` con `id` bigserial clave
  primaria (orden interno de la cola), `receipt_id` uuid `NOT NULL UNIQUE`
  sin valor por defecto (lo genera la API con `crypto.randomUUID()`; es la
  clave de idempotencia de la reinyección de #3: reescribir la misma
  recepción usa `INSERT ... ON CONFLICT (receipt_id) DO NOTHING`),
  `received_at` timestamptz con defecto `now()` (respaldo: #3 escribe
  explícitamente la hora original en ambas rutas, normal y reinyectada),
  `source` texto `NOT NULL` con defecto `'webhook'` que solo acepta
  `webhook` o `api` (ver #7), `status` texto con defecto `pending` que solo
  acepta `pending`, `processing`, `done` o `error`, `attempts` entero con
  defecto 0, `last_error` texto anulable y `payload` jsonb `NOT NULL`.
  Verificable insertando una fila mínima (`receipt_id` + `payload`) y
  comprobando los defectos, con una doble inserción del mismo `receipt_id`
  (una sola fila), y recorriendo el ciclo `pending → processing → done` y
  el reencolado `error → pending` (reintentos del worker de #6).
- **R5**: WHEN se inserta en `tive_events_raw` un payload con campos
  desconocidos o anidados no previstos en la referencia (ver
  [[../../docs/tive/webhook|webhook]] §§ Campos de tracker y shipment,
  Campos de alert), THE SYSTEM SHALL guardarlo sin rechazarlo ni validarlo
  a nivel de base de datos. Verificable con un test de integración que
  inserta un JSON con claves desconocidas y lo recupera íntegro.

### Tablas normalizadas

- **R6**: THE SYSTEM SHALL crear `readings` con `device_id` texto `NOT
  NULL`, `entry_time` timestamptz `NOT NULL` (milisegundos Unix de
  `EntryTimeEpoch` según [[../../docs/tive/webhook|webhook]] § Fechas),
  restricción única sobre (`device_id`, `entry_time`), `shipment_id` texto
  anulable (sin FK: no hay tabla de envíos en esta feature, ver
  § Decisiones tomadas, punto 3), `source` texto `NOT NULL` (`webhook` o
  `api`, ver #7), columnas
  telemétricas anulables (`temperature_celsius`, `temperature_fahrenheit`,
  `humidity_percent`, `pressure_psi`, `light_lux`, `battery_percent`,
  `is_charging`, `latitude`, `longitude`, `location_address`,
  `location_method`) y `raw` jsonb `NOT NULL` con defecto `'{}'`. WHEN se
  inserta dos veces la misma (`device_id`, `entry_time`) con `INSERT ...
  ON CONFLICT DO NOTHING`, THEN THE SYSTEM SHALL conservar una sola fila y
  la segunda inserción SHALL devolver 0 filas afectadas. Verificable con un
  test de integración de doble inserción.
- **R7**: THE SYSTEM SHALL crear `alerts` con `alert_id` texto `NOT NULL`,
  `is_closed` booleano `NOT NULL` y restricción única sobre (`alert_id`,
  `is_closed`); además `device_id` texto `NOT NULL`, `shipment_id` texto
  anulable, `occurred_at` timestamptz anulable, `source` texto `NOT NULL`
  (`webhook` o `api`), `alert_type` texto anulable y `raw` jsonb `NOT NULL`
  con defecto `'{}'`. Nota sobre el criterio "alertas únicas por
  alert_id" de `feature_list.json` (pendiente de corrección por el leader
  para que no contradiga esta spec): la referencia confirma que apertura y
  cierre comparten `AlertId` y se distinguen por `IsClosed` (ver
  [[../../docs/tive/webhook|webhook]] §§ Flujos y suscripción, Campos de
  alert), y #6 deduplica por `AlertId+IsClosed`; por eso la unicidad incluye
  `is_closed`. Nota para #7: la REST no expone un booleano `IsClosed`, sino
  `reasons` con `Created`, `Latest` y `Closed` (ver
  [[../../docs/tive/api|api]] § Consultar alertas); #7 deriva `is_closed` de
  si `reasons` contiene `Closed` y, si no puede derivarlo, añade columnas con
  su propia migración. WHEN llega dos veces la misma fase con `INSERT ...
  ON CONFLICT DO NOTHING` (mismo `alert_id` e `is_closed`), THEN una sola
  fila y 0 filas afectadas; WHEN llegan apertura y cierre (mismo `alert_id`,
  distinto `is_closed`), THEN dos filas. Verificable con tests de
  integración.
- **R8**: THE SYSTEM SHALL crear `incidents` (`id` uuid clave primaria con
  defecto `gen_random_uuid()`, `status` texto con defecto `open` que solo
  acepta `open`, `in_progress` o `resolved`, `device_id` texto `NOT NULL`,
  `shipment_id` y `alert_id` texto anulables, `opened_at` timestamptz con
  defecto `now()`, `closed_at` timestamptz anulable) con un índice único
  parcial sobre (`alert_id`) `WHERE alert_id IS NOT NULL` (una incidencia
  por alerta: procesar la misma alerta dos veces no duplica la incidencia,
  ver #6) e `incident_events` (`id` bigserial clave primaria,
  `incident_id` FK a `incidents` con `ON DELETE CASCADE`, `kind` texto
  `NOT NULL`, `occurred_at` timestamptz anulable, `detail` jsonb anulable,
  `actor_user_id` FK a `users` anulable con `ON DELETE RESTRICT` para no
  reescribir la auditoría de #9). IF se borra una incidencia, THEN se
  borran sus eventos. Verificable con tests de integración (inserción,
  doble apertura sobre la misma alerta con `ON CONFLICT DO NOTHING`, borrado
  en cascada, borrado de usuario referenciado rechazado).
- **R9**: THE SYSTEM SHALL crear `users` con `id` uuid clave primaria con
  defecto `gen_random_uuid()`, `email` texto `NOT NULL` con índice único
  sobre `lower(email)` (comparación insensible a mayúsculas sin la extensión
  `citext`, ver #9), `password_hash` texto `NOT NULL`, `role` texto
  `NOT NULL` con defecto `monitorista` que solo acepta `admin` o
  `monitorista` (ver #9), `created_at` timestamptz con defecto `now()` y
  `last_login_at` timestamptz anulable. IF se inserta un rol distinto, THEN
  la base lo rechaza. Verificable con tests de integración (rol válido, rol
  inválido, email duplicado con distinta capitalización).
- **R10**: THE SYSTEM SHALL crear `sync_checkpoints` con `key` texto clave
  primaria (el formato de la clave lo define #7, p. ej. por envío),
  `cursor_at` timestamptz `NOT NULL` (punto desde el que #7 recupera con
  solape de 30 min), `updated_at` timestamptz con defecto `now()` y `note`
  texto anulable. Verificable con un test de integración (insertar, avanzar
  el cursor, leer).
- **R11**: THE SYSTEM SHALL crear índices btree sobre
  `readings(device_id)`, `readings(shipment_id)`, `readings(entry_time)`,
  `alerts(device_id)`, `alerts(shipment_id)`, `alerts(occurred_at)`,
  `incidents(shipment_id)`, `incidents(status)`,
  `incident_events(incident_id, occurred_at)`,
  `tive_events_raw(status, received_at)` y `users(lower(email))`, más el
  índice único parcial de R8 sobre `incidents(alert_id)` (además de las
  unicidades de R4, R6 y R7, que ya indexan). Sin índice GIN sobre
  `tive_events_raw(payload)`: no tiene consumidor y penaliza el camino de
  escritura de #3; lo añadirá quien lo necesite. Verificable con un test de
  integración que consulta `pg_indexes`.
- **R12**: THE SYSTEM SHALL declarar en timestamptz todas las columnas de
  fecha del modelo (`received_at`, `entry_time`, `occurred_at`,
  `opened_at`, `closed_at`, `created_at`, `last_login_at`, `cursor_at`,
  `updated_at`): el almacenamiento es UTC con zona y el parseo de los
  formatos mezclados de la referencia queda en #6 (ver
  [[../../docs/tive/webhook|webhook]] § Fechas y
  [[../../docs/tive/api|api]] § Fechas de la API). Verificable con un test
  de integración sobre `information_schema.columns`.

### Toolchain y capas

- **R13**: THE SYSTEM SHALL fijar `drizzle-orm` y `drizzle-kit` con
  versiones exactas en `apps/api/package.json` y exponer el script
  `db:migrate` en `apps/api` que aplica `apps/api/drizzle/` usando
  `DATABASE_URL`, sin exigir ninguna variable de entorno nueva (el test de
  migración deriva la base scratch del propio `DATABASE_URL`, para no
  romper el test de R9 de #1 que compara variables leídas con
  `.env.example`). Verificable con un test unitario que lee el manifiesto.
- **R14**: THE SYSTEM SHALL ubicar el esquema Drizzle en
  `apps/api/src/db/schema.ts` y el cliente de conexión en
  `apps/api/src/db/client.ts` (lado infraestructura, importable solo desde
  `infrastructure/` y la raíz de composición), de modo que el test de
  arquitectura de #1 (R8) siga pasando sin cambios. Verificable con un test
  de presencia que exige ambos archivos y comprueba que ningún archivo bajo
  `domain/` o `application/` los importa.

## Fuera de alcance

- Repositorios, puertos, casos de uso y endpoints: los definen los
  consumidores (#3, #6, #7, #9, #10).
- Normalización de payloads, parseo de fechas en formatos mezclados y
  descarte de campos desconocidos en lógica (#6; aquí solo columnas
  anulables + `raw`).
- Verificación de firma `x-tive-signature` y `POST /webhooks/tive` (#3).
- Cliente REST de Tive, token, paginación y rate limits (#5).
- Worker (`SKIP LOCKED`), rondas de conciliación, formato de claves de
  checkpoint y detección de huecos (#6, #7, #8).
- Login, sesiones, permisos detallados, algoritmo de hash de contraseñas
  (#9; aquí solo columnas `users`).
- `PUT` de estado de alerta en Tive y comentarios (#10).
- Tablas maestras de envíos o dispositivos, semillas (seeds), purga o
  retención de `tive_events_raw` (futura feature; sin purga en #2 por
  decisión 11).
- Cambios en `health/`, `config/`, `docker-compose.yml` o el front (#11).
- Auto-migrar al arrancar la API: la migración es un comando explícito
  (decisión 9).

## Decisiones tomadas (2026-12-07)

> El humano aprobó aplicar la revisión cruzada de #2/#3/#5 con las propuestas
> por defecto de su § 4. Cada punto resuelve una pregunta de la spec
> original; las dudas que solo #4 puede confirmar quedan aisladas tras la
> interfaz o el parser indicados.

1. **Identificador de recepción (`receipt_id`).** `tive_events_raw` lleva
   `receipt_id` uuid `NOT NULL UNIQUE`, generado por la API, con
   `ON CONFLICT (receipt_id) DO NOTHING` en la reinyección de #3 (R4). Se
   mantiene `id` bigserial como PK interna para el orden de la cola.
2. **Unicidad de alertas.** (`alert_id`, `is_closed`) (R7); el criterio
   "alertas únicas por alert_id" de `feature_list.json` lo corrige el
   leader. #7 deriva `is_closed` de si `reasons` contiene `Closed`; si no
   puede, añade columnas con su migración (duda aislada tras la interfaz
   de #7).
3. **PKs.** `incidents` y `users` con uuid (`gen_random_uuid()`), resto
   bigserial; `users.id` queda recogido en R9.
4. **Sin tabla de envíos.** `shipment_id` queda como texto sin FK en
   readings/alerts/incidents; la crea con su migración la feature que la
   necesite (#7 o #11).
5. **Columnas telemétricas de `readings`.** Vale la lista de R6; lo no
   mapeado queda en `raw`. La forma exacta de los payloads (contenedor, vía
   aérea, nulabilidades solo observadas como null) la confirma #4; #3
   guarda el JSON sin interpretarlo y #6 usa un parser tolerante, así que
   la duda no bloquea el esquema.
6. **`occurred_at`.** `RealDate`, con fallback a `AlertDate` y en última
   instancia a la hora de recepción; #6 implementa la cadena y #4 la
   confirma con payloads reales. Duda aislada tras el parser tolerante
   de #6.
7. **Equivalencia `Alert.AlertId` (webhook) ↔ `alertId` (REST).** Se
   tratan como el mismo ID hasta que #4 lo confirme; #5 acepta IDs opacos
   con `encodeURIComponent`. Si difieren, #7 añade `api_alert_id` a
   `alerts` con su migración (duda aislada tras la interfaz opaca de #5 y
   una migración posterior; nada inventado en esta spec).
8. **Base scratch del test de migración.** Derivar `<base>_test` del propio
   `DATABASE_URL`, sin variable nueva.
9. **Sin auto-migración al arrancar.** La migración es el comando explícito
   `db:migrate` (R13).
10. **Retención de `tive_events_raw`.** Sin purga en #2; la define una
    futura feature con datos de volumen.
11. **Email case-insensitive.** Texto + índice único sobre `lower(email)`
    (R9, R11); la comparación con `lower()` vive en #9. Sin `citext`.
12. **`source` en la cola cruda.** `NOT NULL DEFAULT 'webhook'` con CHECK
    (`webhook`, `api`); #3 escribe `'webhook'`. Que #7 use o no la cola
    cruda se decide en #7.
13. **`received_at` en la reinyección.** #3 guarda la hora original en el
    respaldo y la escribe explícitamente en ambas rutas; el defecto
    `now()` de R4 es solo respaldo.
14. **Reencolado `error → pending`.** Atribuido a los reintentos del worker
    de #6, no a la reinyección de #3 (que no toca `status`).
15. **Precisión de fechas REST.** Se guarda en ms; si la REST da segundos
    (ver [[../../docs/tive/api|api]] § Fechas de la API), #7 normaliza
    antes del upsert o se ajusta la clave por migración. Lo confirma #4
    (duda aislada tras la normalización de #7).
16. **Una incidencia por alerta.** Índice único parcial
    `incidents(alert_id) WHERE alert_id IS NOT NULL` (R8, R11); se puede
    aplazar a una migración de #6 si el humano lo prefiere al aprobar.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-07) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
