# impl: tive-api-client
Fecha: 2026-12-07 · Rama: `TIV-5-tive-api-client` (worktree `.worktrees/impl-tive-api-client/`)
Spec aprobada: `specs/tive-api-client/requirements.md` (`status: approved`, casilla humana 2026-12-07).

## Archivos creados
- `apps/api/src/config/tive-config.test.ts` — R1 (valores/defectos, errores sin valores, `CONFIG_ENV_VARS`).
- `apps/api/src/tive-api/domain/tive-errors.ts` — `TiveApiError` (+`status`), `TiveAuthError`, `TiveRateLimitError`, sin secretos en mensajes.
- `apps/api/src/tive-api/domain/tive-types.ts` — DTOs tolerantes (todo opcional) y tipos de parámetros (`ListShipmentsParams`, `DeviceAlertsParams`, `AlertResolutionStatus = 0|1|2`…).
- `apps/api/src/tive-api/domain/tive-api-client.ts` — puerto `TiveApiClient` (10 operaciones).
- `apps/api/src/tive-api/infrastructure/tive-transport.ts` — `FetchFn` inyectable (defecto `globalThis.fetch`), `TiveClock` (`now`/`sleep`) y reloj real.
- `apps/api/src/tive-api/infrastructure/tive-token-provider.ts` (+ `.test.ts`, R2/R3) — `POST /authenticate` multipart sin `revoke_existing_tokens`, parseo de `expires_in` string|número, caché con margen preventivo y single-flight, `invalidate()`.
- `apps/api/src/tive-api/infrastructure/tive-rate-limiter.ts` (+ `.test.ts`, R7) — ventana deslizante 100 req/60 s por `método + plantilla + cuenta`, reloj inyectado.
- `apps/api/src/tive-api/infrastructure/tive-request.ts` (+ `.test.ts`, R4/R5/R7/R8) — ejecutor: cabeceras, `AbortSignal.timeout`, 401→invalida+renueva+1 reintento, 429 con `Retry-After` tolerante y tope 60 s (máx. 3), 5xx/red/timeout con backoff 500/1000/2000 (máx. 3), 4xx sin reintento.
- `apps/api/src/tive-api/infrastructure/http-tive-api-client.ts` (+ `.test.ts`, R5/R6/R9/R10) — operaciones tipadas, paginación siguiendo `next` con reescritura de origen y corte de bucle, `PageSize ≤ 50`, fechas `YYYY-MM-DDTHH:mm:ssZ`, IDs opacos con `encodeURIComponent`, mapeo tolerante, PUT de resolución con validación local.
- `apps/api/src/tive-api/infrastructure/tive-secret-hygiene.test.ts` (R11) — 401/400/500/red + `ConfigError` sin `client_secret`, tokens ni `Authorization` en mensaje ni stack.
- `apps/api/src/tive-api/tive-api-module.test.ts` (R12) — presencia de `domain/` e `infrastructure/`, ausencia de `application/`, aislamiento de `domain/`.

## Archivos modificados
- `apps/api/src/config/config.ts` — `loadTiveConfig` + `TiveClientConfig` (`TIVE_CLIENT_ID/SECRET` obligatorios, `ACCOUNT_ID` entero positivo int32, base URL validada http(s), timeouts con defectos); `loadConfig` intacto. `CONFIG_ENV_VARS` +6.
- `.env.example` y `docs/conventions.md` — las 6 variables documentadas con ejemplos no secretos (AGENTS.md §4).
- `specs/tive-api-client/traceability.md` — 12/12 filas completas, sin "pendiente".

## Requisitos cubiertos
- R1: test `apps/api/src/config/tive-config.test.ts::R1…`, commit `50569d0`
- R2: test `…/tive-token-provider.test.ts::R2…`, commit `964cf28`
- R3: test `…/tive-token-provider.test.ts::R3…`, commit `964cf28`
- R4: test `…/tive-request.test.ts::R4…`, commit `ae099e6`
- R5: tests `…/http-tive-api-client.test.ts::R5…` (+ `R5 (ejecutor)`), commits `e16700d` (+ `ae099e6`)
- R6: test `…/http-tive-api-client.test.ts::R6…`, commit `e16700d`
- R7: tests `tive-rate-limiter.test.ts::R7…` + `tive-request.test.ts::R7…`, commit `ae099e6`
- R8: test `tive-request.test.ts::R8…`, commit `ae099e6`
- R9: test `http-tive-api-client.test.ts::R9…`, commit `e16700d`
- R10: test `http-tive-api-client.test.ts::R10…`, commit `90cd3a1`
- R11: test `tive-secret-hygiene.test.ts::R11…`, commit `90cd3a1`
- R12: test `tive-api-module.test.ts::R12…`, commit `b5d9c54`

## Decisiones de diseño
- Sin dependencias HTTP nuevas: `fetch`/`FormData`/`AbortSignal.timeout` nativos de Node 26; todo lo externo (transporte, reloj, espera) inyectado. Ninguna llamada a la API real en ningún test (dobles + `Response` reales).
- `TiveTokenProvider` no reintenta `POST /authenticate`: un 401 de credenciales es definitivo (`TiveAuthError`); la renovación reactiva vive en el ejecutor.
- Un solo contador de reintentos por petición en el ejecutor (el 401 consume un turno del bucle); tope efectivo: 1 intento inicial + hasta 3 reintentos por causa, sin bucles infinitos.
- `Retry-After` ausente/inválido → backoff exponencial de la tanda (500 ms…); HTTP-date en el pasado → espera 0; todo acotado a 60 000 ms.
- Clave del limitador configurable por plantilla; `GET /Accounts` no lleva cuenta (límite por IP según la referencia).
- Mapeo tolerante por coerción (`asString/asNumber/asBoolean/asStringArray`): lo desconocido se ignora, lo ausente/`null` es `undefined`; `raw`/`legs`/`customFields` se pasan tal cual si existen.
- `main.ts` NO se tocó: la instancia única compartida (decisión 6) corresponde a #7/#10, que aún no existen; cablearla ahora dejaría un cliente sin consumidores y exigiría credenciales al arrancar.
- Sin cambios en `health/`, `db/`, `config` existente, `feature_list.json`, `STATUS.md` ni `progress/current.md`. Sin variables de entorno nuevas fuera de las 6 documentadas.
- `docs/conventions.md` no necesitó filas nuevas de arquitectura: la variante "módulo sin `application/`" ya está admitida en `docs/architecture.md`.

## Verificación de la entrega
`./init.sh` en el worktree: exit 0 (10 s; `Tests pasados (9 s)`).
```
✅ Tests pasados (9 s)
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```
Suites: apps/api unit 122/122 (72 previas + 50 nuevas), raíz unit 24/24, apps/api integración 52/52, raíz integración 4/4; `fail 0`, `skipped 0` en todas. Typecheck estricto verde.
`graphify update .` ejecutado (sin `graphify-out/graph.json` previo: no hubo consultas previas; el grafo quedó actualizado e ignorado por git).

## Notas para el reviewer
- La spec no se contradice en nada implementable en #5; los puntos que tocan otras features quedan anotados como fuera de alcance.
- R12 pasó en verde a la primera salvo un bug del propio test (comparaba rutas con basenames; rojo genuino, corregido). La fase roja de aislamiento la cubrió además `architecture.test.ts` de #1, que sigue pasando y escanea `tive-api/domain/` automáticamente.
- R9/R10: los DTO mapean solo los campos documentados en `docs/tive/api.md`; el resto se ignora sin fallar (aislamiento de las dudas de #4).
- Revisar especialmente: `performTiveRequest` (contadores de reintento y fusión de cabeceras), `rewriteNext` (nunca envía `Bearer` a otro host) y que ningún mensaje de error incluya valores (test R11 con marcadores).
