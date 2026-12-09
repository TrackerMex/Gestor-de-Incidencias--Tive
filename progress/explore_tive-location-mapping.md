# explore: tive-location-mapping

Fecha: 2026-12-09 (rama `TIV-24-tive-location-mapping`)

Feature #24 (TIV-24, `pending`, P1). Se confirma la forma real con una lectura de solo GET autorizada por el humano el 2026-12-09. Las muestras anonimizadas están en `docs/payloads/rest/`. Sus filas y las reglas de saneado están en `docs/payloads/README.md`.

## Lectura de Tive hecha

- Se leyó un envío activo de Omnisource: el de la lectura local más reciente, que figura en `reconciliation_active_shipment_context`. Se usó también su dispositivo.
- La lectura la hizo un script de un solo uso fuera del repo. Usó `fetch` con un transporte propio que solo admitía `POST /authenticate` y `GET` de 5 rutas parametrizadas. Además prohibía las redirecciones (`redirect: 'error'`), limitaba el origen a `https://api.tive.com/public/v3` y cortaba a las 10 peticiones. Abortaba si `TIVE_READ_ONLY` no era `true`. Las credenciales se cargaron con `--env-file=.env`. No se imprimieron.
- **6 peticiones, todas 200, sin 4xx ni 429:**

  | # | Petición | Estado |
  | --- | --- | --- |
  | 1 | `POST /authenticate` | 200 |
  | 2 | `GET /Shipments/{shipmentId}/trackerData` (`Start` = última lectura local − 4 h, `End` = + 5 min, `PageSize=50`) | 200 |
  | 3 | `GET /Devices/{deviceId}` | 200 |
  | 4 | `GET /Devices/{deviceId}/status` | 200 |
  | 5 | `GET /Shipments/{shipmentId}/status` | 200 |
  | 6 | `GET /Shipments/{shipmentId}/alerts` (misma ventana, `PageSize=50`) | 200 |

- Las peticiones 4 y 6 van más allá del mínimo pedido. Se hicieron porque `mapLocation` también sirve a `mapAlertDetail.location` y a `mapDeviceStatus`, y sin ellas no se podía saber qué campos se pierden. Además de las dos muestras pedidas se versionaron `shipment-status.json` y `shipment-alerts.json`, porque «Consultar en Tive» llama a esos dos endpoints. `GET /Devices/{id}/status` no se versiona; su forma se describe abajo.
- Las respuestas originales solo estuvieron en memoria. A disco solo fue lo anonimizado. Se validó que las cuatro muestras no contienen ningún string fuera de `muestra-N`, `""`, fechas desplazadas o enumeraciones, ni números reales.

## Forma real

### `GET /Shipments/{id}/trackerData` → `docs/payloads/rest/shipment-tracker-data.json`

Página con `totalRecords`, `pageNumber`, `pageSize` y `data[]`, sin `next` porque hubo una sola página. Trajo 32 puntos en orden ascendente de `measurementTime`. Cada punto es **plano**, con la ubicación repartida en tres claves de la raíz:

| Clave | Tipo | Presencia en los 32 puntos |
| --- | --- | --- |
| `deviceId` | string (numérico) | 32 |
| `deviceName` | string | 32 |
| `measurementTime` | string `YYYY-MM-DDTHH:mm:ssZ` | 32. Coincide **exactamente** con `readings.entry_time` en las 32 filas locales del envío. |
| `processTime` | string con 5 o 6 decimales y `Z` | 32. No coincide con `entry_time`. |
| `coordinates` | objeto `{ latitude, longitude }` (números con 4 a 6 decimales) | 31; 1 ausente |
| `location` | **string**: la dirección formateada, la misma que `formattedAddress` de las alertas | 31; 1 ausente |
| `locationMethod` | string en minúsculas: `gps`, `wifi` o `cel` | 31; 1 ausente |
| `temperature`, `humidity`, `battery`, `accelerationG/X/Y/Z` | número | 29; 3 ausentes |
| `light` | número | 31 |
| `motion` | número entero | 32 |

- El punto sin ubicación es el primero del envío. **Omite** `coordinates`, `location` y `locationMethod`; ninguna viene a `null`.
- Hay puntos parciales que solo traen `light` y `motion`, pero conservan la ubicación.
- No hay `pressure`, ni precisión o `accuracy`, ni fecha propia de la ubicación. La hora de la ubicación es la del punto.

### `GET /Devices/{id}` → `docs/payloads/rest/device-last-location.json`

`lastLocation` es un objeto:

- `coordinates.latitude` y `coordinates.longitude`: números.
- `address`: **objeto** con `street`, `sublocality`, `locality`, `state`, `country` y `postalCode`, todos strings. Algunos llegan vacíos (`""`).
- `locationMethod`: `gps`.
- `shareLocation`, `shareLocationExternally` e `includeCollaboratorsWhenSharing`: booleanos.
- `labels`: `[]`.

No lleva fecha. El dispositivo trae también `currentShipment { shipmentId, publicShipmentId }`. En el listado `GET /Devices` (`devices.json`), `lastLocation` falta en algunos dispositivos.

### `GET /Devices/{id}/status` (no versionado)

- `currentLocation` tiene la misma forma que `lastLocation`, con `address` como objeto y `locationMethod`.
- `isAttachedToShipment` y `shipmentId` (el ID de la ruta).
- `lastUpdatedAt` llega **sin zona** (`YYYY-MM-DDTHH:mm:ss`).
- Medidas: `temperature`, `humidity`, `light`, `motion`, `acceleration`, `batteryPowerPercent` y `estimatedBatteryLifeMinutes`.
- No trae `deviceId`.

### `GET /Shipments/{id}/status` → `docs/payloads/rest/shipment-status.json`

- `shipmentId` es el de la ruta, y `publicShipmentId` es otro ID más corto.
- `currentLocation` trae `coordinates` y `address` como objeto, **sin** `sublocality` ni `locationMethod`.
- Distancias: `totalDistance`, `distanceTravelled` y `distanceRemaining`.
- Fechas con `Z`: `lastUpdatedAt`, `startedAt` y `departedAt`.
- `startedByUser` y `completedByUser` (string, a veces `""`).
- Medidas: `currentTemperature`, `currentHumidity` y `currentLight`.

### `GET /Shipments/{id}/alerts` → `docs/payloads/rest/shipment-alerts.json`

- `details[].location` trae `coordinates { latitude, longitude }`, `formattedAddress` (string), `locationMethod` (`Unknown`, con mayúscula), `shareLocation*` y `labels`.
- En la raíz de la alerta, **`shipmentId` es otro identificador** (36 caracteres) y `publicShipmentId` es igual al `shipmentId` de la ruta.
- `statusChanges[].createdAt` usa `+00:00` y de 1 a 3 decimales.

## Qué lee hoy cada función y qué se pierde

Archivo: `apps/api/src/tive-api/infrastructure/http-tive-api-client.ts`.

| Función | Lee | Forma real | Se pierde |
| --- | --- | --- | --- |
| `mapTrackerPoint` (L147-160) | `latitude` y `longitude` en la raíz; `entryTime ?? measurementTime ?? dateTime`; `temperature`, `humidity`, `light`, `battery` por sus alternativas | `coordinates.latitude/longitude`, `location` (string) y `locationMethod` | Coordenadas, dirección y método. El resto se lee bien: la hora sale de `measurementTime` y las medidas de sus alternativas. `TrackerDataPoint` (`tive-types.ts:69-79`) no tiene campos de dirección ni de método. |
| `mapLocation` (L57-67) | `name`, `latitude` y `longitude` en la raíz; `asString(address ?? formattedAddress)`; `method ?? locationMethod` | Coordenadas en `coordinates.*`; `address` es objeto en dispositivo y estado, y `formattedAddress` es string en alertas | Las coordenadas siempre. La dirección cuando es objeto, porque `??` no salta un objeto y `asString` devuelve `undefined`. Sí recoge `formattedAddress` de las alertas y `locationMethod`. |
| `mapAlertDetail.location` (L69-79, vía `mapLocation`) | Lo de arriba | `coordinates`, `formattedAddress` y `locationMethod` | Las coordenadas. En la base local, los 153 `details[].location` de `alerts.raw` solo tienen `address` y `method` (`Unknown`). |
| `mapDevice` (L162-172) | `deviceId`, `deviceName`, `accountId`, `batteryPercent` (string → número) y `transmissionInterval` | Además `lastLocation` y `currentShipment` | **No lee ninguna ubicación.** `Device` (`tive-types.ts:81-89`) no tiene ese campo. |
| `mapDeviceStatus` (L174-188) | `currentLocation` vía `mapLocation`, `batteryPercent` y `deviceId` | `currentLocation` (clave correcta), `batteryPowerPercent` y ningún `deviceId` | Coordenadas y dirección por `mapLocation`, la batería y el `deviceId`. **No tiene llamadores en producción** (solo tests). |
| `mapShipmentStatus` (L133-145) | `temperatureCelsius ?? temperature`, `humidity…`, `light…`, `pressure…`, `totalDistanceKm ?? routeDistanceLeftInKm`… | `currentTemperature`, `currentHumidity`, `currentLight`, `totalDistance`, `distanceTravelled`, `distanceRemaining` y `currentLocation` | Todo salvo `lastUpdatedAt`. Ver riesgo R1. |

`reconciliation-rest-mapper.ts`, en `mapTrackerReading` (L21-43):

- L37-38 copia `point.latitude` y `point.longitude`, que hoy siempre son `undefined`.
- L39-40 fija `locationAddress: null` y `locationMethod: null`.
- L41 guarda `raw: point`: es el `TrackerDataPoint` **ya mapeado**, no el JSON de Tive. En la base, las 2780 filas `api` solo tienen en `raw` las claves `deviceId`, `entryTime`, `temperatureCelsius`, `humidityPercent`, `lightLux` y `batteryPercent`. **La ubicación no se puede recuperar desde la base: hay que volver a leer Tive.**

**Corrección al diagnóstico del leader:**

- `mapDevice` no lee `currentLocation`. Es `mapDeviceStatus` quien lo lee, y esa es la clave real de `GET /Devices/{id}/status`. La pérdida está dentro de `mapLocation`: coordenadas anidadas y dirección como objeto.
- «Consultar en Tive» (`GetTiveLive`, `apps/api/src/incidents/application/get-tive-live.use-case.ts`) no llama ni a `getDevice` ni a `getDeviceStatus`. Llama a `getShipmentStatus` y `getShipmentAlerts`, y `TiveLiveView` (`incidents/domain/tive-live.ts`) no tiene ubicación. `getDevice` solo lo usa la conciliación (`run-reconciliation-round.use-case.ts:349`, intervalo de transmisión).
- En `trackerData` las coordenadas no están en `lastLocation` ni en un objeto `location`. Están en `coordinates`, en la raíz del punto, y ahí `location` es la dirección en texto.

## Webhook de tracker

- `normalizeReading` (`apps/api/src/processing/domain/normalize.ts:68-98`) lee `Location.Latitude`, `Location.Longitude`, `Location.FormattedAddress` y `Location.LocationMethod`, en PascalCase y con las coordenadas planas dentro de `Location`.
- Coincide con `docs/tive/webhook.md` § «Objeto de ubicación», que también describe `Address` como objeto y `Accuracy`, aunque no se leen. También coincide con `docs/payloads/local/tracker.json`, que es ficticio.
- Las lecturas de webhook **sí guardarían** latitud, longitud, dirección y método. No hay ninguna entrega real que lo confirme: `tive_events_raw` = 0 en local.
- El webhook y la REST tienen formas distintas, así que no conviene compartir el mapeador.

## Cómo se guardan las lecturas

- `DrizzleReadingStore.upsert` (`apps/api/src/processing/infrastructure/drizzle-reading-store.ts:16-41`) hace `INSERT … ON CONFLICT (device_id, entry_time) DO NOTHING`. Devuelve `'inserted'` o `'duplicate'`. La restricción única es `readings_device_entry_unique`.
- **Una relectura de la misma ventana ignora la fila existente: no la actualiza.** Aunque se arregle el mapeo, las 2780 filas `api` (31 envíos, 0 con ubicación, del 2026-12-02 19:29 al 2026-12-09 18:59 UTC) seguirían sin ubicación.
- La clave encaja: `measurementTime` coincide al segundo con `entry_time` (32/32). Una relectura cae siempre sobre la misma fila sin duplicar.
- La conciliación solo vuelve a leer desde el cursor de cada envío menos el solape (`run-reconciliation-round.use-case.ts:233-237`). Hay 36 checkpoints `reconciliation:shipment:*` abiertos. Sin reiniciarlos, o sin un camino aparte, no vuelve a pedir ventanas antiguas.
- `readings` tiene disparadores `AFTER UPDATE` por sentencia que hacen `pg_notify('dashboard_invalidate')` si hay filas. Una actualización fila a fila de unas 2800 lecturas en autocommit produciría unas 2800 invalidaciones de la consola. Conviene hacerlo por lotes o en una transacción.

**Qué haría falta para recuperar sin duplicar**:

1. Un upsert que rellene la ubicación al chocar con la clave, por ejemplo con `ON CONFLICT … DO UPDATE SET latitude = COALESCE(readings.latitude, EXCLUDED.latitude)`, y lo mismo para `longitude`, `location_address` y `location_method`, con un `WHERE` que solo actúe si la fila guardada no tiene ubicación y la nueva sí. Ese upsert no debe pisar valores de webhook. Además debe seguir devolviendo `'inserted'` solo en inserciones reales, por ejemplo con `RETURNING (xmax = 0)`, porque el contador `readings` del resumen de la conciliación depende de ello.
2. Volver a leer las ventanas ya guardadas. Hay dos opciones:
   - (a) Un relleno puntual por envío con lecturas sin ubicación, con ventana `[min(entry_time), max(entry_time)]`.
   - (b) Reiniciar los checkpoints para que la siguiente ronda use el lookback inicial de 168 h.

   El coste estimado es de unas 68 páginas de `trackerData` (`ceil(n/50)` por envío), por debajo del límite de 100/min por endpoint.

## Qué muestra la consola

Toda la ubicación de la consola sale de la tabla `readings`:

- **`readTelemetry`** (`drizzle-dashboard-repository.ts:583-615`) devuelve `location { entryTime, latitude, longitude, address }`. Es la última lectura del dispositivo en la ventana con latitud y longitud válidas, y su `address` puede ser `null`. Tipo: `TelemetryLocation` (`dashboard/domain/dashboard-types.ts:104-109`).
- **Detalle** (`apps/web/src/pages/Detail.svelte:603-609`) muestra `loc.address`. Si `address` es `null`, pone «Sin datos de ubicación» **aunque haya coordenadas**. Por eso hay que rellenar también `location_address`; no bastan las coordenadas.
- **Mapa Leaflet del panel de contexto** (`apps/web/src/components/ContextPanel.svelte:68-79`) centra el mapa en `location.latitude/longitude`.
- **Mapa de alertas abiertas** (`apps/web/src/components/OpenAlertsMap.svelte`, en la consola y en el Modo muro) llama a `getTelemetry` por incidencia (`room-data.ts:110-129`). Pinta un marcador y muestra la dirección, o las coordenadas si no hay dirección.
- **Búsqueda del listado** (`drizzle-dashboard-repository.ts:89` y `122-126`) busca por la `location_address` de la **última lectura del dispositivo, aunque sea `null`**. Si la última lectura no trae ubicación, la búsqueda por dirección falla aunque la anterior sí la tuviera.
- La API no expone el método de ubicación a la consola.

## Riesgos y ambigüedades

- **R1, fuera del alcance declarado de #24.** `mapShipmentStatus` no casa con la forma real (`currentTemperature`, etc.). `GetTiveLive.asShipment` recibiría todas las medidas como `undefined`, devolvería `null` y daría `tive_no_data`. Probablemente, «Consultar en Tive» nunca muestra el estado del envío con Omnisource. Se deduce del código y del payload; no se ha probado en la app.
- **R2, fuera del alcance declarado.** `GetTiveLive` filtra las alertas con `alert.shipmentId === undefined || alert.shipmentId === shipmentId`. En la REST real, `alert.shipmentId` es otro identificador, y el ID de la ruta viene en `publicShipmentId`. Probablemente, «Consultar en Tive» responde siempre `tive_alert_not_found`. La conciliación no se ve afectada, porque `mapShipmentAlert` usa el ID de la consulta.
- **R3.** En `trackerData` la clave `location` es un **string**, pero en alertas y dispositivos es un objeto. Un mapeador común no debe dar por hecho el tipo.
- **R4.** El método no es uniforme. `trackerData` y los dispositivos usan minúsculas (`gps`, `wifi`, `cel`), las alertas `Unknown` y el webhook, según la documentación, `LocationMethod` sin valores observados. Si la consola llega a mostrarlo, hay que normalizarlo o rotularlo.
- **R5.** La dirección en objeto (`lastLocation.address`, `currentLocation.address`) necesita una regla para formar el texto: orden, separador y campos vacíos. La de `trackerData` y las alertas ya viene formateada.
- **R6.** Las coordenadas `0, 0` deben tratarse como dato. El filtro de la consola solo exige el rango, así que con el arreglo no hay problema. Ojo con mapeadores que usen comprobaciones de verdad.
- **R7.** La API del puerto 3000 sigue conciliando con el código actual: de 2775 lecturas se pasó a 2780 durante esta exploración. El relleno tiene que cubrir también lo que entre hasta el despliegue del arreglo.
- **R8.** Con la opción (b), los checkpoints con lookback de 168 h ya no cubren las lecturas más antiguas, del 2026-12-02 19:29: están en el borde de los 7 días. Una ventana explícita, la opción (a), no tiene ese problema.
- **R9.** No se sabe si Tive sigue sirviendo `trackerData` de envíos ya completados. Los 36 checkpoints locales están abiertos, así que hoy no afecta.
- **R10.** Los tests usan fixtures con la forma supuesta: `http-tive-api-client.test.ts` (puntos con `latitude` en la raíz y `getDeviceStatus` con `batteryPercent`) y las pruebas de la conciliación. Hay que pasarlos a la forma de `docs/payloads/rest/`.
- **R11, menor.** Los comandos de reproducción de `docs/payloads/README.md` (`node --env-file=.env apps/api/src/verification/webhook-live-*.ts`) no pasan `--import=./tooling/alias-hook.ts`. Desde #23 los imports `@/` lo necesitan, así que esos comandos fallarían.

## Preguntas para el humano

1. **«Consultar en Tive»**: ¿de dónde sale la ubicación actual?
   - (a) `currentLocation` de `GET /Shipments/{id}/status`, que ya se pide: 0 peticiones más, sin método, y la hora sería `lastUpdatedAt` del estado.
   - (b) `lastLocation` de `GET /Devices/{id}`, como dice el criterio: 1 petición más por consulta, sin fecha, y `TiveLiveLink` tendría que traer el `deviceId`.
   - (c) `currentLocation` de `GET /Devices/{id}/status`: 1 petición más, con método y con `lastUpdatedAt` sin zona.
2. ¿Entran R1 y R2 en #24, que toca el mismo cliente y la misma vista, o van en otra feature?
3. ¿Con qué mecanismo se recuperan las lecturas: (a) un relleno puntual con ventana explícita o (b) el reinicio de checkpoints? ¿Puede la recuperación hacer las unas 70 lecturas GET a Tive que estima este informe, con `TIVE_READ_ONLY=true`?
4. ¿Debe `readings.raw` de la REST guardar el JSON original del punto, como hace el webhook con su payload, en vez del `TrackerDataPoint` mapeado? Facilitaría futuras recuperaciones sin volver a pedir datos a Tive.
5. ¿Con qué formato se muestra la dirección cuando llega como objeto? ¿Se muestra el método de ubicación en la consola?

## Recomendación (sin implementar)

- **Mapeo REST.**
  - En `tive-types.ts`, añadir `locationAddress` y `locationMethod` a `TrackerDataPoint`, y `lastLocation?: DeviceLocation` a `Device`.
  - `mapTrackerPoint` debe leer `coordinates.latitude/longitude`, con la raíz como respaldo tolerante, `location` solo si es string y `locationMethod`.
  - `mapLocation` debe leer `coordinates.*` con la raíz como respaldo. Si `address` es string o hay `formattedAddress`, usa ese texto; si `address` es objeto, compone el texto según la regla de la pregunta 5. También lee `locationMethod`.
  - `mapDevice` debe leer `lastLocation`.
  - Los tests deben partir de las muestras de `docs/payloads/rest/`: `shipment-tracker-data.json`, `device-last-location.json`, `shipment-status.json` y `shipment-alerts.json`.
- **Conciliación.** `mapTrackerReading` debe copiar dirección y método.
- **Persistencia.** Pasar el upsert a «rellenar la ubicación si falta», sin pisar valores existentes y sin cambiar la semántica de `'inserted'`. Añadir un relleno idempotente y por lotes de las lecturas `api` sin ubicación, con ventana explícita por envío y la cantidad de peticiones acotada. Comprobar al final que `count(*)` de `readings` no cambia.
- **«Consultar en Tive».** Ampliar `TiveLiveView` con una ubicación `{ latitude, longitude, address, method?, observedAt? }` desde la fuente que elija el humano, y mostrarla en `TiveLivePanel.svelte`.
- **Verificación en local.**
  - Con `TIVE_READ_ONLY=true`, ejecutar el relleno contra Omnisource y comprobar en la base que `count(*) filter (where latitude is null)` baja de forma importante en `source='api'`. Al menos queda el primer punto de cada envío, que viene sin ubicación.
  - En la consola, el detalle debe mostrar la dirección y el mapa, y el Modo muro, los marcadores.
