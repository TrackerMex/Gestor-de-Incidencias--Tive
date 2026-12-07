---
feature: "tive-api-client"
status: draft        # draft | approved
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

- **R1**: WHEN se carga la configuración del cliente de Tive desde variables de entorno, THE SYSTEM SHALL leer `TIVE_CLIENT_ID`, `TIVE_CLIENT_SECRET`, `TIVE_ACCOUNT_ID` (entero positivo `int32`), y opcionalmente `TIVE_API_BASE_URL` (por defecto `https://api.tive.com/public/v3`), `TIVE_API_TIMEOUT_MS` (por defecto `10000`) y `TIVE_TOKEN_REFRESH_MARGIN_S` (por defecto `60`) únicamente desde `process.env`; IF alguna variable obligatoria falta o es inválida (ej. `TIVE_ACCOUNT_ID` no es entero positivo o `TIVE_API_BASE_URL` no es URL válida), THEN THE SYSTEM SHALL lanzar `ConfigError` nombrando la variable sin incluir su valor. Todas las variables nuevas SHALL constar en `.env.example` con valores de ejemplo no secretos y en `docs/conventions.md` (§ Variables de entorno). Verificable con un test unitario sobre `loadTiveConfig` y un test que compara las variables declaradas con `.env.example`.

### Autenticación y ciclo de vida del token

- **R2**: WHEN el cliente solicita un token de acceso, THE SYSTEM SHALL enviar `POST <baseUrl>/authenticate` con cuerpo `multipart/form-data` que incluya `client_id`, `client_secret` y `grant_type=client_credentials` (`docs/tive/api.md` § Autenticación y cuenta), y SHALL extraer `access_token`, `token_type` y `expires_in` (aceptando `expires_in` como string numérico `"3600"` o número `3600`). Verificable con un test unitario contra un transporte HTTP falso que inspecciona el `FormData` y la respuesta.
- **R3**: WHILE existe un token en caché cuyo instante de expiración menos `TIVE_TOKEN_REFRESH_MARGIN_S` no ha sido alcanzado, THE SYSTEM SHALL reutilizar ese mismo `access_token` entre llamadas sucesivas sin volver a invocar `POST /authenticate`; WHEN el margen preventivo ha sido alcanzado o superado, THE SYSTEM SHALL renovar el token antes de ejecutar la petición; y WHEN múltiples llamadas concurrentes coinciden sin token válido o requiriendo renovación, THE SYSTEM SHALL realizar una única petición `POST /authenticate` compartida (single-flight). Verificable con un test unitario usando reloj inyectado y llamadas concurrentes en paralelo.
- **R4**: IF una petición autenticada recibe `401 Unauthorized` (`docs/tive/api.md` § Autenticación y cuenta y § Códigos de error), THEN THE SYSTEM SHALL invalidar el token cacheado, obtener un nuevo token mediante `POST /authenticate` y reintentar la petición original exactamente una vez con el nuevo `Authorization: Bearer <access_token>`; IF el reintento vuelve a responder `401`, THEN THE SYSTEM SHALL fallar con un error tipado de autenticación sin entrar en bucle infinito. Verificable con un test unitario simulando `401` seguido de `200` y `401` seguido de `401`.

### Cabeceras, paginación y control de tráfico

- **R5**: WHEN el cliente invoca cualquier operación de envíos, dispositivos o actualización de alertas (`docs/tive/api.md` § Autenticación y cuenta), THE SYSTEM SHALL enviar las cabeceras `Authorization: Bearer <access_token>` y `x-tive-account-id` con el entero de cuenta configurado; y WHEN invoca `GET /Accounts`, THE SYSTEM SHALL enviar `Authorization: Bearer <access_token>` sin exigir `x-tive-account-id`. Verificable con un test unitario que inspecciona las cabeceras enviadas por cada operación.
- **R6**: WHEN el cliente ejecuta una operación de listado paginado (`GET /Shipments`, `GET /Shipments/{shipmentId}/trackerData`, `GET /Shipments/{shipmentId}/alerts`, `GET /Devices`, `GET /Devices/{deviceId}/alerts`, `GET /Accounts`), THE SYSTEM SHALL acotar `PageSize` a un máximo de `50` (`docs/tive/api.md` § Paginación), acumular los elementos de `data` y, WHILE la respuesta incluya un campo `next` no vacío, SHALL solicitar las páginas sucesivas hasta que `next` esté ausente o vacío, normalizando el origen de `next` al de `baseUrl` si difiere en esquema (ej. `http://` → `https://`, según `docs/tive/api.md` § Dudas a confirmar) y abortando con error si detecta un bucle (`next` repetido). Verificable con un test unitario de 3 páginas concatenadas, tope de `PageSize` y detección de bucle.
- **R7**: THE SYSTEM SHALL limitar proactivamente las peticiones salientes por endpoint lógico (y cuenta, salvo `GET /Accounts` que es por IP según `docs/tive/api.md` § Rate limits) a un máximo de 100 solicitudes por ventana de 60 segundos; y IF la API responde `429 Too Many Requests`, THEN THE SYSTEM SHALL esperar al menos el tiempo indicado en el encabezado `Retry-After` (segundos) —o el backoff por defecto si falta— y reintentar la petición hasta el máximo de reintentos configurado. Verificable con un test unitario con reloj/espera inyectados que comprueba la demora exacta de `Retry-After` y el freno al alcanzar 100 req/min.
- **R8**: IF la API responde un código `4xx` distinto de `401` y `429` (`400`, `403`, `404` según `docs/tive/api.md` § Códigos de error), THEN THE SYSTEM SHALL NO reintentar la petición y SHALL lanzar un error tipado (`TiveApiError`) con el código HTTP; IF responde `5xx` o se produce un error de red o timeout (`TIVE_API_TIMEOUT_MS`), THEN THE SYSTEM SHALL esperar (backoff) y reintentar hasta el máximo de reintentos configurado antes de lanzar el error tipado. Verificable con tests unitarios para `400`/`403`/`404` (1 solo intento) y `500`/`503`/timeout (reintentos con espera).

### Operaciones del cliente y tolerancia de esquema

- **R9**: THE SYSTEM SHALL exponer métodos tipados en el puerto de dominio para: listar cuentas (`GET /Accounts`), listar envíos (`GET /Shipments` con filtros opcionales `States`, `Start`, `End`, `ShipmentIds`), obtener envío (`GET /Shipments/{shipmentId}`) y estado de envío (`GET /Shipments/{shipmentId}/status`), obtener telemetría de envío (`GET /Shipments/{shipmentId}/trackerData` con `Start`, `End`, `FilterByProcessingTime`), obtener alertas de envío (`GET /Shipments/{shipmentId}/alerts` con `Start`, `End`), listar y consultar dispositivos (`GET /Devices`, `GET /Devices/{deviceId}`, `GET /Devices/{deviceId}/status`) y alertas de dispositivo (`GET /Devices/{deviceId}/alerts` con `Start` obligatorio y `End` opcional), formateando parámetros de fecha `Date` en ISO 8601 UTC `YYYY-MM-DDTHH:mm:ssZ` (`docs/tive/api.md` § Fechas de la API) y tolerando propiedades omitidas, `null` o campos adicionales desconocidos en las respuestas (`docs/tive/api.md` § URL base y alcance). Verificable con tests unitarios de serialización de query params, formato de fechas y tolerancia de campos extra/`null`.
- **R10**: WHEN se invoca la actualización del estado de resolución de una alerta con `shipmentId`, `alertId` y `status` (`0` = `NotStarted`, `1` = `InProgress`, `2` = `Resolved` según `docs/tive/api.md` § Actualizar el estado de resolución), THE SYSTEM SHALL enviar `PUT <baseUrl>/Shipments/{shipmentId}/alerts/{alertId}/status` con `x-tive-account-id`, `Authorization: Bearer ...` y cuerpo JSON `{"status": <0|1|2>}`, aceptando `200` sin cuerpo; IF se pasa `3` (`AutoResolved`, reservado a Tive) u otro valor inválido, THEN THE SYSTEM SHALL rechazar la llamada localmente sin hacer petición HTTP. Verificable con tests unitarios para `0`/`1`/`2` con `200` vacío y rechazo local de `3`.

### Seguridad y arquitectura

- **R11**: THE SYSTEM SHALL garantizar que ningún error lanzado ni mensaje de diagnóstico del módulo `tive-api` ni de `config` contenga `TIVE_CLIENT_SECRET`, `access_token` ni el valor completo de la cabecera `Authorization`. Verificable con un test unitario que provoca errores de autenticación, `4xx`, `5xx` y `ConfigError` y aserta ausencia de secretos en `error.message` y `error.stack`.
- **R12**: THE SYSTEM SHALL organizar `apps/api/src/tive-api/` según [[../../docs/architecture|architecture]]: interfaces de puerto, tipos y errores de dominio en `domain/` sin dependencias externas ni de `infrastructure/`; y la implementación HTTP concreta (gestión de token, paginación, rate limiter, transporte) en `infrastructure/`, cumpliendo automáticamente `apps/api/src/architecture.test.ts` (R8 de `project-foundation`). Verificable ejecutando `architecture.test.ts` tras añadir el módulo `tive-api`.

## Fuera de alcance

- Persistencia en Postgres de envíos, lecturas o alertas (feature #2 `data-model` y #6 `event-worker`).
- Conciliación periódica, checkpoints y cálculo de huecos (features #7 `reconciliation` y #8 `gap-detection`).
- Sincronización bidireccional desde incidencias hacia Tive y rutas HTTP propias de la API para el tablero (features #9 `auth-roles` y #10 `alert-status-sync`).
- Captura de payloads reales en vivo contra `api.tive.com` (depende de credenciales reales y feature #4 `webhook-live-test`); todos los tests de esta feature usan transporte HTTP falso/inyectado.
- Endpoints de webhooks en la API de Tive (`POST /Webhooks/.../VerifySignature`, gestión de suscripciones de webhook de `docs/tive/webhook.md`).

## Preguntas abiertas

> Dudas abiertas por `docs/tive/api.md` § Dudas a confirmar y decisiones de frontera con #1/#7/#10. Cada pregunta incluye la propuesta por defecto adoptada en [[design]].

1. **Identificador de envío y alerta en rutas REST (`shipmentId` vs `publicShipmentId`, `alertId`)**: `docs/tive/api.md` (§ Envíos y § Dudas a confirmar) indica `publicShipmentId` en `GET /Shipments/{shipmentId}`, pero falta confirmar contra payloads reales (#4) qué ID usan `trackerData`, `alerts` y `PUT .../status`, así como la equivalencia entre `Alert.AlertId` del webhook (`docs/tive/webhook.md` § Dudas a confirmar) y el `alertId` REST.
   - **Propuesta por defecto**: El cliente acepta `shipmentId: string` y `alertId: string` opacos tal como los pasa el caller (codificados con `encodeURIComponent` en la ruta), delegando la elección `publicShipmentId` vs `shipmentId` a #4/#7.
2. **Esquema y filtros en `next` de paginación (`GET /Shipments` y listados)**: `docs/tive/api.md` (§ Paginación y § Dudas a confirmar) señala que los ejemplos muestran `http://` en `next` frente a la base `https://`, y queda por confirmar si `next` conserva filtros (`States`, `Start`, `End`) y si `GET /Shipments` acepta `PageNumber`.
   - **Propuesta por defecto**: Enviar `PageSize` (máx 50) y los filtros iniciales en la primera petición; para páginas siguientes usar la URL `next` devuelta por Tive normalizando únicamente su origen (`scheme://host`) al de `baseUrl` configurado.
3. **Esquema exacto y nulabilidad de mediciones/alertas REST y cuerpo `200` del `PUT`**: `docs/tive/api.md` (§ Actualizar el estado de resolución y § Dudas a confirmar) indica que el `200` del `PUT` figura sin esquema de cuerpo en la referencia pública y que la nulabilidad exacta de `trackerData` y `alerts` se confirmará en #4.
   - **Propuesta por defecto**: Modelar los DTOs de respuesta en `domain` con las propiedades documentadas y tolerancia a campos ausentes/`null`/extra (sin validación estricta que rompa ante campos nuevos), y aceptar `200` con cuerpo vacío en el `PUT`.
4. **Carga de configuración de Tive frente al arranque actual de la API (`apps/api/src/config/config.ts`)**: `loadConfig` actualmente solo exige `DATABASE_URL` (R9 de `project-foundation`). Exigir `TIVE_CLIENT_ID`, `TIVE_CLIENT_SECRET` y `TIVE_ACCOUNT_ID` al arrancar rompería entornos donde aún no hay credenciales de Tive o los tests existentes de R9.
   - **Propuesta por defecto**: Exponer `loadTiveConfig(env)` dedicada (o sección opcional en `Config` validada solo al construir el cliente Tive) que lanza `ConfigError` si falta/es inválida alguna variable de Tive, manteniendo intacto `loadConfig` para arranque sin Tive.
5. **Presupuesto de reintentos y tope de espera para `429` y `5xx`**: `docs/tive/api.md` (§ Rate limits y § Códigos de error) indica respetar `Retry-After` en `429` y esperar en `5xx`, sin fijar un límite de reintentos.
   - **Propuesta por defecto**: Hasta 3 reintentos para `5xx`/errores transitorios con backoff exponencial configurable (base 500 ms) y hasta 3 reintentos para `429` respetando `Retry-After` (con funciones de reloj y `sleep` inyectables para tests rápidos).

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
