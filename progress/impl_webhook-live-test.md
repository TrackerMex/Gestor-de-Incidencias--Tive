# Implementación de webhook-live-test (TIV-1, fase 1)

Fecha de sesión: 2026-12-08

## Archivos entregados

- `apps/api/src/verification/webhook-live-account.ts` descubre la cuenta Test con OAuth y `GET /Accounts` y actualiza el `.env` local.
- `apps/api/src/verification/webhook-live-phase1.ts` ejecuta los controles de receptor y las lecturas REST. `webhook-live-local.ts`, `webhook-live-rest.ts` y `webhook-live-evidence.ts` contienen el montaje aislado, el transporte acotado y la anonimización.
- `apps/api/src/verification/webhook-live-rest.test.ts` y `webhook-live-local.integration.test.ts` comprueban el contrato.
- `docs/payloads/` contiene el índice, tres ejemplos HTTP locales y cuatro derivados de respuestas REST.
- `specs/webhook-live-test/traceability.md` enlaza tests y evidencias de R1–R6 y marca R7–R12 como diferidos.

## Requisitos cubiertos

| Requisito | Evidencia |
| --- | --- |
| R1 | Tres POST al listener de loopback con la clave provisionada. Cada uno devolvió 200. Se consultó la fila por `receipt_id` y se comprobaron origen y JSON. |
| R2 | Un POST sin firma y otro con los bytes cambiados devolvieron 401. Postgres mantuvo el mismo número de filas y el directorio de respaldo siguió vacío. |
| R3 | `POST /authenticate` y `GET /Accounts` devolvieron 200. Account ID guardado solo en el `.env` del worktree. El cliente #5 completó lecturas autenticadas de la cuenta seleccionada. |
| R4 | 200 al listar y consultar dispositivos, listar envíos y consultar alertas del dispositivo en una ventana de 24 h. El listado de envíos estaba vacío también con los filtros de control Activo y Completado. El detalle, la telemetría y las alertas de envío quedan sin verificar por falta de datos. El listado de alertas del dispositivo tampoco devolvió elementos. |
| R5 | El [índice](../docs/payloads/README.md) distingue los ejemplos locales de las respuestas REST reales y de las entregas de la fase diferida. |
| R6 | Se revisaron los derivados y sus metadatos. Pasó la comprobación de ausencia de credenciales y cabeceras sensibles, que el ID de cuenta no es el real y que las ubicaciones y valores de texto de los derivados se sustituyeron. Los originales se procesaron en memoria. |

## Decisiones de diseño

- El receptor, el almacén y las migraciones son los del proyecto. La prueba usa el montaje HTTP de `createApp` en loopback, una base de prueba propia y un directorio privado temporal. Se eliminan al terminar.
- Tive devolvió `accountName`, mientras que el mapeo de cuentas de #5 lee `name`. El adaptador de descubrimiento traduce ese campo en esta campaña, sin cambiar el cliente de aplicación.
- El transporte local bloquea escrituras y otros orígenes, limita el número de solicitudes, espacia las llamadas y toma una sola página de datos por lectura. Conserva la forma de las respuestas para el índice. Las lecturas usan OAuth y el ID de cuenta seleccionada.
- R7–R12, incluidos despliegue, Run Test y entregas reales, siguen diferidos. Esta ejecución no hizo PUT ni cambios de configuración en Tive.

## Verificación de la entrega

- `pnpm install --frozen-lockfile` y typecheck de `@tive/api` completados.
- Nueve de nueve tests focalizados, incluidos REST, privacidad, índice, demo y R1/R2 con Postgres local.
- `pnpm typecheck` completado en todo el workspace antes de añadir el comando demo. El typecheck de la API volvió a pasar con ese comando.
- La ejecución real de `webhook-live-phase1.ts` pasó los controles de R1–R3. La cobertura de R4 es la descrita en la tabla.
- La revisión del índice y sus siete muestras se complementó con `git diff --check` y la comprobación de que `.env` está ignorado por Git.
- El primer `./init.sh` tuvo dos colisiones de bases compartidas. La repetición con una base exclusiva pasó esos grupos y llegó a 95 pruebas Playwright verdes. El grupo de extensiones no pudo arrancar en esa ejecución porque su puerto fijo estaba ocupado. Las seis pruebas de extensiones pasaron al repetirlas con el puerto libre. Los 101 casos de Playwright pasaron entre la ejecución aislada y la repetición focalizada. El comando completo no terminó en verde en una sola ejecución.

## Cómo enviar ejemplos firmados al receptor local

Desde la raíz del worktree, con Postgres migrado y la API local levantada con `TIVE_WEBHOOK_SECRET`, `INGESTION_SPOOL_DIR` y el worker activo, ejecutar:

```sh
pnpm --filter @tive/api webhook:demo
```

El comando lee `.env`, usa el puerto de la API (`PORT` o 3000), firma en memoria y envía tracker, envío y alerta a `127.0.0.1`. Si la API se arrancó con un puerto distinto al de `.env`, indicar ese mismo puerto como variable de entorno, por ejemplo `PORT=3001 pnpm --filter @tive/api webhook:demo`. La alerta tiene fecha actual e ID nuevo en cada ejecución. Con el trabajador activo abre una incidencia para `demo-device-a` en el tablero local conectado a esa API. La prueba de extremo a extremo confirmó HTTP 200 en los tres envíos y una incidencia abierta en una base aislada.

Para arrancar una API de demostración con la integración REST de Tive deshabilitada, usar `TIVE_CLIENT_ID= TIVE_CLIENT_SECRET= INGESTION_SPOOL_DIR="$PWD/data/webhook-demo-spool" WORKER_ENABLED=true pnpm --filter @tive/api start` desde esa misma raíz. En otra terminal, iniciar el tablero con `pnpm --filter @tive/web dev` y abrir la URL que imprime Vite. Si la API usa otro puerto, arrancar Vite con `API_PROXY_TARGET` apuntando a esa dirección local.

## Notas para el reviewer

Los archivos en `docs/payloads/local/` son ejemplos ficticios. Los de `docs/payloads/rest/` documentan formas observadas, con valores reemplazados. La diferencia de tipo de `batteryPercent` y la presencia de `transmissionInterval` se registraron como observaciones, sin inferir su unidad. La tabla de trazabilidad deja el hash al leader, que hará el commit.
