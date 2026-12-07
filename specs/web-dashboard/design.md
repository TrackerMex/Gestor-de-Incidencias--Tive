---
feature: "web-dashboard"
status: draft
tags: [harness, spec]
---

# Diseño — [[web-dashboard]]

> Ver [[requirements]] para requisitos y [[../../docs/architecture|architecture]] para las capas.

## Contratos HTTP y DTOs

Las rutas son locales al Gestor de Incidencias. Hono las monta bajo `/api/dashboard` y Vite reenvía ese prefijo durante el desarrollo. En despliegue, el mismo origen puede servir la SPA y hacer proxy a las rutas de Hono. El fallback del historial de la SPA aplica a rutas de navegación y deja las rutas de API y sus errores HTTP a Hono.

| Método y ruta | Entrada | Respuesta exitosa |
| --- | --- | --- |
| `GET /api/dashboard/incidents` | `status`, `limit`, `cursor` opcionales según R3. | `200` JSON. `items` es un array de `IncidentSummary` y `nextCursor` es string opaco o null. |
| `GET /api/dashboard/incidents/{id}` | `id` UUID local. | `200` JSON con `IncidentSummary`. |
| `GET /api/dashboard/incidents/{id}/telemetry` | `id` UUID local y par `from`, `to` opcional según R5. | `200` JSON con `Telemetry`. |
| `GET /api/dashboard/events` | Sin parámetros ni autenticación. | `200`, `Content-Type: text/event-stream`. Eventos `ready` e `invalidate` con objeto vacío y comentarios de mantenimiento. |

- `IncidentSummary` contiene `id` (UUID), `status` (`open`, `in_progress` o `resolved`), `openedAt` (fecha) y `closedAt` (fecha o null). Las etiquetas de UI son «Abierta», «En progreso» y «Resuelta». El estado procede de `incidents.status`.
- `Telemetry` contiene `from` y `to` (fechas), `points` (array de puntos), `truncated` (booleano) y `location` (objeto o null). Cada punto contiene `entryTime` (fecha) y `temperatureCelsius`, `humidityPercent`, `lightLux` y `batteryPercent` (número JSON finito o null por campo). `location` contiene `entryTime` (fecha), `latitude` y `longitude` (números JSON finitos). Las fechas enviadas son ISO 8601 UTC con `Z`. Si el rango no contiene mediciones, la respuesta tiene `points: []`, `truncated: false` y `location: null`.
- Validar UUID, selector de estado, entero, cursor acotado y los dos límites temporales en el borde HTTP. Un único extremo temporal, un rango inválido o un cursor incompatible con el filtro devuelven el error de R6. Las rutas de lectura usan `Cache-Control: no-store` para que la relectura de SSE vea cambios confirmados, incluso tras una reconexión.
- Los DTOs de respuesta usan selección explícita de campos. El navegador nunca recibe filas Drizzle completas ni usa `TiveApiClient`, el token de #5 o encabezados de la API de Tive. La API no deduce el estado del tablero a partir de `Alert.IsClosed` ni de los estados remotos del PUT. [Spec #5](../tive-api-client/requirements.md) · [Tive — Alertas y estado](../../docs/tive/api.md#actualizar-el-estado-de-resolución)

## Decisiones técnicas

- **Consulta local y paginación (R2–R6).** Reutilizar `incidents` y `readings` de `src/db/schema.ts`. Aplicar el filtro en Postgres y leer `limit + 1` por cursor sobre la tupla de orden. El cursor contiene fecha de apertura con precisión de la base, UUID y filtro efectivo. El adaptador valida y parametriza los valores antes de consultar. La precisión del cursor evita saltos si el driver redondea instantes cercanos al serializar fechas de presentación. Se mantiene el criterio de orden con empates y sin depender de que la fila del cursor siga existiendo.
- **Telemetría (R5, R8).** Resolver el UUID de incidencia y derivar en el servidor el dispositivo y el contexto de envío. Usar una lectura SQL consistente de la incidencia y la telemetría para que ambos correspondan al mismo contexto. Aplicar igualdad de envío con semántica nula explícita. El conjunto de puntos se consulta en orden descendente con límite 1001, se recorta a 1000 y se presenta ascendente. La ubicación se consulta sobre el rango completo y usa el par válido más reciente de una misma fila (`-90 ≤ latitude ≤ 90`, `-180 ≤ longitude ≤ 180`). El mapeador de salida convierte los `numeric` de Drizzle a números finitos y conserva ausencia como null. Leaflet usa coordenadas aproximadas y uPlot obtiene su eje X a partir de las fechas UTC locales. Los errores de teselas quedan confinados al mapa. [Esquema existente](../../apps/api/src/db/schema.ts) · [Decisiones del modelo](../data-model/requirements.md#decisiones-tomadas-2026-12-07)
- **Cambios confirmados y migración nueva (R9).** Añadir en #11 una migración Drizzle versionada bajo `apps/api/drizzle/`, con su entrada de journal, para instalar una función de notificación y triggers `AFTER INSERT OR UPDATE OR DELETE` en `incidents` y `readings`. Emiten una señal de contenido fijo en un canal PostgreSQL local. PostgreSQL entrega la notificación tras commit y descarta la de una transacción revertida. Se conservan las migraciones y las tablas de #2, sus restricciones e índices. La migración nueva se aplica mediante `db:migrate` y se prueba desde la base migrada de #2 con escrituras y rollback. Una sola conexión de escucha por proceso, independiente del pool de consultas, distribuye señales a las suscripciones. La aplicación abre la escucha antes de declarar el canal disponible, cierra streams si pierde la escucha y la recupera antes de admitir otros. Se liberan suscripciones, temporizadores y la conexión dedicada al cerrar.
- **Protocolo SSE y consistencia de la SPA (R9–R10).** Configurar el proxy para entregar los eventos sin buffering y con un timeout superior al intervalo de mantenimiento. `ready` se emite después de suscribir, evitando la brecha entre el primer GET y el stream. La SPA abre un solo `EventSource` por instancia. Relee por `ready` e `invalidate`, agrupa señales cercanas y mantiene una recarga pendiente si otra ya está en curso. Descarta respuestas de rutas o filtros anteriores. En reconexión obtiene un snapshot, incluso si perdió todas las señales del intervalo. El cursor de paginación solo falla por formato o filtro incompatible. Si la página queda vacía y se llegó por un cursor, recupera la primera página del mismo filtro. El stream no requiere leer la cola ni deducir cambios por marcas temporales de Tive. [Tive — Entrega, orden y reintentos](../../docs/tive/webhook.md#entrega-orden-y-reintentos)
- **Vistas y estados (R1, R7–R8, R10–R12).** Separar lista, detalle y adaptadores visuales de Leaflet/uPlot. Mantener el estado del filtro y el cursor en la URL. El detalle abre por UUID y muestra el último valor no nulo de la serie seleccionada, con unidad y fecha. El mapa consume una capa base autorizada del mismo origen y puede mostrar el marcador y texto aun si fallan las teselas. La navegación desmonta las instancias de mapa y gráfica y evita aplicar respuestas obsoletas. Mantener acciones de lectura disponibles con teclado.
- **Integración con #6 y #9.** #6 escribe las tablas normalizadas y cambia `incidents.status`. El trigger observa sus commits sin acoplar el worker al dashboard. #9 puede añadir sesión y acciones protegidas en la SPA y en el API. Las cuatro rutas públicas del tablero no adquieren ese middleware. La interfaz de lectura no interpreta permisos de escritura ni recibe datos de `users` o `incident_events`. #7 podrá completar las mediciones mediante el mismo modelo local. [Spec #3](../webhook-receiver/requirements.md) · [Spec #5](../tive-api-client/requirements.md)

## Archivos afectados

| Ubicación prevista | Responsabilidad |
| --- | --- |
| `apps/web/` | Paquete del workspace Svelte 5, Vite, TypeScript y Tailwind. Rutas, estado, cliente HTTP/SSE, visualizaciones y pruebas del navegador. |
| `apps/api/src/dashboard/domain/` | Tipos de consulta y puertos de lectura y señales de cambio, sin dependencias externas. |
| `apps/api/src/dashboard/application/` | Casos de uso de lista, detalle y telemetría sobre los puertos. |
| `apps/api/src/dashboard/infrastructure/` | Consultas Drizzle, validación HTTP, proyecciones de salida, escucha PostgreSQL y SSE. Pruebas de rutas y persistencia. |
| `apps/api/src/app.ts`, `apps/api/src/main.ts` | Montaje de rutas, composición y cierre de recursos junto con los módulos existentes. |
| `apps/api/drizzle/` | Nueva migración y journal de notificaciones para #11, sin reescribir migraciones históricas. |
| `pnpm-lock.yaml`, scripts del workspace e `init.config.sh` cuando corresponda | Integrar dependencias y verificación de frontend junto a las pruebas existentes. No se requiere una variable de entorno nueva para el contrato local. |

Las pruebas de API siguen `node:test` y las convenciones vigentes de integración con Postgres. Las pruebas de navegador ejercitan el build del frontend, rutas directas y SSE con fixtures deterministas. Las pruebas inician con su R-id según [[../../docs/conventions|conventions]] y se trazan según [[../../docs/specs|specs]].

## Alternativas descartadas

- Cargar datos de Tive desde el navegador o desde cada lectura pública introduciría credenciales y límites remotos en el camino de lectura. La normalización y la recuperación pertenecen a #6 y #7. [Tive — Rate limits](../../docs/tive/api.md#rate-limits)
- Inferir el mapa o el estado desde JSON crudo dejaría a la vista dependiente de formatos de entrada y de la equivalencia de identificadores REST/webhook. El esquema normalizado y el UUID de incidencia proporcionan la frontera de lectura. [Tive — Dudas del webhook](../../docs/tive/webhook.md#dudas-a-confirmar-con-payloads-reales-feature-4) · [Tive — Dudas REST](../../docs/tive/api.md#dudas-a-confirmar-con-payloads-reales-feature-4)
- Difundir filas completas por SSE obligaría a replicar el filtrado y la proyección pública en dos transportes. Las señales de invalidación mantienen una sola ruta para cada lectura y permiten recuperar eventos perdidos con un snapshot.
