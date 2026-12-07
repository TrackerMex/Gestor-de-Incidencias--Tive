---
feature: "tive-api-client"
status: approved        # draft | approved
tags: [harness, spec]
---

# Requisitos — [[tive-api-client]]

> Feature #5 · issue TIV-5 · prioridad P2.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas, [[../../docs/architecture|architecture]]
> para las reglas de arquitectura y [[../../docs/tive/api|Tive REST API]] para el contrato externo.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Un solo token compartido y renovado automáticamente | R2, R3, R4 |
| Recorre todas las páginas de un listado | R6 |
| Ante 429 espera `Retry-After` y reintenta | R7 |
| Credenciales solo desde variables de entorno | R1, R11 |
| (Cabeceras, manejo 4xx/5xx, operaciones tipadas y arquitectura) | R5, R8, R9, R10, R12 |

## Requisitos funcionales

### Configuración y credenciales

- **R1**: WHEN se carga la configuración del cliente de Tive mediante `loadTiveConfig(env)`, THE SYSTEM SHALL leer `TIVE_CLIENT_ID`, `TIVE_CLIENT_SECRET`, `TIVE_ACCOUNT_ID` (entero positivo `int32`), y opcionalmente `TIVE_API_BASE_URL` (por defecto `https://api.tive.com/public/v3`), `TIVE_API_TIMEOUT_MS` (por defecto `10000`) y `TIVE_TOKEN_REFRESH_MARGIN_S` (por defecto `60`) únicamente desde el objeto de entorno que recibe `loadTiveConfig(env)` (en producción, `process.env`); IF alguna variable obligatoria falta o es inválida (ej. `TIVE_ACCOUNT_ID` no es entero positivo o `TIVE_API_BASE_URL` no es URL válida), THEN THE SYSTEM SHALL lanzar `ConfigError` nombrando la variable sin incluir su valor. Todas las variables nuevas SHALL integrarse en `CONFIG_ENV_VARS` de `apps/api/src/config/config.ts`, constar en `.env.example` con valores de ejemplo no secretos y documentarse en `docs/conventions.md` (§ Variables de entorno), sin alterar el contrato de `loadConfig(env)` (que sigue exigiendo solo `DATABASE_URL`). Verificable con un test unitario sobre `loadTiveConfig` y el test existente que compara `CONFIG_ENV_VARS` con `.env.example`.

### Autenticación y ciclo de vida del token

- **R2**: WHEN el cliente solicita un token de acceso, THE SYSTEM SHALL enviar `POST <baseUrl>/authenticate` con cuerpo `multipart/form-data` que incluya `client_id`, `client_secret` y `grant_type=client_credentials` (`docs/tive/api.md` § Autenticación y cuenta), sin enviar `revoke_existing_tokens` (o enviándolo explícitamente en `false` para no invalidar tokens de otras réplicas o entornos), y SHALL extraer `access_token`, `token_type` y `expires_in` (aceptando `expires_in` como string numérico `"3600"` o número `3600`). Verificable con un test unitario contra un transporte HTTP falso que inspecciona el `FormData` y la respuesta.
- **R3**: WHILE existe un token en caché cuyo instante de expiración menos `TIVE_TOKEN_REFRESH_MARGIN_S` no ha sido alcanzado, THE SYSTEM SHALL reutilizar ese mismo `access_token` entre llamadas sucesivas sin volver a invocar `POST /authenticate`; WHEN el margen preventivo ha sido alcanzado o superado, THE SYSTEM SHALL renovar el token antes de ejecutar la petición; y WHEN múltiples llamadas concurrentes coinciden sin token válido o requiriendo renovación, THE SYSTEM SHALL realizar una única petición `POST /authenticate` compartida (single-flight). Verificable con un test unitario usando reloj inyectado y llamadas concurrentes en paralelo.
- **R4**: IF una petición autenticada recibe `401 Unauthorized` (`docs/tive/api.md` § Autenticación y cuenta y § Códigos de error), THEN THE SYSTEM SHALL invalidar el token cacheado, obtener un nuevo token mediante `POST /authenticate` y reintentar la petición original exactamente una vez con el nuevo `Authorization: Bearer <access_token>`; IF el reintento vuelve a responder `401`, THEN THE SYSTEM SHALL lanzar `TiveAuthError` sin entrar en bucle infinito; y IF `POST /authenticate` responde `401` (credenciales inválidas), THEN THE SYSTEM SHALL lanzar `TiveAuthError` sin reintento. Verificable con tests unitarios simulando `401` seguido de `200`, `401` seguido de `401`, y `401` en `POST /authenticate`.

### Cabeceras, paginación y control de tráfico

- **R5**: WHEN el cliente invoca cualquier operación de envíos, dispositivos o actualización de alertas (`docs/tive/api.md` § Autenticación y cuenta), THE SYSTEM SHALL enviar las cabeceras `Authorization: Bearer <access_token>` y `x-tive-account-id` con el entero de cuenta configurado; y WHEN invoca `GET /Accounts`, THE SYSTEM SHALL enviar `Authorization: Bearer <access_token>` sin exigir `x-tive-account-id`. Verificable con un test unitario que inspecciona las cabeceras enviadas por cada operación.
- **R6**: WHEN el cliente ejecuta una operación de listado paginado (`GET /Shipments`, `GET /Shipments/{shipmentId}/trackerData`, `GET /Shipments/{shipmentId}/alerts`, `GET /Devices`, `GET /Devices/{deviceId}/alerts`, `GET /Accounts`), THE SYSTEM SHALL acotar `PageSize` a un máximo de `50` (`docs/tive/api.md` § Paginación), acumular los elementos de `data` y, WHILE la respuesta incluya un campo `next` no vacío, SHALL solicitar las páginas sucesivas hasta que `next` esté ausente o vacío, reescribiendo el origen completo (`scheme://host[:port]`) de `next` al de `baseUrl` configurado para no enviar nunca el token `Bearer` a otro host (p. ej. si `next` llega con `http://` según `docs/tive/api.md` § Dudas a confirmar) y abortando con error si detecta un bucle (`next` repetido). Verificable con un test unitario de 3 páginas concatenadas, tope de `PageSize`, reescritura de origen y detección de bucle.
- **R7**: THE SYSTEM SHALL limitar proactivamente las peticiones salientes por clave `método + plantilla de ruta + cuenta` (p. ej. `GET /Shipments/{id}/trackerData` + `accountId`, salvo `GET /Accounts` que es por IP según `docs/tive/api.md` § Rate limits) a un máximo de 100 solicitudes por ventana de 60 segundos; y IF la API responde `429 Too Many Requests`, THEN THE SYSTEM SHALL parsear `Retry-After` de forma tolerante (segundos o HTTP-date, acotado por un tope configurable por defecto de `60000` ms) —o usar el backoff por defecto si falta— y esperar ese tiempo antes de reintentar la petición hasta un máximo de `3` reintentos. Verificable con tests unitarios con reloj/espera inyectados que comprueban la demora con `Retry-After` numérico, HTTP-date, tope máximo, agotamiento tras 3 reintentos y freno al alcanzar 100 req/min.
- **R8**: IF la API responde un código `4xx` distinto de `401` y `429` (`400`, `403`, `404` según `docs/tive/api.md` § Códigos de error), THEN THE SYSTEM SHALL NO reintentar la petición y SHALL lanzar un error tipado (`TiveApiError`) con el código HTTP; IF responde `5xx` o se produce un error de red o timeout (`TIVE_API_TIMEOUT_MS`), THEN THE SYSTEM SHALL esperar con backoff exponencial (desde 500 ms) y reintentar hasta un máximo de `3` reintentos antes de lanzar el error tipado. Verificable con tests unitarios para `400`/`403`/`404` (1 solo intento) y `500`/`503`/timeout (hasta 3 reintentos con espera).

### Operaciones del cliente y tolerancia de esquema

- **R9**: THE SYSTEM SHALL exponer métodos tipados en el puerto de dominio `TiveApiClient` para: listar cuentas (`GET /Accounts`), listar envíos (`GET /Shipments` con filtros opcionales `States` serializado como parámetros repetidos `States=...`, `Start`, `End`, `ShipmentIds` serializado separado por comas `id1,id2`), obtener envío (`GET /Shipments/{shipmentId}`) y estado de envío (`GET /Shipments/{shipmentId}/status`), obtener telemetría de envío (`GET /Shipments/{shipmentId}/trackerData` con `Start`, `End`, `FilterByProcessingTime`), obtener alertas de envío (`GET /Shipments/{shipmentId}/alerts` con `Start`, `End`), listar y consultar dispositivos (`GET /Devices`, `GET /Devices/{deviceId}`, `GET /Devices/{deviceId}/status`) y alertas de dispositivo (`GET /Devices/{deviceId}/alerts` con `Start` obligatorio y `End` opcional), formateando parámetros de fecha `Date` en ISO 8601 UTC `YYYY-MM-DDTHH:mm:ssZ` (`docs/tive/api.md` § Fechas de la API) y tolerando propiedades omitidas, `null` o campos adicionales desconocidos en las respuestas (`docs/tive/api.md` § URL base y alcance): un campo extra o `null` no lanza error y el campo conocido ausente o `null` se expone como `undefined` o `null`. Verificable con tests unitarios por cada operación cubriendo serialización de query params (`ShipmentIds`, `States`), formato de fechas y tolerancia de campos extra/`null`.
- **R10**: WHEN se invoca la actualización del estado de resolución de una alerta con `shipmentId`, `alertId` y `status` (`0` = `NotStarted`, `1` = `InProgress`, `2` = `Resolved` según `docs/tive/api.md` § Actualizar el estado de resolución), THE SYSTEM SHALL enviar `PUT <baseUrl>/Shipments/{shipmentId}/alerts/{alertId}/status` con `x-tive-account-id`, `Authorization: Bearer ...` y cuerpo JSON `{"status": <0|1|2>}`, aceptando `200` sin cuerpo; IF se pasa `3` (`AutoResolved`, reservado a Tive) u otro valor inválido, THEN THE SYSTEM SHALL rechazar la llamada localmente sin hacer petición HTTP. Verificable con tests unitarios para `0`/`1`/`2` con `200` vacío y rechazo local de `3`.

### Seguridad y arquitectura

- **R11**: THE SYSTEM SHALL garantizar que ningún error lanzado ni mensaje de diagnóstico del módulo `tive-api` ni de `config` contenga `TIVE_CLIENT_SECRET`, `access_token` ni el valor completo de la cabecera `Authorization`. Verificable con un test unitario que provoca errores de autenticación, `4xx`, `5xx` y `ConfigError` y aserta ausencia de secretos en `error.message` y `error.stack`.
- **R12**: THE SYSTEM SHALL organizar `apps/api/src/tive-api/` según [[../../docs/architecture|architecture]] como módulo cliente sin casos de uso (`application/` queda omitido porque el puerto lo consumen las features #7 y #10): interfaces de puerto, tipos y errores de dominio en `apps/api/src/tive-api/domain/` sin dependencias HTTP externas ni de `infrastructure/`; y la implementación HTTP concreta (gestión de token, paginación, rate limiter, transporte) en `apps/api/src/tive-api/infrastructure/`, cumpliendo `apps/api/src/architecture.test.ts` y verificado con un test propio de presencia y aislamiento de `tive-api/domain/`.

## Fuera de alcance

- Persistencia en Postgres de envíos, lecturas o alertas (feature #2 `data-model` y #6 `event-worker`).
- Conciliación periódica, checkpoints y cálculo de huecos (features #7 `reconciliation` y #8 `gap-detection`).
- Sincronización bidireccional desde incidencias hacia Tive y rutas HTTP propias de la API para el tablero (features #9 `auth-roles` y #10 `alert-status-sync`).
- Captura de payloads reales en vivo contra `api.tive.com` (depende de credenciales reales y feature #4 `webhook-live-test`); todos los tests de esta feature usan transporte HTTP falso/inyectado.
- Endpoints de webhooks en la API de Tive (`POST /Webhooks/.../VerifySignature`, gestión de suscripciones de webhook de `docs/tive/webhook.md`).
- Coordinación distribuida del límite de 100 req/min entre múltiples réplicas del proceso.

## Decisiones tomadas (2026-12-07)

> Resoluciones aprobadas tras el cross-check de las specs #2, #3 y #5 (`progress/spec_crosscheck_2_3_5.md`).

1. **Identificador de envío y alerta en rutas REST (`shipmentId` vs `publicShipmentId`, `alertId`)**: El cliente trata `shipmentId: string` y `alertId: string` como identificadores opacos codificados con `encodeURIComponent` en las rutas. *Aislamiento de la duda pendiente de #4*: queda encapsulada tras el puerto `TiveApiClient` de `domain/`; si #4/#7 confirman que el ID del webhook difiere del REST, #7 añade `api_alert_id` por migración sin modificar este cliente.
2. **Esquema, filtros y `PageNumber` en `next` de paginación**: Los filtros (`States` repetido, `ShipmentIds` por comas, `Start`, `End`) y `PageSize` (máx. 50) se envían en la primera petición; para las páginas siguientes se sigue `next` reescribiendo el origen completo (`scheme://host[:port]`) al de `baseUrl` y cortando si se repite una URL. *Aislamiento de la duda pendiente de #4*: queda encapsulada dentro del paginador de `HttpTiveApiClient`.
3. **Esquema exacto y nulabilidad REST, cuerpo `200` del `PUT` y `400`/`404`**: Los DTOs de respuesta son tolerantes a campos ausentes, `null` o adicionales desconocidos (expuestos como `undefined` o `null` sin lanzar error); el `200` del `PUT` se acepta con cuerpo vacío; `400` y `404` lanzan `TiveApiError` con su código HTTP sin reintento. *Aislamiento de la duda pendiente de #4*: queda aislada mediante tipos y lectura tolerante en `domain/` + `infrastructure/` sin validación estricta que rompa ante campos nuevos de Tive.
4. **Carga de configuración de Tive en `config.ts`**: `loadConfig(env)` sigue exigiendo solo `DATABASE_URL` (compatible con la sección opcional de ingesta de #3); la configuración de Tive se lee aparte con `loadTiveConfig(env)` en `apps/api/src/config/config.ts` y sus variables entran en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`. El merge de esos tres archivos se secuencia con #3.
5. **Presupuesto de reintentos y tope de `Retry-After`**: Hasta `3` reintentos para `5xx`/errores de red/timeout con backoff exponencial desde 500 ms, y hasta `3` reintentos para `429` con parseo tolerante de `Retry-After` (segundos o HTTP-date) acotado por un tope configurable (por defecto `60000` ms) y reloj/`sleep` inyectables para tests rápidos.
6. **Instancia compartida del cliente Tive**: `main.ts` crea una única instancia de `TiveApiClient` y la inyecta en #7 y #10. El límite de 100 req/min es por proceso y clave `método + plantilla de ruta + cuenta`; réplicas múltiples quedan fuera de alcance.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-07) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
