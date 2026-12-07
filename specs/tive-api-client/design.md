---
feature: "tive-api-client"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[tive-api-client]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Las decisiones ligadas a las Preguntas abiertas de [[requirements]] están marcadas "(propuesta)".

## Decisiones técnicas

- **Puertos y tipos puros en `domain/`** (`apps/api/src/tive-api/domain/`):
  Define la interfaz `TiveApiClient`, los tipos de parámetros/filtros (`ListShipmentsParams`, `TimeRangeParams`, `AlertResolutionStatus` con `0 | 1 | 2`), tipos de respuesta tolerantes a campos extra/`null` (propuesta 3) y errores de dominio (`TiveApiError`, `TiveAuthError`, `TiveRateLimitError`). Cero imports de HTTP o infraestructura. → R9, R10, R12
- **Cliente HTTP con `fetch` nativo de Node 26 en `infrastructure/`**:
  Sin añadir dependencias externas HTTP; `HttpTiveApiClient` recibe por constructor la configuración validada, un `fetch` inyectable (por defecto `globalThis.fetch`), un reloj `now()` y una función `sleep(ms)` inyectables para probar caché, expiración, `429`/`Retry-After`, `5xx` y rate limiting de forma determinista y rápida sin red real. → R2, R3, R4, R7, R8, R12
- **Gestor de token single-flight**:
  Componente interno de infraestructura (`TiveTokenProvider`) que guarda `{ accessToken, expiresAtMs }` y una promesa en vuelo (`inFlight: Promise<string> | null`). Si hay peticiones concurrentes que necesitan token o renovación preventiva (`now() >= expiresAtMs - refreshMarginMs`), todas esperan la misma promesa `POST /authenticate` con `FormData` (`client_id`, `client_secret`, `grant_type=client_credentials`). Ante `401` invalida el token cacheado, pide uno nuevo (también single-flight) y reintenta una sola vez. → R2, R3, R4
- **Paginador siguiendo `next` y tope `PageSize <= 50`**:
  Fija `PageSize = Math.min(requested ?? 50, 50)`, acumula `data[]`, sigue `next` mientras exista y no sea vacío, reescribiendo su origen (`protocol + host`) al de `baseUrl` si difiere (propuesta 2), y mantiene un `Set<string>` de URLs visitadas para cortar bucles infinitos. → R6
- **Rate limiter preventivo por ventana deslizante (100 req/min)**:
  Registro de timestamps por clave (`endpoint` + `accountId`, o `endpoint` solo para `/Accounts`) en ventana de 60 000 ms; si se alcanzan 100 peticiones en la ventana, espera hasta que expire la más antigua antes de despachar. Complementado con reintento reactivo ante `429` usando `Retry-After` (segundos) y backoff exponencial ante `5xx` (propuesta 5). → R7, R8
- **Configuración dedicada `loadTiveConfig` + `CONFIG_ENV_VARS` / `.env.example`** (propuesta 4):
  `apps/api/src/config/config.ts` expone `loadTiveConfig(env)` (junto con el listado de variables de entorno de Tive) sin romper el arranque actual de `/health` ni los tests R9 existentes de `project-foundation`. Todos los errores de config y cliente omiten secretos (`TIVE_CLIENT_SECRET`, `access_token`, `Authorization`). → R1, R11
- **Formateo de fechas e IDs opacos**:
  Helpers puros para serializar `Date` a `YYYY-MM-DDTHH:mm:ssZ` (sin milisegundos) y codificar `shipmentId` / `alertId` / `deviceId` con `encodeURIComponent` (propuesta 1). → R9, R10

## Archivos afectados

- `apps/api/src/tive-api/domain/tive-types.ts` — tipos de envíos, mediciones, dispositivos, alertas, paginación y `AlertResolutionStatus` (`0 | 1 | 2`). **domain**.
- `apps/api/src/tive-api/domain/tive-errors.ts` — errores tipados (`TiveApiError`, `TiveAuthError`, `TiveRateLimitError`) sin secretos. **domain**.
- `apps/api/src/tive-api/domain/tive-api-client.ts` — interfaz puerto `TiveApiClient`. **domain**.
- `apps/api/src/tive-api/infrastructure/tive-token-provider.ts` — obtención `multipart/form-data`, caché, renovación preventiva y single-flight. **infrastructure**.
- `apps/api/src/tive-api/infrastructure/tive-rate-limiter.ts` — límite preventivo de 100 req/min por cuenta y endpoint. **infrastructure**.
- `apps/api/src/tive-api/infrastructure/http-tive-api-client.ts` — implementación de `TiveApiClient` (cabeceras, paginación `next`, `401`, `429`, `4xx`/`5xx`, timeout). **infrastructure**.
- `apps/api/src/tive-api/infrastructure/*.test.ts` — tests unitarios con `node:test` y `fetch`/reloj/`sleep` falsos. **infrastructure**.
- `apps/api/src/config/config.ts` y `apps/api/src/config/config.test.ts` — `loadTiveConfig` y validación de variables de entorno de Tive. **infrastructure**.
- `.env.example` y `docs/conventions.md` — documentación de `TIVE_CLIENT_ID`, `TIVE_CLIENT_SECRET`, `TIVE_ACCOUNT_ID`, `TIVE_API_BASE_URL`, `TIVE_API_TIMEOUT_MS`, `TIVE_TOKEN_REFRESH_MARGIN_S`.

## Alternativas descartadas

- **Usar `axios` / `undici` directo como dependencia nueva**: Node 26 incluye `fetch` y `FormData` nativos con `AbortSignal.timeout`, evitando dependencias externas innecesarias.
- **Rechazar respuestas de Tive con validación estricta de esquema (ej. Zod estricto)**: `docs/tive/api.md` advierte que Tive omite campos `null` y añade campos nuevos; una validación estricta rompería ante evoluciones de la API o dudas pendientes de #4.
- **Exigir credenciales de Tive en `loadConfig` al arrancar la API**: impediría arrancar `GET /health` o correr tests de #1/#2/#3 sin credenciales de Tive configuradas.
- **Paginar calculando `PageNumber` manualmente en lugar de seguir `next`**: `docs/tive/api.md` (§ Paginación y § Dudas a confirmar) advierte que `GET /Shipments` no documenta `PageNumber` explícitamente y recomienda seguir `next`.
