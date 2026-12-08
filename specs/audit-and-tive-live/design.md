---
feature: "audit-and-tive-live"
status: draft
tags: [harness, spec]
---

# Diseño — [[audit-and-tive-live]]

> Ver [[requirements]]. Los adaptadores HTTP y Drizzle quedan en infraestructura según [Arquitectura](../../docs/architecture.md).

## Autorización y composición

- Reutilizar `requireAuth`, `requirePermission` y el rol vigente de #9. Añadir `audit:read` solo a `admin`. La lectura cruza acciones de varios módulos y tiene una finalidad distinta de `users:manage`, `catalog:manage` o `tive:sync:run`. La consulta en vivo conserva el permiso existente `tive:read`.
- Inyectar un lector de auditoría sobre la tabla de #9 y un lector de destino de consulta desde el módulo de incidencias. Reutilizar la decisión de identidad que aplica #10 y mantener una sola política de vínculo, con repositorios de lectura separados de la transacción de escritura. La auditoría sigue disponible aunque no haya configuración Tive.
- La raíz de composición inyecta el mismo `HttpTiveApiClient` que usa conciliación y el outbox. Cuando falte configuración REST, conserva ambas rutas montadas y la consulta autorizada devuelve un error estable. No duplicar transporte ni obtener tokens en el frontend. [Auth #9](../auth-roles/requirements.md) · [#5](../tive-api-client/requirements.md) · [#7](../reconciliation/requirements.md) · [#10](../alert-status-sync/requirements.md)

## Contrato de auditoría

| Elemento | Contrato |
| --- | --- |
| Ruta | `GET /api/admin/audit-log`, con `q` opcional de hasta 160 caracteres tras recortar, `limit` entero de 1 a 100 (por defecto 25) y `cursor` opaco opcional. |
| Página | `200` con `{ items, nextCursor }`. Cada fila incluye `id` decimal en string, `occurredAt` ISO 8601 UTC, `actor: { id, email }`, `action: { code, label }`, `incidentId` UUID o null y `detail` tipado o null. |
| Errores | `400 invalid_request` por parámetros o cursor inválidos, `401 unauthorized`, `403 forbidden`, `503 auth_unavailable` o `503 audit_unavailable`. El cuerpo de error usa `{ error }` conforme a las guardias existentes. |

La consulta combina `audit_log` con `users` mediante `actor_user_id`. Filtra con parámetros SQL por correo, acción conocida o etiqueta visible, o UUID de incidencia de las acciones que tienen un objetivo de ese tipo. Escapa los caracteres especiales de la búsqueda parcial para que el término sea literal. No depende de que la incidencia siga existiendo ni infiere su vínculo de una cadena de `detail`. Las acciones desconocidas comparten un código y una etiqueta genéricos. La columna «Quién» usa el correo actual respaldado por la FK de #9.

El cursor es versionado y contiene el par de orden sin pérdida de precisión y una vinculación al filtro normalizado. Validar tamaño, formato, versión y coherencia con `q`. Mantener el instante con la precisión del motor y el `bigserial` como entero exacto para comparar en SQL, aunque el DTO de presentación use milisegundos y el esquema Drizzle actual exponga un número. Buscar estrictamente antes del par anterior, pedir una fila adicional y emitir el cursor de la última enviada solo si hay otra página. Añadir el índice de orden `(occurred_at, id)` en una migración de #18. Conservar el índice por actor y todas las filas existentes. [Esquema actual](../../apps/api/src/db/schema.ts)

### Proyección permitida de detalle

| Acciones existentes | Detalle de lectura |
| --- | --- |
| `users:create`, `users:change-role` | ID de usuario objetivo cuando es UUID y rol posterior válido. El correo del actor aparece en «Quién». |
| `reconciliation:manual_run` | ID válido de ejecución y motivo fijo «Manual». |
| `incidents:attend`, `incidents:resolve`, `incidents:observe`, `incidents:requeue` | UUID de incidencia cuando existe y metadatos tipados presentes, como el resultado del cierre si coincide con las opciones de #10. La acción explica qué se hizo. Las notas y observaciones no forman parte del detalle. |
| `alert_catalog:create`, `alert_catalog:update` | Cambios de severidad, meta y cantidad de pasos, validados por tipo y rango. |
| `incidents:export` | Número de filas y truncamiento si están disponibles. |
| Acción fuera de la lista | «Acción no reconocida», sin código ni detalle crudo del registro. |

Validar cada campo antes de proyectarlo. Ignorar claves libres o anidadas fuera del esquema permitido. Renderizar las etiquetas y los valores autorizados como texto. Registrar solo códigos de fallo y métricas agregadas, sin la búsqueda, cuerpo ni detalles crudos. La ruta es de lectura y no cambia el contrato de `AuditLogger`. [#7](../reconciliation/requirements.md) · [#9](../auth-roles/requirements.md) · [#10](../alert-status-sync/requirements.md) · [#12](../alert-catalog/requirements.md) · [#14](../dashboard-filters/requirements.md)

## Contrato de consulta en vivo

`GET /api/incidents/{id}/tive-live` acepta solo el UUID local de la ruta. El backend resuelve el envío y el alert ID opacos a partir del vínculo local, dentro de la cuenta de Tive configurada. Reutilizar la selección de identificador existente para #7/#10 y aislar la equivalencia que depende de #4. Bajo la decisión provisional de #2 se compara exactamente el identificador normalizado. Si la información disponible contradice la cuenta o el vínculo, rechazarlo antes de usarlo. Al recorrer alertas, descartar coincidencias que traigan un envío explícito incompatible. Nunca probar IDs alternativos especulativamente. [#2](../data-model/requirements.md) · [Tive — Dudas](../../docs/tive/api.md#dudas-a-confirmar-con-payloads-reales-feature-4)

Cuando la autorización, el vínculo y el cupo permitan la consulta, pedir el estado de envío con `getShipmentStatus` y, si hay referencia de alerta, las alertas con `getShipmentAlerts`. Ejecutarlas bajo el mismo plazo total y dejar que el cliente aplique las ventanas documentadas del envío y su paginación normal. Una alerta se identifica por ID exacto en el envío, sin usar descripción, cercanía temporal ni estado de una alerta diferente. Cualquier ambigüedad queda como no disponible. No hacer PUT. [Referencia de alertas](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-alerts) · [Referencia de estado del envío](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-status)

| Campo en `200` | Proyección |
| --- | --- |
| `incidentId`, `checkedAt` | UUID local y hora del servidor al completar la consulta en ISO 8601 UTC. `checkedAt` no indica cuándo midió Tive. |
| `shipment` | Última medición del envío con `lastUpdatedAt` UTC si se puede normalizar, y valores tipados disponibles de temperatura °C, humedad %, presión psi y luz lx. Si no hay valores utilizables, estado sin datos. |
| `alert` | Para coincidencia comprobada, `condition` es `closed` si la alerta contiene una fase `Closed`, `active` si se conoce `Created` o `Latest` sin cierre, o `unknown` si faltan fases reconocibles. `observedAt` es la fecha válida más reciente de las fases, o null. `resolutionStatus` es null mientras no exista un contrato de lectura verificado. Si se confirma en #4, el adaptador podrá proyectar el estado operativo explícito, incluyendo `AutoResolved` solo si el GET lo devuelve de forma comprobada. |
| `issues` | Array de avisos tipados por parte (`shipment` o `alert`). Una parte ausente es null y su motivo describe falta o ambigüedad de vínculo, alerta ausente tras lectura completa, falta de datos o fallo remoto. Vacío si no hay avisos. |

Normalizar las fechas con el criterio tolerante ya usado por #6/#7. Los campos ausentes conservan null. Los datos remotos que se muestran son una observación en el momento de consulta y se distinguen de la sincronización de #10. La referencia pública describe las razones de condición y el PUT de resolución, sin documentar un GET de resolución ni el campo correspondiente en el listado. No transportar campos crudos para cubrir esa duda. [Tive — Shipment Data](https://developers.tive.com/docs/shipment-data) · [Tive — Update alert status](https://developers.tive.com/reference/put_public-v3-shipments-shipmentid-alerts-alertid-status) · [#10 R12](../alert-status-sync/requirements.md)

### Plazo y frecuencia

Aplicar el cupo a cada petición válida que intenta acceder a Tive, después de comprobar sesión, incidencia, configuración y vínculo. Propuesta de la pregunta 1: ventana deslizante de seis consultas por usuario en 60 s, una consulta activa por usuario y cuatro por proceso. Clave por ID de usuario para cubrir pestañas y cambios de IP. Una denegación no consume cupo ni encola. Responder `429` con `Retry-After` entero positivo en segundos según el tiempo hasta liberar la ventana, o una espera breve de un segundo ante saturación concurrente. Liberar el turno al terminar, fallar o cancelar y descartar el estado inactivo al expirar su ventana.

El plazo total propuesto es de 8 s desde la admisión, incluidos token, espera por cuota, paginación, reintentos y red. Documentar `TIVE_LIVE_LOOKUP_TIMEOUT_MS` en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md` al implementarlo. Mantener `TIVE_API_TIMEOUT_MS` como plazo por intento. Extender las operaciones de lectura del cliente compartido para aceptar un control opcional de cancelación de la consulta. La consulta cancelada deja de esperar, no despacha más llamadas ni espera otro reintento. Una renovación de token compartida que ya esté en curso puede continuar para otros consumidores. #7 y #10 conservan su comportamiento al omitir esa opción. Reutilizar el limitador y el tratamiento de `Retry-After` de #5. Si el proveedor pide una espera superior al presupuesto restante, restituir al consumidor de pantalla una espera normalizada y finalizar su consulta. [Cliente #5](../tive-api-client/requirements.md) · [Tive — Límites](../../docs/tive/api.md#rate-limits)

### Errores y resultados parciales

| Situación | Resultado y texto de interfaz |
| --- | --- |
| Sesión o permiso local inválido | `401 unauthorized` o `403 forbidden`, con las guardias existentes de #9. |
| Incidencia inválida o inexistente | `400 invalid_request` o `404 incident_not_found`. «Incidencia no encontrada» para la segunda. |
| Sin vínculo de envío válido | `409 tive_link_missing`. «Esta incidencia no tiene un envío vinculado a Tive». |
| Configuración REST ausente o inválida | `503 tive_not_configured`. «La consulta en Tive no está configurada». |
| Credenciales REST rechazadas después del manejo de #5 | `503 tive_access_unavailable`. «No se pudo autenticar la consulta en Tive». No es un `401` local. |
| Presupuesto de frecuencia local o remoto | `429 tive_rate_limited` y `Retry-After` en segundos. «Límite de consultas alcanzado. Intenta en N s». Para el límite remoto usar espera validada y acotada por #5 o su espera de respaldo, sin copiar el header crudo. |
| Plazo total agotado | `504 tive_timeout`. «Tive tardó demasiado en responder». |
| Transporte fallido, respuesta inválida o error de Tive sin traducción segura | `502 tive_unavailable`. «Tive no está disponible en este momento». |
| Fallo de lectura local | `503 incident_unavailable`. «No se pudo leer la incidencia». |

Una alerta con coincidencia exacta aporta evidencia incluso si su condición es desconocida. El envío aporta evidencia si hay algún valor de medición utilizable. Si al menos una parte devuelve datos útiles, responder `200` con los datos y el motivo saneado de la otra parte, incluidos ausencia de alerta tras un recorrido completo, plazo o cuota. En un límite parcial incluir la misma indicación de espera. Si ambas lecturas concluyen correctamente y no hay datos útiles, devolver `200` con estados sin datos y su causa. Si no hay datos útiles y hay dos fallos, elegir el error de credenciales antes que límite, plazo y fallo genérico para dar un mensaje estable. Los errores de la ruta usan `{ error }`. No se copian URLs, cuerpos, tokens ni mensajes internos del proveedor en respuestas o logs.

## Integración web de #16

- **Auditoría.** Añadir la sección a la navegación de Administración de #16 y permitir el acceso directo mediante `/admin/auditoria`. Usar su tema y tabla semántica, con encabezados, búsqueda accesible y controles de paginación. Una búsqueda nueva reinicia el cursor. Mantener el camino a la página anterior con los cursores del filtro actual. Diferenciar lista vacía de fallo. Al salir o perder el permiso, limpiar filas y peticiones de la vista.
- **Detalle.** Añadir el botón al detalle seleccionado de #16, con estado local de la petición y la hora de México usando los formateadores existentes. Mantener etiquetas distintas para condición remota, resolución remota disponible y sincronización local. Mostrar errores y datos parciales en un bloque accesible. Liberar la interfaz después de un error y habilitar un nuevo clic cuando termina la espera, sin repetirlo automáticamente. Una respuesta de otra incidencia, otro usuario o sesión caducada no modifica el detalle actual. [Admin.dc.html](../../docs/design/maqueta/Admin.dc.html) · [Main.dc.html](../../docs/design/maqueta/Main.dc.html) · [#16](../ui-console/requirements.md)

## Archivos afectados

| Ubicación | Responsabilidad |
| --- | --- |
| `apps/api/src/auth/` | Permiso, puerto y caso de uso de lectura de auditoría, adaptador Drizzle y ruta protegida. |
| `apps/api/src/incidents/` | Puerto de lectura del vínculo, caso de uso de consulta, proyección remota y endpoint protegido. |
| `apps/api/src/tive-api/` | Cancelación opcional y traducción tipada de límite o timeout para consultas interactivas en el cliente compartido. |
| `apps/api/src/db/schema.ts`, `apps/api/drizzle/` | Índice de auditoría con migración de #18. |
| `apps/api/src/{app,main}.ts`, `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` | Composición, configuración y documentación del plazo. |
| `apps/web/src/`, `apps/web/tests/` | Vista de auditoría y botón de consulta sobre #16, pruebas y evidencia visual con datos ficticios. |

## Alternativas descartadas

- Acoplar la lectura de auditoría a la gestión de usuarios mezclaría permisos con ámbitos distintos.
- Reenviar el JSON de auditoría o la respuesta REST trasladaría al navegador datos que la interfaz no necesita.
- Usar la conciliación o el último objetivo del outbox como respuesta remota mezclaría observación, recuperación y escritura local.
