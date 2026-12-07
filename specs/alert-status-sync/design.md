---
feature: "alert-status-sync"
status: draft
tags: [harness, spec]
---

# Diseño — [[alert-status-sync]]

> Los requisitos y las decisiones de producto están en [[requirements]].

## Contratos HTTP

Las rutas nuevas se montan bajo `/api/incidents` y usan UUID de incidencia local. Las cuatro rutas de lectura de #11 permanecen bajo `/api/dashboard`. El cliente usa el proxy `/api` y las guardias de #9. Los DTOs internos usan UTC, sesión HttpOnly y errores de aplicación con código estable. El navegador genera una clave por intención y conserva la clave al reenviar esa intención tras perder una respuesta.

| Método y ruta | Entrada | Respuesta de éxito |
| --- | --- | --- |
| `POST /api/incidents/{id}/attend` | `Idempotency-Key` UUID y `expectedStatus: open`. | `202`, `operationId`, `incidentId`, `status: in_progress` y `syncStatus: pending` si el destino es válido. En R8 devuelve `200` con `not_applicable` o `blocked` y el motivo. |
| `POST /api/incidents/{id}/resolve` | `Idempotency-Key` UUID, `expectedStatus` (`open` o `in_progress`), `outcome`, `closingNotes` y, si corresponde, la referencia y los IDs marcados del protocolo. `outcome` admite `resolved_with_contact`, `false_alarm`, `escalated` y `tracker_failure`, que corresponden en ese orden a los cuatro textos de R3. | `202`, `operationId`, `incidentId`, `status: resolved` y `syncStatus: pending` si el destino es válido. En R8 devuelve `200` con `not_applicable` o `blocked` y el motivo. |
| `POST /api/incidents/{id}/observations` | `Idempotency-Key` UUID y `text`. | `201` con `operationId`, ID del evento, texto, autor y hora. |
| `POST /api/incidents/{id}/sync/requeue` | Rol vigente `admin`, `Idempotency-Key` UUID y `failedOperationId` (UUID del último fallo definitivo que se muestra). | `202` con nuevo `operationId`, estado humano vigente y `syncStatus: pending`. |
| `GET /api/incidents/{id}/operations` | Incidencia y sesión con el permiso de R1. Para la bitácora, `before` opcional y hasta 50 eventos por página. | `200` con estado de incidencia, responsable de atención si existe, estado de la sincronización vigente, y eventos humanos de la página con su autor y hora. |

Los comandos validan UUID, clave, forma y campos obligatorios. Un formato inválido devuelve `400`; una incidencia inexistente, `404`; un estado esperado obsoleto, una transición incompatible o una clave reutilizada con distinto contenido, `409`. En conflictos de estado se devuelve también el estado vigente. El rechazo por sesión o permiso sigue #9. Los fallos locales de escritura devuelven `503`. Resolver acepta `open` o `in_progress`. Una reprogramación usa `requireAuth` y comprueba el rol admin vigente de #9. Si el ID del fallo no coincide con la operación de sincronización vigente, el destino sigue inválido o el trabajo dejó de estar en `failed`, devuelve `409`. La lectura operativa es una proyección local protegida. La API pública de #11 expone los datos del webhook y el estado local acordado, mientras la bitácora humana y la sincronización se entregan exclusivamente en el detalle con sesión. Su DTO de sincronización incluye operación, estado objetivo, estado del outbox, próximo intento cuando existe y código de fallo categorizado cuando corresponde. La bitácora usa `occurred_at DESC, id DESC` y un cursor sobre ese par. Los `bigint` públicos viajan como cadenas decimales.

## Persistencia y concurrencia

- **Migración propia de #10.** Agregar `incident_action_receipts` con ID de operación UUID, FK a incidencia y usuario, clave de idempotencia UUID, huella de acción y contenido normalizado, resultado original, y hora UTC. Restricción única sobre incidencia, actor y clave. Agregar `incident_tive_outbox` con FK única al recibo de operación, destino remoto, objetivo restringido a `1` o `2`, referencia a la transición original, orden de transición y de reprogramación, estado, contador, próximo intento, marca de reclamación recuperable, último código saneado y hora de confirmación. Indexar trabajos elegibles por estado y próximo intento y el historial por incidencia y orden. Generar la migración con Drizzle al integrar la rama, usando el siguiente número disponible. Las tablas `incidents`, `incident_events` y `audit_log` conservan su esquema. [Esquema existente](../../apps/api/src/db/schema.ts)
- **Escritura local.** Bloquear la fila de incidencia dentro de la transacción. Buscar el recibo antes de evaluar el estado esperado. Reproducir el resultado si coincide la huella o rechazar la clave si difiere. Validar la transición contra el estado bajo el bloqueo. Escribir estado, evento, auditoría y trabajo cuando corresponda. Sin destino válido, guardar `not_applicable` o `blocked` y el código de motivo en el recibo de transición, sin fila ejecutable en el outbox. Ese recibo determina el objetivo vigente y desplaza cualquier trabajo anterior. Una observación usa esta misma unidad de trabajo sin modificar `incidents.status`. Identificar el actor con `AuthActor.userId` de #9 y compartir una hora de servidor. El adaptador de auditoría debe escribir con el ejecutor de esa misma transacción. En la auditoría guardar el ID del evento, el ID de operación y la transición o acción. Guardar el texto de las notas u observaciones solo en el evento de la incidencia.
- **Bitácora y fechas.** Usar `kind = attended`, `resolved`, `observation_added` y `sync_requeued`. `resolved` guarda los códigos de resultado, las notas y, cuando existe catálogo, la referencia de protocolo y los pares ID de paso y marcado de esa resolución. Resolver directamente desde `open` solo registra el evento `resolved` de transición humana. `sync_requeued` registra el fallo anterior y el ID de la nueva operación. `incident_events.actor_user_id` y `occurred_at` conservan autor y hora. El estado «En progreso · <persona>» se construye a partir del último evento humano de atención y de la identidad operativa disponible de #9. La resolución se fecha con el evento `resolved`. El campo `closed_at` sigue describiendo el sensor.

## Entrega a Tive

- **Trabajo asíncrono.** Reclamar trabajos vencidos en transacciones breves, con una marca de reclamación recuperable, sin mantener bloqueada la fila de la incidencia durante la red. Serializar la ejecución por par de IDs remotos y cuenta de Tive con exclusión respaldada por Postgres, mantenida durante la llamada completa al cliente #5. Releer el objetivo vigente antes de llamar. Si un objetivo posterior deja obsoleto al anterior, el anterior sale del conjunto elegible y su confirmación no modifica la proyección del nuevo objetivo. Tras una caída, recuperar un trabajo interrumpido cuando su plazo haya vencido y no haya un ejecutor activo para ese destino.
- **Identidad y reintentos.** El consumidor recibe IDs opacos resueltos en el servidor y usa el puerto compartido de #5. Centralizar la selección del destino en el adaptador de vínculo para incorporar una equivalencia futura aprobada por #4/#7. Mientras rija la decisión 7 de #2, usar el ID normalizado si el destino está disponible. Los errores tipados y sus códigos distinguen transitorios de definitivos. Un timeout o un crash después del PUT puede dejar un resultado remoto incierto. El protocolo admite repetir el mismo objetivo y nunca afirma entrega exactamente una vez entre ambos sistemas. Tive no publica un mecanismo de compare-and-set para el PUT. Tras un resultado incierto, el sistema persigue el objetivo local más reciente y evita emitir intentos nuevos de un objetivo anterior. [Tive — Estado de resolución y dudas](../../docs/tive/api.md#actualizar-el-estado-de-resolución) · [Cliente Tive #5](../tive-api-client/requirements.md)
- **Seguimiento.** El estado del outbox es `pending`, `retrying`, `synced`, `failed` o `superseded` para trabajos desplazados. Un trabajo en ejecución mantiene el estado visible pendiente o reintentando según sus intentos previos. Consultar el recibo de la última transición aceptada y, cuando existe, el trabajo más reciente asociado a esa transición. Una acción de observación no cambia esa proyección. Si la transición carece de trabajo ejecutable, leer del recibo el estado `not_applicable` o `blocked` y su motivo. Si #11 ya está integrado, publicar una señal de invalidación sin datos por el mismo canal SSE cuando cambie la proyección del outbox. Las escrituras de `incidents` conservan su notificación existente. No publicar notas, autores ni cargas de comandos en el stream.
- **Reprogramación manual.** Bajo el mismo bloqueo de incidencia, contrastar `failedOperationId` con el fallo vigente y resolver el destino actual. Ante correspondencia válida, crear un nuevo trabajo con el mismo objetivo humano y contador de ejecución inicial, una referencia al trabajo fallido y su propio recibo idempotente. Registrar el evento y la auditoría en esa transacción. Mantener el trabajo fallido como historial. El despacho de la nueva operación aplica las reglas de concurrencia de R11.
- **Composición.** Usar una única instancia de `TiveApiClient` en el servidor para compartir token y limitador con futuros consumidores. El bucle admite parada ordenada y no inicia nuevos trabajos al cerrar. Los relojes y la espera son inyectables para verificar backoff y recuperación. El arranque de los servicios de lectura pública conserva la frontera de configuración de #5 y #9.

## Interfaz y catálogo

Extender el detalle descrito en la spec de #11. Usar el diálogo de la maqueta para los cuatro resultados y las notas. La respuesta de persistencia local actualiza el estado y muestra el estado de sincronización por separado. Mantener el formulario y refrescar el detalle si hay conflicto. La bitácora operativa usa los eventos guardados y presenta instantes en `America/Mexico_City`. La navegación pública de #11 conserva sus DTOs de webhook y estado local. Solo una sesión válida habilita el detalle con textos de observaciones, notas, autor y estado de sincronización. En la vista operativa, el admin puede usar la acción «Reprogramar sincronización» sobre un fallo definitivo vigente, en un control separado del diálogo de resolución. [Maqueta](../../docs/design/maqueta.md) · [Spec del tablero](../web-dashboard/requirements.md)

El contrato consumidor de #12 recibe un tipo de alerta opaco y obtiene, cuando existe, identificador o versión del protocolo y pasos con ID, texto y orden. El checklist muestra esos textos y envía los IDs marcados al resolver. Validar que pertenecen a la versión recibida cuando el catálogo esté conectado. Al confirmar se persiste en el evento el estado marcado o sin marcar de cada paso de la versión evaluada, aunque queden pasos sin completar. #12 persiste y ordena los pasos del catálogo. #10 guarda su estado para esa resolución.

## Archivos afectados

| Ubicación prevista | Responsabilidad |
| --- | --- |
| `apps/api/src/incidents/domain/` | Estados y comandos humanos, política de transición, puertos de escritura y sincronización. Los contratos de ciclo del sensor de #6 permanecen disponibles. |
| `apps/api/src/incidents/application/` | Casos de uso de acción humana, consulta operativa y ejecución/reintento del outbox sobre puertos internos. |
| `apps/api/src/incidents/infrastructure/` | Rutas Hono, adaptador transaccional Drizzle, integración con autorización/auditoría de #9, consumidor de #5 y señal SSE compatible con #11. |
| `apps/api/src/db/schema.ts` y `apps/api/drizzle/` | Tablas y migración de recibos y outbox de #10. |
| `apps/api/src/app.ts` y `apps/api/src/main.ts` | Montaje de rutas y composición explícita del consumidor, respetando las dependencias existentes. |
| `apps/web/` | Controles, diálogo, bitácora y estados de sincronización en el detalle definido por #11. Usar Playwright según su spec. |

## Alternativas descartadas

- Bloquear el formulario durante el PUT vincularía la escritura local al timeout, rate limit y reintentos del servicio remoto.
- Conservar trabajo solo en memoria perdería sincronizaciones pendientes al reiniciar.
- Reutilizar `closed_at` como marca de resolución humana confundiría el fin de la condición del sensor con la acción del operador.
- Mapear observaciones a comentarios remotos incumpliría la decisión de guardarlas en el sistema local.
