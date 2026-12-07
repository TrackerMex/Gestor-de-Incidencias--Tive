---
feature: "tive-api-client"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[tive-api-client]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.

## Decisiones técnicas

- **Módulo `tive-api/` sin capa `application/`**:
  `apps/api/src/tive-api/` define solo `domain/` e `infrastructure/` (sin casos de uso propios en `application/`, ya que el puerto `TiveApiClient` lo consumen directamente los casos de uso de #7 `reconciliation` y #10 `alert-status-sync`). Cumple `architecture.test.ts` y cuenta con un test de presencia del módulo. → R12
- **Puertos y tipos puros en `domain/`** (`apps/api/src/tive-api/domain/`):
  Define la interfaz `TiveApiClient`, los tipos de parámetros/filtros (`ListShipmentsParams`, `TimeRangeParams`, `AlertResolutionStatus` con `0 | 1 | 2`), DTOs tolerantes a propiedades omitidas/`null`/extra y errores de dominio (`TiveApiError`, `TiveAuthError`, `TiveRateLimitError`). Cero imports de HTTP o infraestructura. → R9, R10, R12
- **Cliente HTTP con `fetch` nativo de Node 26 en `infrastructure/`**:
  Sin añadir dependencias externas HTTP; `HttpTiveApiClient` recibe por constructor la configuración validada, un `fetch` inyectable (por defecto `globalThis.fetch`), un reloj `now()` y una función `sleep(ms)` inyectables para probar caché, expiración, `429`/`Retry-After`, `5xx` y rate limiting de forma determinista y rápida sin red real. → R2, R3, R4, R7, R8, R12
- **Gestor de token single-flight**:
  Componente interno de infraestructura (`TiveTokenProvider`) que guarda `{ accessToken, expiresAtMs }` y una promesa en vuelo (`inFlight: Promise<string> | null`). Si hay peticiones concurrentes que necesitan token o renovación preventiva (`now() >= expiresAtMs - refreshMarginMs`), todas esperan la misma promesa `POST /authenticate` con `FormData` (`client_id`, `client_secret`, `grant_type=client_credentials`, sin `revoke_existing_tokens` o en `false`). Ante `401` en una petición autenticada invalida el token cacheado, pide uno nuevo (también single-flight) y reintenta una sola vez; si el reintento o `POST /authenticate` responde `401`, lanza `TiveAuthError` sin reintentar. → R2, R3, R4
- **Paginador siguiendo `next` y tope `PageSize <= 50`**:
  Fija `PageSize = Math.min(requested ?? 50, 50)`, serializa `ShipmentIds` separado por comas y `States` como parámetros repetidos en la primera petición, acumula `data[]`, sigue `next` mientras exista y no sea vacío, reescribiendo su origen completo (`scheme://host[:port]`) al de `baseUrl` para no enviar nunca el `Bearer` a otro host, y mantiene un `Set<string>` de URLs visitadas para cortar bucles infinitos. → R6, R9
- **Rate limiter preventivo por ventana deslizante (100 req/min) y reintentos**:
  Registro de timestamps por clave `método + plantilla de ruta + cuenta` (p. ej. `GET /Shipments/{id}/trackerData` + `accountId`, o sin cuenta para `GET /Accounts`) en ventana de 60 000 ms; si se alcanzan 100 peticiones en la ventana, espera hasta que expire la más antigua antes de despachar. Ante `429` parsea `Retry-After` de forma tolerante (segundos o HTTP-date) acotado por un tope configurable (por defecto `60000` ms) y reintenta hasta `3` veces. Ante `5xx`/red/timeout reintenta hasta `3` veces con backoff exponencial desde 500 ms. Ante `4xx` distinto de `401`/`429` no reintenta y lanza `TiveApiError`. → R7, R8
- **Raíz de composición única (`main.ts`)**:
  `apps/api/src/main.ts` creará **una sola** instancia de `HttpTiveApiClient` y la inyectará en los módulos consumidores (#7 y #10), asegurando que token y limitador se compartan en todo el proceso (réplicas múltiples quedan fuera de alcance). → R3, R7
- **Configuración dedicada `loadTiveConfig` + `CONFIG_ENV_VARS` / `.env.example`**:
  `apps/api/src/config/config.ts` expone `loadTiveConfig(env)` y registra las variables de Tive en `CONFIG_ENV_VARS` sin alterar `loadConfig(env)` (que sigue exigiendo solo `DATABASE_URL` y es compatible con la sección opcional de ingesta de #3). Todos los errores de config y cliente omiten secretos (`TIVE_CLIENT_SECRET`, `access_token`, `Authorization`). El merge de `config.ts`, `.env.example` y `docs/conventions.md` se secuencia con #3. → R1, R11
- **Formateo de fechas e IDs opacos**:
  Helpers puros para serializar `Date` a `YYYY-MM-DDTHH:mm:ssZ` (sin milisegundos) y codificar `shipmentId` / `alertId` / `deviceId` con `encodeURIComponent`, aislando tras `TiveApiClient` la duda de #4 sobre equivalencia de IDs. → R9, R10

## Archivos afectados

- `apps/api/src/tive-api/domain/tive-types.ts` — tipos de envíos, mediciones, dispositivos, alertas, paginación y `AlertResolutionStatus` (`0 | 1 | 2`). **domain**.
- `apps/api/src/tive-api/domain/tive-errors.ts` — errores tipados (`TiveApiError`, `TiveAuthError`, `TiveRateLimitError`) sin secretos. **domain**.
- `apps/api/src/tive-api/domain/tive-api-client.ts` — interfaz puerto `TiveApiClient`. **domain**.
- `apps/api/src/tive-api/infrastructure/tive-token-provider.ts` — obtención `multipart/form-data`, caché, renovación preventiva y single-flight. **infrastructure**.
- `apps/api/src/tive-api/infrastructure/tive-rate-limiter.ts` — límite preventivo de 100 req/min por `método + plantilla + cuenta`. **infrastructure**.
- `apps/api/src/tive-api/infrastructure/http-tive-api-client.ts` — implementación de `TiveApiClient` (cabeceras, paginación `next`, `401`, `429`, `4xx`/`5xx`, timeout). **infrastructure**.
- `apps/api/src/tive-api/infrastructure/*.test.ts` — tests unitarios por requisito/operación y test de presencia/aislamiento de `tive-api/domain/`. **infrastructure**.
- `apps/api/src/config/config.ts` y `apps/api/src/config/config.test.ts` — `loadTiveConfig` y `CONFIG_ENV_VARS`. **infrastructure**.
- `.env.example` y `docs/conventions.md` — documentación de `TIVE_CLIENT_ID`, `TIVE_CLIENT_SECRET`, `TIVE_ACCOUNT_ID`, `TIVE_API_BASE_URL`, `TIVE_API_TIMEOUT_MS`, `TIVE_TOKEN_REFRESH_MARGIN_S`.

## Alternativas descartadas

- **Usar `axios` / `undici` directo como dependencia nueva**: Node 26 incluye `fetch` y `FormData` nativos con `AbortSignal.timeout`, evitando dependencias externas innecesarias.
- **Rechazar respuestas de Tive con validación estricta de esquema (ej. Zod estricto)**: `docs/tive/api.md` advierte que Tive omite campos `null` y añade campos nuevos; una validación estricta rompería ante evoluciones de la API o dudas pendientes de #4.
- **Exigir credenciales de Tive en `loadConfig` al arrancar la API**: impediría arrancar `GET /health` o correr tests de #1/#2/#3 sin credenciales de Tive configuradas.
- **Paginar calculando `PageNumber` manualmente en lugar de seguir `next`**: `docs/tive/api.md` (§ Paginación y § Dudas a confirmar) advierte que `GET /Shipments` no documenta `PageNumber` explícitamente y recomienda seguir `next`.
