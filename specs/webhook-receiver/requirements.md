---
feature: "webhook-receiver"
status: draft
tags: [harness, spec]
---

# Requisitos — [[webhook-receiver]]

> Feature #3 · issue TIV-3 · prioridad P1. Cada R-id es inmutable tras la aprobación.
> Ver [[design]] y [[../../docs/architecture|architecture]].

La API recibe entregas de Tive y confirma cada recepción después de guardarla. La tabla `tive_events_raw` pertenece a la feature #2. El contrato de escritura y reinyección se acuerda con esa feature antes de implementar el adaptador.

| Criterio de aceptación de la feature #3 | Requisitos |
| --- | --- |
| Firma válida → 200 y evento guardado | R1, R4 |
| Firma inválida o ausente con secreto configurado → 401 y nada guardado | R2 |
| Postgres caído → 200, evento en disco y reinyección al volver | R6, R7, R8 |
| Sin almacenamiento disponible → 500 | R9 |
| Logs sin payload, firma ni secretos | R10 |

## Requisitos funcionales

- **R1** — WHEN `POST /webhooks/tive` recibe un cuerpo firmado con el secreto configurado, THE SYSTEM SHALL verificar localmente `x-tive-signature` en formato `t=<timestamp>,v1=<hash Base64>`. El HMAC-SHA-256 usa la clave UTF-8 y la secuencia formada por el timestamp UTC literal `YYYY-MM-DD HH:mm:ssZ`, un punto y los bytes del cuerpo tal como llegaron. Un cambio en espacios, saltos de línea o caracteres altera la firma. [Referencia Tive — Firma](../../docs/tive/webhook.md#firma-x-tive-signature)
- **R2** — IF el secreto está configurado y `x-tive-signature` falta, no se puede interpretar en el formato de R1 o contiene un HMAC incorrecto, THEN THE SYSTEM SHALL responder `401` sin escribir en Postgres ni en disco. [Referencia Tive — Firma](../../docs/tive/webhook.md#firma-x-tive-signature) · [Convenciones — Manejo de errores](../../docs/conventions.md#manejo-de-errores)
- **R3** — IF el receptor carece de un secreto configurado, THEN THE SYSTEM SHALL responder `503` a la ruta del webhook sin persistir la solicitud. `GET /health` mantiene el contrato de la feature #1. Este estado es una política local propuesta en Preguntas abiertas. [Referencia Tive — Firma](../../docs/tive/webhook.md#firma-x-tive-signature)
- **R4** — WHEN la firma es válida, el cuerpo es JSON UTF-8 válido y Postgres confirma la escritura en `tive_events_raw`, THE SYSTEM SHALL responder `200` después de esa confirmación. La fila conserva el contenido JSON recibido, incluidos campos desconocidos, null y valores de fecha sin convertir. La equivalencia es de contenido JSON en `jsonb`. La verificación de R1 siempre se hace sobre los bytes originales. [Referencia Tive — Flujos y suscripción](../../docs/tive/webhook.md#flujos-y-suscripción) · [Referencia Tive — Fechas](../../docs/tive/webhook.md#fechas)
- **R5** — IF la firma es válida pero el cuerpo no se puede leer como un documento JSON UTF-8 válido, THEN THE SYSTEM SHALL responder `400` sin escribir en Postgres ni en disco. Esta respuesta es una política local de la ruta configurada para JSON. [Referencia Tive — Flujos y suscripción](../../docs/tive/webhook.md#flujos-y-suscripción) · [Convenciones — Manejo de errores](../../docs/conventions.md#manejo-de-errores)
- **R6** — IF Postgres falla o no confirma la escritura dentro del plazo configurado para una entrega válida, THEN THE SYSTEM SHALL guardar en disco el cuerpo original y su identificador interno de recepción. Si el respaldo confirma la escritura durable, THE SYSTEM SHALL responder `200` después de esa confirmación. [Referencia Tive — Entrega, orden y reintentos](../../docs/tive/webhook.md#entrega-orden-y-reintentos)
- **R7** — WHILE existan respaldos pendientes, THE SYSTEM SHALL intentar reinyectarlos al arranque y en cada ciclo de recuperación. Si Postgres sigue sin confirmar una entrada, esta permanece recuperable en disco. Después de confirmar su fila, el archivo sale de la cola pendiente. Un respaldo confirmado con `200` sigue recuperable tras reiniciar la API.
- **R8** — WHEN se vuelve a intentar la escritura de la misma recepción local, incluso tras un resultado incierto de Postgres o una interrupción antes de retirar el respaldo, THE SYSTEM SHALL dejar una sola fila para ese identificador interno. WHEN Tive envía dos solicitudes válidas, incluso con el mismo cuerpo o con fechas fuera de orden, THE SYSTEM SHALL aceptar cada recepción por separado. [Referencia Tive — Entrega, orden y reintentos](../../docs/tive/webhook.md#entrega-orden-y-reintentos)
- **R9** — IF para una entrega válida Postgres y el respaldo en disco dejan la escritura sin confirmar, THEN THE SYSTEM SHALL devolver `500` con una respuesta genérica, sin confirmar la recepción. Tive documenta un reintento HTTP ante `5xx`. [Referencia Tive — Entrega, orden y reintentos](../../docs/tive/webhook.md#entrega-orden-y-reintentos)
- **R10** — WHEN la ruta o la reinyección registran un resultado o un fallo, THE SYSTEM SHALL limitar los datos variables del log al ID interno de recepción, si existe, y usar categorías de resultado controladas. El cuerpo, el encabezado de firma, los secretos y las excepciones de infraestructura sin filtrar jamás aparecen en logs ni en las respuestas HTTP.

## Fuera de alcance

- Esquema y migraciones de `tive_events_raw` (feature #2).
- Exposición HTTPS pública, configuración del webhook en Tive y capturas reales (feature #4). [Referencia Tive — IP de origen y HTTPS](../../docs/tive/webhook.md#ip-de-origen-y-https)
- Normalización de fechas, clasificación de flujos, deduplicación de eventos de Tive, lecturas, alertas e incidencias (feature #6).
- Cliente REST, conciliación y cambios de estado en Tive (features #5, #7 y #10). [Referencia Tive — Actualizar el estado de resolución](../../docs/tive/api.md#actualizar-el-estado-de-resolución)

## Preguntas abiertas

1. **Secretos y receptor sin configuración.** ¿Se necesita admitir solicitudes sin firma en desarrollo? **Propuesta por defecto.** Aplicar R3 y usar un secreto de prueba explícito para pruebas locales. Mantener una clave configurada por despliegue para esta feature. [Referencia Tive — Firma](../../docs/tive/webhook.md#firma-x-tive-signature)
2. **Forma de los payloads y fechas del webhook.** ¿Qué campos se omiten, cuáles pueden ser null, cuáles son los tipos de campos que solo se ven como null o arrays vacíos y qué formatos usan los eventos de contenedor y vía aérea? ¿Qué variantes de `Alert.Details[].Value` y casing de `Trigger.type` llegan, qué significan las fechas extremas y cómo se relacionan `Shipment.Id`, `ShipmentId` y `PublicShipmentId`? **Propuesta por defecto.** Capturar los tres flujos y sus variantes en #4. Conservar el JSON firmado sin interpretar esos campos en #3. [Referencia Tive — Dudas del webhook](../../docs/tive/webhook.md#dudas-a-confirmar-con-payloads-reales-feature-4)
3. **Reintentos, firma y protección contra repeticiones.** ¿Cuánto tarda Tive en reintentar, qué hace ante timeout, error de conexión o `4xx`, y qué firma e identificadores se mantienen? ¿Qué tolerancia temporal es compatible con las entregas reales? **Propuesta por defecto.** Validar formato y HMAC sin ventana de frescura ni deduplicación del proveedor en #3. Confirmar el comportamiento en #4 antes de añadir una regla de caducidad o de repeticiones. [Referencia Tive — Dudas del webhook](../../docs/tive/webhook.md#dudas-a-confirmar-con-payloads-reales-feature-4)
4. **Identidad de alertas entre webhook y REST.** ¿Coincide `Alert.AlertId` con el ID del listado y el que acepta el PUT? ¿Qué identificador del envío corresponde en esas rutas y qué pasa con alertas sin envío? **Propuesta por defecto.** Mantener el valor recibido intacto. Comparar una alerta de prueba con el GET y el PUT en #4 antes de depender de la equivalencia en #7 o #10. [Referencia Tive — Dudas del webhook](../../docs/tive/webhook.md#dudas-a-confirmar-con-payloads-reales-feature-4) · [Referencia Tive — Dudas de la API](../../docs/tive/api.md#dudas-a-confirmar-con-payloads-reales-feature-4)
5. **Respuestas, paginación y fechas REST.** ¿Qué claves y nulabilidad devuelve la API, cuál es el cuerpo del `200` del PUT y cuándo devuelve `400` o `404`? ¿Cómo funciona `PageNumber` para envíos, qué esquema y filtros conserva `next`, cómo se ordenan las páginas, son inclusivos los extremos temporales y qué unidad, precisión y zona se observan? **Propuesta por defecto.** Registrar evidencia para #5, #7 y #10 durante #4. El receptor procesa el webhook de forma local y acepta los valores JSON sin reinterpretación. [Referencia Tive — Dudas de la API](../../docs/tive/api.md#dudas-a-confirmar-con-payloads-reales-feature-4)
6. **Contrato de almacenamiento con la feature #2.** ¿Qué columna identifica una recepción y qué límites impone el esquema a su contenido? **Propuesta por defecto.** Acordar un ID de recepción único generado por la API, persistir el JSON como `jsonb` y reutilizar ese ID en la reinyección. Usar la restricción única de #2 para detectar escrituras ya confirmadas.
7. **Directorio, tamaño y tiempos del respaldo.** ¿Qué volumen persistente estará disponible y qué límites de archivo, plazo de escritura y frecuencia de recuperación admite el entorno? **Propuesta por defecto.** Configurar un directorio privado fuera del árbol versionado y montarlo sobre un volumen persistente en despliegue. Dar a Postgres 2 s desde el inicio del intento, recuperar al arranque y después cada 5 s desde el fin del ciclo previo. Validar el límite HTTP con muestras de #4 antes de fijar una cifra en el contrato.

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__) ← usar YYYY-MM-DD
