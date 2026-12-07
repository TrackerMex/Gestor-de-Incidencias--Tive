---
feature: "web-dashboard"
status: draft
tags: [harness, spec]
---

# Requisitos — [[web-dashboard]]

> Feature #11 · issue TIV-10 · prioridad P2. R-ids inmutables tras la aprobación.
> Ver [[design]] para los DTOs locales, las consultas y la migración propuesta.

El tablero público muestra el estado operativo persistido en `incidents` y la telemetría normalizada de `readings`. #2 aporta el esquema. #6 es quien abre y actualiza incidencias y normaliza los eventos ingeridos por #3. Las pruebas de #11 pueden sembrar las mismas tablas. La verificación de extremo a extremo con datos de Tive depende de #6. El login, los roles y la auditoría de #9 se reservan para acciones autenticadas, incluidas las que #10 sincronizará con Tive. La lectura pública funciona antes y después de incorporar #9. El cierre de la condición del sensor (`Alert.IsClosed`) y la resolución operativa son conceptos distintos. [Modelo de datos R6–R8](../data-model/requirements.md#tablas-normalizadas) · [Tive — Flujos](../../docs/tive/webhook.md#flujos-y-suscripción) · [Tive — Estado de resolución](../../docs/tive/api.md#actualizar-el-estado-de-resolución)

| Criterio de aceptación de la feature #11 | Requisitos |
| --- | --- |
| Lista de incidencias filtrable por estado | R2, R3, R6, R7, R11 |
| Detalle con mapa y gráfica de temperatura | R4, R5, R8, R11, R12 |
| Se actualiza en vivo sin recargar | R9, R10 |
| SPA en `apps/web` y verificación del workspace | R1 |

## Requisitos funcionales

### SPA y API de lectura

- **R1**: WHEN se construye el paquete `apps/web` del workspace con Node 26 y pnpm, THE SYSTEM SHALL generar una SPA estática con Svelte 5, Vite, TypeScript y Tailwind. La SPA abre `/` y el detalle `/incidents/{id}` por navegación interna o acceso directo. Su build, typecheck y pruebas se ejecutan desde los scripts del workspace. Una prueba de navegador cubre la carga directa del detalle y el regreso al listado.
- **R2**: WHEN un visitante sin sesión abre el tablero o consume sus rutas `GET` de lista, detalle, telemetría o SSE, THE SYSTEM SHALL entregar la vista o respuesta pública sin exigir login, cookies o token. La lectura usa la base local y solo los campos públicos de [[design#Contratos HTTP y DTOs|Contratos HTTP y DTOs]]. Los DTOs y el stream excluyen identificadores externos de dispositivo, envío y alerta, direcciones, payloads crudos, registros de auditoría y credenciales. Una prueba hace las cuatro solicitudes sin sesión, verifica la lista de campos y usa un adaptador Tive que falla si se invoca. [Fundamentación de la API](../tive-api-client/requirements.md) · [Tive — Autenticación y cuenta](../../docs/tive/api.md#autenticación-y-cuenta)
- **R3**: WHEN se consulta `GET /api/dashboard/incidents`, THE SYSTEM SHALL devolver `200` con `items` y `nextCursor`. Acepta `status=open|in_progress|resolved` opcional (omitido incluye todos), `limit` entero de 1 a 100 (por defecto 25) y `cursor` opaco opcional. Devuelve filas ordenadas por `opened_at DESC, id DESC`. Una página siguiente continúa estrictamente después del último par de orden de la anterior, con el mismo filtro. `nextCursor` es `null` al final. Un filtro sin coincidencias devuelve `items: []` y `nextCursor: null`. [Modelo de datos R8](../data-model/requirements.md#tablas-normalizadas)
- **R4**: WHEN se consulta `GET /api/dashboard/incidents/{id}` con el UUID de una incidencia existente, THE SYSTEM SHALL devolver `200` con la proyección `{ id, status, openedAt, closedAt }` de `incidents`. Las fechas son strings ISO 8601 UTC con `Z` y `closedAt` puede ser `null`. El estado se toma de la fila de incidencia, aunque el evento de sensor tenga otra fase. [Modelo de datos R8 y R12](../data-model/requirements.md) · [Tive — Resolución](../../docs/tive/api.md#actualizar-el-estado-de-resolución)
- **R5**: WHEN se consulta `GET /api/dashboard/incidents/{id}/telemetry` para una incidencia existente, THE SYSTEM SHALL devolver `200` con el rango efectivo `from`, `to`, `points`, `truncated` y `location` según [[design#Contratos HTTP y DTOs|Contratos HTTP y DTOs]]. Se aceptan `from` y `to` juntos, como fechas ISO 8601 UTC con `Z`, con `from < to` y hasta siete días de diferencia. Sin ambos, usar 24 h hasta `closed_at` si existe o hasta la hora actual UTC. El rango es `(from, to]`. Solo se leen mediciones del mismo `device_id` y del mismo `shipment_id`, con coincidencia de ambos null cuando la incidencia carece de envío. Devuelve hasta las 1000 mediciones más recientes en orden temporal ascendente, con `truncated: true` si se omitieron mediciones anteriores. `location` es la ubicación válida más reciente de todo el rango, redondeada a dos decimales, o `null`. Los sensores ausentes permanecen `null`. [Modelo de datos R6](../data-model/requirements.md#tablas-normalizadas) · [Tive — Fechas del webhook](../../docs/tive/webhook.md#fechas) · [Tive — Fechas REST](../../docs/tive/api.md#fechas-de-la-api)
- **R6**: IF lista, detalle o telemetría reciben un filtro, límite, cursor, UUID o rango inválido, THEN THE SYSTEM SHALL devolver `400` con `code: invalid_request`. Un UUID válido inexistente en detalle o telemetría devuelve `404` con `code: not_found`. Un fallo de la consulta devuelve `503` con `code: unavailable`. Los cuerpos de error son objetos JSON con solo `code`. Un cursor de otro filtro se considera inválido. [Convenciones — Manejo de errores](../../docs/conventions.md#manejo-de-errores)

### Vistas y actualización en vivo

- **R7**: WHEN el visitante abre la lista, cambia el filtro de estado o solicita otra página, THE SYSTEM SHALL presentar las incidencias de la respuesta vigente con enlace al detalle, estado y fecha de apertura. Al cambiar de filtro vuelve a la primera página y conserva el filtro en la URL. Permite ir a la página siguiente si existe `nextCursor` y volver con el historial del navegador. Una respuesta anterior que termine tarde no reemplaza el resultado del filtro actual.
- **R8**: WHEN el visitante abre una incidencia, THE SYSTEM SHALL mostrar su estado y fechas, un mapa Leaflet con la ubicación disponible y una gráfica uPlot de temperatura en °C para el rango recibido. Ofrece seleccionar humedad (%), luz (lx) y batería (%) si la serie correspondiente tiene datos. La gráfica representa valores nulos como huecos, conserva los ceros y muestra la fecha del punto. El panel informa si el rango está truncado. Sin ubicación válida muestra un estado «Ubicación no disponible» sin colocar un marcador. [Tive — Campos de tracker y shipment](../../docs/tive/webhook.md#campos-de-tracker-y-shipment) · [Modelo de datos R6](../data-model/requirements.md#tablas-normalizadas)
- **R9**: WHEN un cliente abre `GET /api/dashboard/events` y el canal de cambios está disponible, THE SYSTEM SHALL servir `200` como `text/event-stream`, emitir `ready` tras registrar la suscripción y enviar comentarios de mantenimiento cada 15 s. Tras confirmar una transacción que cambia `incidents` o `readings`, emite al menos un evento `invalidate` para los clientes conectados durante ese cambio. Una transacción revertida no emite esa señal. Los dos eventos llevan `{}` como datos. Si el canal está indisponible al conectar responde `503` con `code: unavailable` y, si se pierde durante una conexión, cierra el stream para que el cliente vuelva a conectar. Desconectar un cliente libera su suscripción.
- **R10**: WHEN el tablero recibe `ready` en la primera conexión o en una reconexión, o recibe `invalidate`, THE SYSTEM SHALL volver a consultar la lista filtrada visible y el detalle con telemetría si está abierto, sin recargar el documento. Mantiene filtro y ruta. Si una página ya no existe, vuelve a la primera del mismo filtro. Si una actualización llega durante una consulta, programa una consulta posterior para reflejar el último cambio. En desconexión muestra «Reconectando» y conserva el último resultado válido hasta que el stream y la lectura se recuperen. Una prueba de navegador observa una incidencia nueva o un cambio de estado y una lectura nueva en el detalle, incluso tras una desconexión, sin incrementar las navegaciones del documento.
- **R11**: IF una vista carga por primera vez, una lista está vacía, el detalle devuelve `404`, una serie carece de valores o una lectura falla, THEN THE SYSTEM SHALL distinguir visualmente carga, ausencia de resultados, incidencia no encontrada, serie sin datos y error recuperable. El error de lectura ofrece reintentar y, si ya había datos, conserva ese resultado indicando que puede estar desactualizado. El fallo de teselas del mapa deja accesibles el resto del detalle y la ubicación aproximada en texto.
- **R12**: WHILE el visitante use el listado y el detalle con teclado o en un viewport de 360 px de ancho, THE SYSTEM SHALL permitir cambiar de filtro, abrir una incidencia, elegir sensor y volver al listado mediante controles con nombre accesible y foco visible, sin desplazamiento horizontal de la página. La ubicación y la última lectura disponible del sensor seleccionado tienen también representación textual.

## Fuera de alcance

- Normalización de payloads, deduplicación, creación o cierre de incidencias, y reglas ante eventos fuera de orden (#6). El tablero consume la proyección confirmada.
- Login, sesión, roles, auditoría, edición de incidencias y llamadas a Tive para sincronizar su estado (#9 y #10).
- Consultas directas a Tive desde el tablero, geocodificación de direcciones, seguimiento de ruta completo, selección multicuenta y exposición de datos crudos.
- Reproducción durable de SSE por `Last-Event-ID`. La recuperación consiste en volver a leer las proyecciones confirmadas.

## Preguntas abiertas

1. **Datos autorizados para el tablero público.** ¿Qué conjunto puede verse sin sesión y con qué precisión geográfica? **Propuesta por defecto.** Un conjunto aprobado por despliegue, ubicaciones aproximadas a dos decimales, UUID interno y proyección mínima. Mantener fuera los IDs externos y las direcciones. El esquema actual carece de una frontera multicuenta para estas tablas. Confirmar el conjunto antes de publicar y tratar cada despliegue como una sola frontera de datos.
2. **Cartografía y exposición a terceros.** ¿Qué fuente de teselas y atribución se autorizarán? **Propuesta por defecto.** Usar teselas aprobadas bajo el mismo origen en producción y teselas locales de prueba. Mostrar la atribución de la fuente y conservar el marcador y la ubicación textual si la capa base falla.
3. **Ventana operativa y límite de muestras.** ¿Bastan 24 h y 1000 puntos para investigar una incidencia? **Propuesta por defecto.** Usar la ventana móvil o la anclada al cierre de R5. Conservar los 1000 puntos más recientes, indicar el recorte y admitir rangos explícitos acotados en el API. El primer tablero presenta el rango por defecto.
4. **Frecuencia y volumen de SSE.** ¿Cuánta concurrencia y frecuencia de mediciones se esperan en el despliegue? **Propuesta por defecto.** Un canal PostgreSQL por proceso, señales sin datos y agrupación de cambios cercanos antes de refrescar. Recuperar con snapshot al conectar y reconectar. Medir consultas por actualización con carga representativa antes de aumentar el alcance.

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__) ← usar YYYY-MM-DD
