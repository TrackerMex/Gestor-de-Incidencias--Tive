# Evidencia local de TIV-1

Las muestras corresponden a la [fase 1 de webhook-live-test](../../specs/webhook-live-test/requirements.md#fase-1--prueba-local). Los ejemplos HTTP fueron generados en el repo y se firmaron en el entorno local con la clave provisionada. Las respuestas REST proceden de lecturas reales de la cuenta de prueba, saneadas antes de guardarlas. Las filas marcadas con #24 proceden de una lectura de solo GET de un envío activo de la cuenta Omnisource ([tive-location-mapping](../../progress/explore_tive-location-mapping.md), 2026-12-09), saneada con las mismas reglas.

## Origen local

| Ejemplo JSON | Contexto | Resultado HTTP y persistencia |
| --- | --- | --- |
| [local/tracker.json](local/tracker.json) | Tracker sin envío | 200 y una fila con `source = 'webhook'` |
| [local/shipment.json](local/shipment.json) | Lectura con contexto de envío | 200 y una fila con `source = 'webhook'` |
| [local/alert.json](local/alert.json) | Apertura de alerta ficticia | 200 y una fila con `source = 'webhook'` |

Cada fila coincidió con el JSON enviado y se localizó por el `receipt_id` de esa solicitud. Los controles sin firma y con el cuerpo cambiado después de firmarlo devolvieron 401. La cola conservó sus tres filas y el directorio de respaldo siguió vacío. [Contrato de firma](../../docs/tive/webhook.md#firma-x-tive-signature) · [Receptor](../../specs/webhook-receiver/requirements.md)

## Respuestas REST reales

| Operación | Estado | Muestra y observación |
| --- | --- | --- |
| `POST /authenticate` | 200 | OAuth `client_credentials`. El token se usó en memoria. |
| `GET /Accounts` | 200 | El listado devolvió `data[].accountId` numérico y `data[].accountName` de tipo string. Se seleccionó la cuenta Test. |
| `GET /Devices` | 200 | [rest/devices.json](rest/devices.json). Lista paginada con `data` de objetos y metadatos de página numéricos. Se vio un `lastLocation` anidado en el listado. |
| `GET /Devices/{deviceId}` | 200 | [rest/device.json](rest/device.json). Se observaron `batteryPercent` como string, `measurementInterval` y `transmissionInterval` como números, y `alertPresetIds` como array. Los intervalos anonimizados no indican unidad ni frecuencia real. |
| `GET /Devices/{deviceId}/alerts` | 200 | [rest/device-alerts.json](rest/device-alerts.json). `data` vacío en las 24 h consultadas para el dispositivo de prueba. La forma y fechas de una alerta no se pudieron verificar. |
| `GET /Shipments` | 200 | [rest/shipments.json](rest/shipments.json). `data` vacío sin filtros y sin envíos en las consultas de control para estados activo y completado. Quedaron sin verificar el detalle, la telemetría y las alertas de un envío. |
| `GET /Shipments/{shipmentId}/trackerData` (#24) | 200 | [rest/shipment-tracker-data.json](rest/shipment-tracker-data.json). Tres de los 32 puntos de una ventana de 4 h, en orden ascendente. La ubicación va en la raíz del punto: `coordinates.latitude` y `coordinates.longitude` (números), `location` (string con la dirección formateada) y `locationMethod` (`gps`, `wifi` o `cel` en minúsculas). Un punto sin ubicación omite las tres claves, no las pone a `null`. La hora de la lectura es `measurementTime` (`YYYY-MM-DDTHH:mm:ssZ`); `processTime` lleva cinco o seis decimales. Las medidas van en la raíz como números (`temperature`, `humidity`, `light`, `battery`, `motion`, `acceleration*`) y faltan en algunos puntos. No hay `pressure` ni precisión de ubicación, y la página única no trajo `next`. |
| `GET /Devices/{deviceId}` (#24) | 200 | [rest/device-last-location.json](rest/device-last-location.json). `lastLocation` con `coordinates.latitude`/`longitude`, `address` como objeto (`street`, `sublocality`, `locality`, `state`, `country`, `postalCode`; algunos vacíos) y `locationMethod`, más `shareLocation*` y `labels`. `lastLocation` no lleva fecha. `currentShipment` da `shipmentId` y `publicShipmentId` del envío actual. |
| `GET /Shipments/{shipmentId}/status` (#24) | 200 | [rest/shipment-status.json](rest/shipment-status.json). `currentLocation` con `coordinates` y `address` como objeto, sin `sublocality` ni `locationMethod`. Las medidas son `currentTemperature`, `currentHumidity` y `currentLight`, y las distancias `totalDistance`, `distanceTravelled` y `distanceRemaining`. `lastUpdatedAt`, `startedAt` y `departedAt` llevan `Z`. |
| `GET /Shipments/{shipmentId}/alerts` (#24) | 200 | [rest/shipment-alerts.json](rest/shipment-alerts.json). Dos de las 10 alertas de la ventana. `details[].location` trae `coordinates`, `formattedAddress` (string) y `locationMethod` (`Unknown`). La raíz de la alerta tiene `shipmentId` con otro identificador y `publicShipmentId` igual al `shipmentId` de la ruta. `statusChanges[].createdAt` usa `+00:00` y de uno a tres decimales. |

La consulta de la cuenta omite `x-tive-account-id`. Las lecturas de dispositivos y envíos usan el ID seleccionado mediante el cliente de #5. Las páginas de la prueba no incluyeron `next` y las respuestas muestreadas no aportaron marcas temporales con las que verificar precisión, unidad, zona o extremos de ventanas REST. [Autenticación y cuenta](../tive/api.md#autenticación-y-cuenta) · [Dudas de la API](../tive/api.md#dudas-a-confirmar-con-payloads-reales-feature-4)

## Anonimización y reproducción

Los derivados REST preservan los campos, la estructura, los tipos, los booleanos y las diferencias entre valores nulos y campos ausentes. Los strings y números que identifican o describen operaciones se han sustituido. Los alias coinciden entre archivos cuando el valor de origen coincide. Las coordenadas se sustituyen por valores ficticios, las URL por un dominio reservado y las fechas válidas, si aparecen, se desplazan sin cambiar la zona ni el formato. Los números de página y otros números de las muestras son ilustrativos. Se excluyen credenciales, firmas y cabeceras sensibles. El mapa de sustituciones y las respuestas originales viven en memoria durante la ejecución. Los ejemplos locales contienen datos ficticios.

Desde la raíz del worktree, con Postgres local en marcha y las credenciales ya disponibles en `.env`:

```sh
node --env-file=.env --import=./tooling/alias-hook.ts apps/api/src/verification/webhook-live-account.ts
node --env-file=.env --import=./tooling/alias-hook.ts apps/api/src/verification/webhook-live-phase1.ts
```

Los scripts importan con el alias `@/`, así que necesitan el hook `--import=./tooling/alias-hook.ts`. El primer comando guarda el ID de Test solo en `.env`. El segundo ejecuta las pruebas HTTP locales en una base temporal migrada y vuelve a generar las muestras REST de las lecturas que se hayan podido realizar. Antes de versionar una nueva captura, revisar claves, ubicaciones y valores con el mismo criterio de privacidad. Los scripts muestran únicamente resultados y estados HTTP con rutas parametrizadas.

Las muestras de #24 salieron de un script de un solo uso, no versionado. Su transporte solo admitía `POST /authenticate` y `GET` de cinco rutas parametrizadas, sin redirecciones y con un tope de 10 peticiones. Hizo 6, todas con 200: las cuatro de la tabla, el token y `GET /Devices/{deviceId}/status`, que no se versiona y cuya forma se describe en el [reporte de exploración](../../progress/explore_tive-location-mapping.md). En esas muestras los strings sustituidos empiezan en `muestra-200` y los números en `20000`, para no confundirlos con los alias de la cuenta Test. Las coordenadas son ficticias, de la forma `10.0xx` y `-20.0xx`. Las fechas se desplazan 400 días con la misma hora, precisión y zona. Se conservan los valores de enumeración (`locationMethod`, `type`, `reasons`) y se sustituyen las direcciones, los nombres y los identificadores. Un mismo valor de origen tiene el mismo alias en las cuatro muestras: `location` en `trackerData` y `formattedAddress` en las alertas coinciden.

## Evidencias diferidas

La exposición HTTPS, el Run Test de Tive y las entregas firmadas por Tive de los tres flujos corresponden a la fase 2. La equivalencia de los IDs REST y webhook, la aceptación del PUT, y el comportamiento de reintentos quedan sin verificar.
