---
feature: "webhook-receiver"
status: approved
tags: [harness, spec]
---

# Requisitos — [[webhook-receiver]]

> Feature #3 · issue TIV-3 · prioridad P1. Cada R-id es inmutable tras la aprobación.
> Ver [[design]] y [[../../docs/architecture|architecture]].

La API recibe entregas de Tive y confirma cada recepción después de guardarla. La tabla `tive_events_raw` pertenece a la feature #2. La escritura y la reinyección dependen del contrato de #2 para `receipt_id uuid NOT NULL UNIQUE`, `received_at`, `payload` y `source`.

| Criterio de aceptación de la feature #3 | Requisitos |
| --- | --- |
| Firma válida → 200 y evento guardado | R1, R4 |
| Firma inválida o ausente con secreto configurado → 401 y nada guardado | R2 |
| Postgres caído → 200, evento en disco y reinyección al volver | R6, R7, R8 |
| Sin almacenamiento disponible → 500 | R9 |
| Logs sin payload, firma ni secretos | R10 |

## Requisitos funcionales

- **R1**: WHEN el receptor examina la firma de una solicitud `POST /webhooks/tive` con `TIVE_WEBHOOK_SECRET` configurado, THE SYSTEM SHALL considerar válida la firma si y solo si `x-tive-signature` tiene formato `t=<timestamp>,v1=<hash Base64>`, con `t` UTC en formato `YYYY-MM-DD HH:mm:ssZ`, y `v1` es igual a `Base64(HMAC-SHA256(secret, t + '.' + rawBody))`. Se usa el secreto codificado en UTF-8, el timestamp literal, un punto y los bytes originales del cuerpo. [[../../docs/tive/webhook#Firma `x-tive-signature`|Referencia Tive — Firma]]
- **R2**: IF `TIVE_WEBHOOK_SECRET` está configurado, el cuerpo no excede el límite de R11 y la firma falta o es inválida según R1, THEN THE SYSTEM SHALL responder `401` sin escribir en Postgres ni en disco. [[../../docs/tive/webhook#Firma `x-tive-signature`|Referencia Tive — Firma]] · [[../../docs/conventions#Manejo de errores|Convenciones — Manejo de errores]]
- **R3**: IF `TIVE_WEBHOOK_SECRET` falta o está vacío, THEN THE SYSTEM SHALL arrancar con la ingesta deshabilitada y responder `503` a `POST /webhooks/tive` sin persistir solicitudes. `GET /health` mantiene el contrato de la feature #1. [[../../docs/tive/webhook#Firma `x-tive-signature`|Referencia Tive — Firma]]
- **R4**: WHEN la firma es válida, el cuerpo dentro del límite de R11 contiene un objeto JSON UTF-8 válido y Postgres confirma la escritura en `tive_events_raw`, THE SYSTEM SHALL responder `200` después de esa confirmación. La fila conserva los campos desconocidos, null y valores de fecha sin convertir en `payload` (`jsonb`) y registra explícitamente `receipt_id`, `received_at` (instante original de recepción) y `source = 'webhook'`. [[../../docs/tive/webhook#Flujos y suscripción|Referencia Tive — Flujos y suscripción]] · [[../../docs/tive/webhook#Fechas|Referencia Tive — Fechas]]
- **R5**: IF la firma es válida, el cuerpo está dentro del límite de R11 y no contiene un objeto JSON UTF-8 válido, THEN THE SYSTEM SHALL responder `400` sin escribir en Postgres ni en disco. Arrays, escalares y null como valor raíz reciben `400`. [[../../docs/tive/webhook#Flujos y suscripción|Referencia Tive — Flujos y suscripción]] · [[../../docs/conventions#Manejo de errores|Convenciones — Manejo de errores]]
- **R6**: IF Postgres falla o no confirma la escritura de una entrega válida dentro de `INGESTION_DB_TIMEOUT_MS` milisegundos desde el inicio del intento (por defecto `2000`, incluida la espera de conexión y la consulta), THEN THE SYSTEM SHALL guardar el cuerpo original, `receipt_id` y `received_at` en `INGESTION_SPOOL_DIR`. Si el respaldo confirma una escritura durable, THE SYSTEM SHALL devolver `200` después de esa confirmación. [[../../docs/tive/webhook#Entrega, orden y reintentos|Referencia Tive — Entrega, orden y reintentos]]
- **R7**: WHILE existan respaldos pendientes, THE SYSTEM SHALL intentar reinyectarlos al arrancar la ingesta y cada `INGESTION_RECOVERY_INTERVAL_MS` milisegundos después del fin del ciclo anterior (por defecto `5000`). La fila reinyectada conserva el `receipt_id` y el `received_at` originales y escribe explícitamente `source = 'webhook'`. Si Postgres no confirma la fila, el respaldo permanece recuperable tras reiniciar la API. Si confirma la fila, el archivo sale de la cola pendiente.
- **R8**: WHEN la API persiste una recepción, THE SYSTEM SHALL usar el `receipt_id` UUID que generó para esa solicitud y ejecutar `INSERT … ON CONFLICT (receipt_id) DO NOTHING` en la escritura directa y la reinyección. Repetir la escritura tras un commit incierto o una interrupción antes de retirar el respaldo deja una sola fila con ese `receipt_id`. WHEN Tive envía solicitudes válidas distintas, THE SYSTEM SHALL darles `receipt_id` distintos aunque el cuerpo sea idéntico o los eventos lleguen fuera de orden. [[../../docs/tive/webhook#Entrega, orden y reintentos|Referencia Tive — Entrega, orden y reintentos]]
- **R9**: IF Postgres y el respaldo en disco dejan sin confirmar la escritura de una entrega válida, THEN THE SYSTEM SHALL devolver `500` con una respuesta genérica. Tive documenta un reintento HTTP ante `5xx`. [[../../docs/tive/webhook#Entrega, orden y reintentos|Referencia Tive — Entrega, orden y reintentos]]
- **R10**: WHEN la ruta o la reinyección registran un resultado o un fallo, THE SYSTEM SHALL emitir logs con esta lista cerrada de campos: `receipt_id` cuando exista, categoría de resultado controlada y código HTTP cuando corresponda. Las respuestas HTTP carecen de cuerpo o usan un mensaje fijo. Ni las respuestas ni los logs exponen payload, firma, secretos ni excepciones internas.
- **R11**: IF la ingesta está habilitada y el cuerpo de `POST /webhooks/tive` supera 1 MiB (1 048 576 bytes), THEN THE SYSTEM SHALL responder `413` sin escribir en Postgres ni en disco. Este límite es local y se revisará con muestras de la feature #4.

## Fuera de alcance

- Rotación de secretos o soporte de varios webhooks por despliegue.
- Esquema y migraciones de `tive_events_raw` (feature #2).
- Exposición HTTPS pública, configuración del webhook en Tive y capturas reales (feature #4). [Referencia Tive — IP de origen y HTTPS](../../docs/tive/webhook.md#ip-de-origen-y-https)
- Normalización de fechas, clasificación de flujos, deduplicación de eventos de Tive, lecturas, alertas e incidencias (feature #6).
- Cliente REST, conciliación y cambios de estado en Tive (features #5, #7 y #10). [Referencia Tive — Actualizar el estado de resolución](../../docs/tive/api.md#actualizar-el-estado-de-resolución)

## Decisiones tomadas (2026-12-07)

1. **Secretos y receptor sin configuración.** Aplicar R3 y usar un secreto de prueba explícito en local. Por despliegue se configura un solo webhook con los tres indicadores de flujo y un solo secreto. La feature #4 configura `secretKey` antes de ejecutar Run Test. Queda por confirmar si ese envío incluye firma. La duda se comprueba contra el verificador de R1 y la política de R2/R3 sigue siendo la misma. [[../../docs/tive/webhook#Flujos y suscripción|Referencia Tive — Flujos y suscripción]] · [[../../docs/tive/webhook#Firma `x-tive-signature`|Referencia Tive — Firma]]
2. **Forma de los payloads y fechas del webhook.** El receptor conserva el objeto JSON sin interpretar campos. #4 confirma presencia, tipos, null, variantes de `Alert.Details[].Value`, casing de `Trigger.type`, fechas extremas, identificadores de envío y formatos de contenedor y vía aérea. El parser tolerante de #6 aísla estas variaciones. #2 mantiene columnas telemétricas anulables y el campo `raw`. Para `occurred_at`, el orden acordado es `RealDate`, `AlertDate` y luego la hora de recepción. [[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]]
3. **Reintentos, firma y repeticiones.** R1 valida formato y HMAC sin ventana de frescura. R8 identifica cada recepción HTTP sin deduplicar eventos del proveedor. #4 comprueba demoras, errores de conexión, timeout, `4xx` y la estabilidad de firmas e identificadores. El verificador de firma y el procesamiento de #6 aíslan, respectivamente, los cambios futuros de política temporal y de deduplicación. [[../../docs/tive/webhook#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas del webhook]]
4. **Identidad de alertas entre webhook y REST.** Se trata `Alert.AlertId` como el mismo ID de REST y del PUT hasta que #4 verifique la equivalencia, qué `shipmentId` usan esas rutas y qué ocurre con alertas sin envío. El receptor conserva los valores originales. La interfaz de #5 acepta identificadores opacos y codifica cada segmento con `encodeURIComponent`. Si los IDs de alerta difieren, #7 añade `api_alert_id` por migración. El modelo de #2 utiliza `(alert_id, is_closed)`. #7 deriva `is_closed` buscando `Closed` en `reasons` y añade columnas por migración si esa derivación resulta insuficiente. [[../../docs/tive/api#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas de la API]]
5. **Respuestas, paginación y fechas REST.** Los DTOs tolerantes de #5 aíslan claves y nulabilidad. El PUT admite un `200` vacío y traduce `400` y `404` a `TiveApiError`. El paginador envía filtros en la primera petición, sigue `next` con el origen de `baseUrl` y corta los bucles. #4 confirma las respuestas y los extremos temporales, el comportamiento de `PageNumber` en `/Shipments`, el orden de registros, qué filtros conserva `next` y la unidad, zona y precisión de las fechas. #7 normaliza las fechas REST a milisegundos antes del upsert. [[../../docs/tive/api#Dudas a confirmar con payloads reales (feature #4)|Referencia Tive — Dudas de la API]]
6. **Contrato de almacenamiento con la feature #2.** `receipt_id uuid NOT NULL UNIQUE` lo genera la API, sin valor por defecto en Postgres. `id bigserial` sigue siendo la clave primaria interna de la cola. R8 usa `ON CONFLICT (receipt_id) DO NOTHING`. Las dos rutas escriben `received_at` original de forma explícita y #2 conserva `now()` como respaldo. Escriben `source = 'webhook'`. El modelo usa `source text NOT NULL DEFAULT 'webhook' CHECK (source IN ('webhook','api'))`. El reencolado `error → pending` corresponde a los reintentos del worker de #6.
7. **Directorio, tamaño y tiempos del respaldo.** `TIVE_WEBHOOK_SECRET` es distinto de `TIVE_CLIENT_SECRET`. `INGESTION_SPOOL_DIR` designa un directorio privado fuera del repo en un volumen persistente. Aplicar `INGESTION_DB_TIMEOUT_MS=2000`, `INGESTION_RECOVERY_INTERVAL_MS=5000` y el límite HTTP de 1 MiB de R11. #4 revisa ese umbral con muestras reales. El límite se aplica en el adaptador HTTP y queda separado del parser de eventos.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-07) ← usar YYYY-MM-DD
