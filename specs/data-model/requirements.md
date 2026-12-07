---
feature: "data-model"
status: draft        # draft | approved
tags: [harness, spec]
---

# Requisitos — [[data-model]]

> Feature #2 · issue TIV-2 · prioridad P1.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]]
> para las reglas de arquitectura que la implementación debe respetar.
> Las referencias de Tive viven en [[../../docs/tive/webhook|webhook]] y
> [[../../docs/tive/api|api]]: lo que esas referencias marcan como duda va a
> § Preguntas abiertas, no a los requisitos.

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
  primaria, `received_at` timestamptz con defecto `now()`, `source` texto
  (`webhook` o `api`, ver #7), `status` texto con defecto `pending` que solo
  acepta `pending`, `processing`, `done` o `error`, `attempts` entero con
  defecto 0, `last_error` texto anulable y `payload` jsonb `NOT NULL`.
  Verificable insertando una fila mínima (solo `payload`) y comprobando los
  defectos, y recorriendo el ciclo `pending → processing → done` y el
  reencolado `error → pending` (necesario para la reinyección de #3).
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
  anulable (sin FK: no hay tabla de envíos en esta feature, ver pregunta
  3), `source` texto `NOT NULL` (`webhook` o `api`, ver #7), columnas
  telemétricas anulables (`temperature_celsius`, `temperature_fahrenheit`,
  `humidity_percent`, `pressure_psi`, `light_lux`, `battery_percent`,
  `is_charging`, `latitude`, `longitude`, `location_address`,
  `location_method`) y `raw` jsonb `NOT NULL` con defecto `'{}'`. WHEN se
  inserta dos veces la misma (`device_id`, `entry_time`) con `INSERT ...
  ON CONFLICT DO NOTHING` (o `DO UPDATE`), THEN THE SYSTEM SHALL conservar
  una sola fila. Verificable con un test de integración de doble inserción.
- **R7**: THE SYSTEM SHALL crear `alerts` con `alert_id` texto `NOT NULL`,
  `is_closed` booleano `NOT NULL` y restricción única sobre (`alert_id`,
  `is_closed`); además `device_id` texto `NOT NULL`, `shipment_id` texto
  anulable, `occurred_at` timestamptz anulable, `source` texto `NOT NULL`
  (`webhook` o `api`), `alert_type` texto anulable y `raw` jsonb `NOT NULL`
  con defecto `'{}'`. Nota sobre el criterio "alertas únicas por
  alert_id": la referencia confirma que apertura y cierre comparten
  `AlertId` y se distinguen por `IsClosed` (ver
  [[../../docs/tive/webhook|webhook]] §§ Flujos y suscripción, Campos de
  alert), y #6 deduplica por `AlertId+IsClosed`; por eso la unicidad incluye
  `is_closed`. WHEN llega dos veces la misma fase (mismo `alert_id` e
  `is_closed`), THEN una sola fila; WHEN llegan apertura y cierre (mismo
  `alert_id`, distinto `is_closed`), THEN dos filas. Verificable con tests
  de integración.
- **R8**: THE SYSTEM SHALL crear `incidents` (`id` uuid clave primaria con
  defecto `gen_random_uuid()`, `status` texto con defecto `open` que solo
  acepta `open`, `in_progress` o `resolved`, `device_id`, `shipment_id` y
  `alert_id` texto, `opened_at` timestamptz con defecto `now()`,
  `closed_at` timestamptz anulable) e `incident_events` (`id` bigserial
  clave primaria, `incident_id` FK a `incidents` con `ON DELETE CASCADE`,
  `kind` texto, `occurred_at` timestamptz, `detail` jsonb anulable,
  `actor_user_id` FK a `users` anulable con `ON DELETE RESTRICT` para no
  reescribir la auditoría de #9). IF se borra una incidencia, THEN se
  borran sus eventos. Verificable con tests de integración (inserción,
  borrado en cascada, borrado de usuario referenciado rechazado).
- **R9**: THE SYSTEM SHALL crear `users` con `email` texto único `NOT
  NULL`, `password_hash` texto `NOT NULL`, `role` texto `NOT NULL` con
  defecto `monitorista` que solo acepta `admin` o `monitorista` (ver #9),
  `created_at` timestamptz con defecto `now()` y `last_login_at`
  timestamptz anulable. IF se inserta un rol distinto, THEN la base lo
  rechaza. Verificable con tests de integración (rol válido, rol inválido,
  email duplicado).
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
  `incident_events(incident_id, occurred_at)` y
  `tive_events_raw(status, received_at)`, más un índice GIN sobre
  `tive_events_raw(payload)` (además de las unicidades de R6 y R7, que ya
  indexan). Verificable con un test de integración que consulta
  `pg_indexes`.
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
- **R14**: THE SYSTEM SHALL ubicar el esquema Drizzle y el cliente de
  conexión fuera de `domain/` y `application/` (p. ej. `apps/api/src/db/`,
  lado infraestructura), de modo que el test de arquitectura de #1 (R8)
  siga pasando sin cambios. Verificable con un test unitario sobre rutas.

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
  retención de `tive_events_raw` (futura feature; ver pregunta 9).
- Cambios en `health/`, `config/`, `docker-compose.yml` o el front (#11).
- Auto-migrar al arrancar la API: la migración es un comando explícito
  (ver pregunta 8).

## Preguntas abiertas

> Cada pregunta lleva la propuesta por defecto. El humano confirma o cambia
> al aprobar; lo confirmado pasa a "Decisiones tomadas" (estilo #1).

1. **Unicidad de alertas: ¿(`alert_id`, `is_closed`) o solo `alert_id`?**
   Propuesta por defecto: (`alert_id`, `is_closed`) (R7). La referencia
   confirma correlación apertura/cierre por `AlertId` dentro del webhook
   (ver [[../../docs/tive/webhook|webhook]] § Flujos y suscripción) y #6
   deduplica por `AlertId+IsClosed`; con solo `alert_id` el cierre
   sobrescribiría la apertura y se perdería historia en la propia tabla.
2. **PKs: ¿uuid o bigserial por tabla?** Propuesta por defecto: `incidents`
   y `users` con uuid (`gen_random_uuid()`, aptos para URLs y referencias
   externas), resto bigserial. Alternativa: todo bigserial, más simple pero
   con IDs secuenciales expuestos.
3. **¿Tabla propia de envíos (`shipments`)?** Propuesta por defecto: no en
   #2; `shipment_id` queda como texto sin FK en readings/alerts/incidents.
   Si #7 o #11 necesitan estado local del envío, esa feature añade la tabla
   y su migración.
4. **Columnas telemétricas exactas de `readings`.** Propuesta por defecto:
   la lista de R6, derivada de [[../../docs/tive/webhook|webhook]] §§
   Campos de tracker y shipment y [[../../docs/tive/api|api]] § Trackers.
   Al aprobar se puede recortar o ampliar; lo no mapeado queda en `raw`.
5. **¿Qué fecha del webhook es `occurred_at`?** Propuesta por defecto:
   `RealDate`, con fallback a `AlertDate` y en última instancia a la hora
   de recepción; #6 implementa la cadena y #4 la confirma con payloads
   reales (ver [[../../docs/tive/webhook|webhook]] § Fechas y § Dudas).
6. **¿Equivale `Alert.AlertId` del webhook al `alertId` de la REST?**
   Propuesta por defecto: tratarlos como el mismo ID hasta que #4 lo
   confirme (ver [[../../docs/tive/api|api]] § Dudas y
   [[../../docs/tive/webhook|webhook]] § Dudas). Si difieren, #7 añade
   `api_alert_id` a `alerts` con su migración; no se inventa ningún formato
   en esta spec.
7. **Base scratch para el test de migración (R1).** Propuesta por defecto:
   derivar `<base>_test` del propio `DATABASE_URL` (sin variable nueva),
   crearla, migrar, verificar y borrarla; el rol de Compose es superusuario
   y puede crear BDs. Alternativa: `TEST_DATABASE_URL` en `.env.example`
   (obliga a documentarla y toca el test de R9 de #1).
8. **¿Auto-migrar al arrancar la API?** Propuesta por defecto: no; la
   migración es un comando explícito (`db:migrate`) que se ejecuta en
   despliegue y en tests. Auto-migrar en `main.ts` añade escrituras
   sorpresa al arranque.
9. **Retención de `tive_events_raw`.** Propuesta por defecto: sin borrado
   en #2 (la cola cruda es también registro de auditoría); una futura
   feature define purga/archivado cuando haya datos de volumen.
10. **Email case-insensitive: ¿`citext` o texto + `lower()`?** Propuesta
    por defecto: texto único y comparación con `lower()` en aplicación
    (#9), para no añadir la extensión `citext` a la imagen de Postgres.

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
