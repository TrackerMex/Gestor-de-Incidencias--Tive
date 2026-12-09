# API pública v3 de Tive

## URL base y alcance

Las rutas de esta referencia son relativas a `https://api.tive.com/public/v3`. Cubren la consulta de envíos y trackers, la recuperación de telemetría y alertas y la actualización del estado de resolución. Tive puede omitir propiedades con valor null y recomienda tolerar campos nuevos al leer las respuestas. [REST API Overview](https://developers.tive.com/docs/rest-api-overview)

## Autenticación y cuenta

- `POST /authenticate`. Envía `client_id` y `client_secret` (string) y `grant_type=client_credentials` (string, valor por defecto). La guía muestra el cuerpo como `multipart/form-data`. La referencia incluye `revoke_existing_tokens` (booleano, por defecto `false`). El `200` devuelve un objeto con `access_token`, `token_type` (`Bearer`) y `expires_in` (en segundos, como string `"3600"` en el ejemplo). La duración documentada es de una hora. El endpoint también documenta `401`. [Authentication](https://developers.tive.com/docs/authentication) · [Authenticate](https://developers.tive.com/reference/authenticate)
- Envía el token en `Authorization: Bearer <access_token>`. Al vencer, solicita otro con las mismas credenciales. El ejemplo de expiración muestra `401` con `WWW-Authenticate` que incluye `error="invalid_token"`. [Authentication](https://developers.tive.com/docs/authentication)
- Las operaciones de envíos y dispositivos de abajo requieren `x-tive-account-id` (`int32`) con un ID de cuenta al que tengan acceso las credenciales. Se puede consultar en la plataforma o mediante `GET /Accounts`, que devuelve una lista paginada de cuentas de la organización. Ese listado acepta `IncludeDisabledAccounts` (booleano, por defecto `true`), `PageSize` y `PageNumber` (`int32`). [Accounts](https://developers.tive.com/docs/account) · [List Accounts](https://developers.tive.com/reference/list-accounts)

## Envíos

| Método y ruta | Parámetros específicos | Forma del `200` y fuente |
| --- | --- | --- |
| `GET /Shipments` | `States` (array de string: `Upcoming`, `Active`, `Completed`), `Start` y `End` (date-time UTC, filtran por inicio o finalización), `ShipmentIds` (array de string, la referencia indica IDs separados por coma), `PageSize` (int32). Véase paginación para `PageNumber`. | Página con envíos en `data`. [List Shipments](https://developers.tive.com/reference/list-shipments) · [Pagination](https://developers.tive.com/docs/pagination) |
| `GET /Shipments/{shipmentId}` | `shipmentId` (string, obligatorio). La guía indica usar `publicShipmentId` en este segmento. | Objeto de envío. El ejemplo incluye `shipmentId`, `publicShipmentId`, `deviceIds`, `shipmentLegs`, `customFields`, `autoComplete`, `autoCompleteHoursDelay`, `sharedUrl`, `isShared`, `isStarted`, `isDeparted` e `isCompleted`. Cada tramo incluye modo, origen y destino, fechas, ETA y presets de alerta. [Retrieve a Shipment](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid) · [Shipment Details](https://developers.tive.com/docs/view-shipment-details) |
| `GET /Shipments/{shipmentId}/trackerData` | `shipmentId` (string, obligatorio), `Start`, `End` (date-time UTC), `PageSize`, `PageNumber` (int32) y `FilterByProcessingTime` (booleano, por defecto `false`). Con `true` el rango filtra por transmisión y procesamiento. Con `false` filtra por hora del registro. | Página de mediciones de ubicación, temperatura, humedad, presión, luz, movimiento y batería. [Get Shipment Tracker Data](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-trackerdata) · [Shipment Data](https://developers.tive.com/docs/shipment-data) |
| `GET /Shipments/{shipmentId}/status` | `shipmentId` (string, obligatorio), `loadTemperatureCalculations` (booleano, por defecto `false`) y `degreeMinutesMinTemp`, `degreeMinutesMaxTemp` (double). El booleano solicita `MeanKineticTemperature`, `StandardDeviationTemperature` y `DegreeMinutesTemperature`. | Estado con última medición, distancias total, recorrida y restante, fechas del envío y valores de temperatura, luz, humedad y presión. [Retrieve Shipment Status](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-status) · [Shipment Data](https://developers.tive.com/docs/shipment-data) |

**Forma confirmada en #24.** Cada punto de `trackerData` trae las coordenadas en `coordinates.latitude` y `coordinates.longitude`, la dirección como texto en `location` y el método (`gps`, `wifi`…) en `locationMethod`, en la raíz del punto. Un punto puede venir sin ubicación. [Muestra](../payloads/rest/shipment-tracker-data.json). El estado del envío trae `currentTemperature`, `currentHumidity`, `currentLight` y `currentLocation`, con `coordinates` y `address` como objeto (`street`, `locality`, `state`, `postalCode`, `country`) y sin método. [Muestra](../payloads/rest/shipment-status.json).

En `trackerData` y en la consulta de alertas del envío, `Start` toma por defecto la fecha de inicio del envío y `End` la fecha de finalización si el envío terminó o la hora actual en otro caso. [Get Shipment Tracker Data](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-trackerdata) · [Get Shipment Alerts](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-alerts)

## Trackers

En la API, los trackers se consultan como `Devices`. Las rutas con `deviceId` requieren un string y aceptan el ID o el nombre del dispositivo. [Devices](https://developers.tive.com/docs/devices)

| Método y ruta | Parámetros específicos | Forma del `200` y fuente |
| --- | --- | --- |
| `GET /Devices` | `PageSize` y `PageNumber` (int32). | Página con objetos de dispositivo en `data`. [List Devices](https://developers.tive.com/reference/list-devices) · [Devices](https://developers.tive.com/docs/devices) |
| `GET /Devices/{deviceId}` | `deviceId` en ruta. | Objeto con `deviceId`, `deviceName`, `accountId`, `deviceOwner`, `batteryPercent`, `description`, `powerButtonEnabled`, `gpsEnabled`, `wifiEnabled`, `measurementInterval`, `transmissionInterval`, `estimatedBatteryLifeMinutes` y `alertPresetIds` en el ejemplo. [Retrieve a Device](https://developers.tive.com/reference/retrieve-a-device) · [Devices](https://developers.tive.com/docs/devices) |
| `GET /Devices/{deviceId}/status` | `deviceId` en ruta. | Objeto con `currentLocation` (nombre, coordenadas, dirección y método), `isAttachedToShipment`, `shipmentId`, `lastUpdatedAt`, `temperature`, `humidity`, `pressure`, `light`, `motion`, `acceleration`, `batteryPercent` y `estimatedBatteryLifeMinutes` en el ejemplo. [Retrieve Device Status](https://developers.tive.com/reference/retrieve-device-status) · [Device Data](https://developers.tive.com/docs/device-data) |

**Forma confirmada en #24.** `lastLocation` del dispositivo trae `coordinates`, `address` como objeto (`street`, `sublocality`, `locality`, `state`, `postalCode`, `country`) y `locationMethod`. El cliente compone la dirección con las partes no vacías, en ese orden. Un dispositivo sin `lastLocation` no tiene ubicación. [Muestra](../payloads/rest/device-last-location.json). El estado del dispositivo no tiene muestra versionada: trae `currentLocation` con la forma de `lastLocation` y la batería en `batteryPowerPercent`.

## Consultar alertas

| Método y ruta | Parámetros específicos | Forma del `200` y fuente |
| --- | --- | --- |
| `GET /Shipments/{shipmentId}/alerts` | `shipmentId` (string, obligatorio), `Start` y `End` (date-time UTC, opcionales), `PageSize` y `PageNumber` (int32). | Página de alertas con cuenta, dispositivo, envío, disparador y detalles. La guía describe `type`, `value`, `dateTime`, `reasons` (`Created`, `Latest`, `Closed`) y `location` en los detalles. [Get Shipment Alerts](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-alerts) · [Shipment Data](https://developers.tive.com/docs/shipment-data) |
| `GET /Devices/{deviceId}/alerts` | `deviceId` (string, obligatorio, ID o nombre), `Start` (date-time UTC, obligatorio), `End` (date-time UTC, por defecto la hora actual), `PageSize` y `PageNumber` (int32). | Página de alertas activadas por los presets asociados al dispositivo. [Get Device Alerts](https://developers.tive.com/reference/get-device-alerts) · [Device Data](https://developers.tive.com/docs/device-data) |

**Forma confirmada en #24.** Cada fase de `details` trae `location` con `coordinates`, `formattedAddress` y `locationMethod`. En la alerta, `shipmentId` es otro identificador de Tive y `publicShipmentId` es el ID del envío de la ruta: «Consultar en Tive» acepta la alerta si cualquiera de los dos coincide con el envío consultado, o si no trae ninguno. [Muestra](../payloads/rest/shipment-alerts.json).

## Actualizar el estado de resolución

`PUT /Shipments/{shipmentId}/alerts/{alertId}/status` requiere los dos segmentos de ruta como string, `x-tive-account-id` como int32 y un cuerpo JSON con `status` (int32). La descripción del endpoint admite `NotStarted` = `0`, `InProgress` = `1` y `Resolved` = `2`. El esquema enumera también `3`, pero la descripción reserva `AutoResolved` (`3`) a Tive. El `200` indica que se actualizó el estado. En la referencia pública el `200` figura sin esquema de cuerpo. También documenta `400`, `401`, `404` y `500`. [Update alert status](https://developers.tive.com/reference/put_public-v3-shipments-shipmentid-alerts-alertid-status)

Tive describe el estado de resolución como una decisión operativa. Una alerta puede seguir activa mientras persista la condición del sensor, aunque el estado de resolución sea `Resolved`. [Alert Resolution](https://support.tive.com/en-us/alert-resolution)

## Paginación

`pageNumber` y `pageSize` son enteros opcionales. La primera página es `1`. El tamaño por defecto y máximo es `50`. La guía indica que un tamaño mayor vuelve a `50`. La respuesta contiene `totalRecords`, `pageNumber`, `pageSize` (enteros) y `data` (array). `next` y `previous` contienen URLs cuando existe la página respectiva y se omiten en el extremo correspondiente. [Pagination](https://developers.tive.com/docs/pagination)

## Fechas de la API

Para fechas en cuerpos y parámetros, la guía indica strings ISO 8601 en UTC con formato `YYYY-MM-DDTHH:mm:ssZ`. Los ejemplos de algunas respuestas omiten el sufijo de zona. [Timestamps](https://developers.tive.com/docs/timestamps) · [Device Data](https://developers.tive.com/docs/device-data)

## Rate limits

Tive publica un límite de **100 solicitudes por minuto por cuenta y endpoint**, compartido entre las credenciales de la organización que usen el mismo `x-tive-account-id`. La guía cita Accounts y Standardized Carriers como excepciones que se cuentan por IP. [Rate Limiting](https://developers.tive.com/docs/rate-limiting)

| Encabezado | Significado documentado |
| --- | --- |
| `x-rate-limit-limit` | Ventana del límite. La muestra tiene `1m`. |
| `x-rate-limit-remaining` | Cuota restante en la ventana. |
| `x-rate-limit-reset` | Instante en que se restablece la cuota. La muestra usa una fecha UTC con `Z` y fracción de segundo. |
| `Retry-After` | Con `429`, segundos de espera antes de volver a solicitar. |

El `429 Too Many Requests` también incluye un mensaje con el tiempo de espera. El ejemplo de cuerpo tiene `Type`, `Title`, `Status`, `TraceId` y `Error`. [Rate Limiting](https://developers.tive.com/docs/rate-limiting)

## Códigos de error

| Código | Interpretación para las operaciones de esta referencia |
| --- | --- |
| `400` | Solicitud inválida, recurso no disponible según el endpoint o ausencia de `x-tive-account-id` cuando es obligatorio. El PUT también documenta alerta no encontrada como posible `400`. |
| `401` | Solicitud no autorizada. Puede ocurrir por expiración del token. |
| `403` | Acceso denegado, por ejemplo si las credenciales carecen de acceso a la cuenta seleccionada. |
| `404` | El PUT lo documenta para una alerta no encontrada. |
| `429` | Límite excedido. Consultar `Retry-After`. |
| `5xx` | Error del servidor. Tive indica esperar antes de volver a solicitar. |

[Response Codes](https://developers.tive.com/docs/response-codes) · [Authentication](https://developers.tive.com/docs/authentication) · [Rate Limiting](https://developers.tive.com/docs/rate-limiting) · [Update alert status](https://developers.tive.com/reference/put_public-v3-shipments-shipmentid-alerts-alertid-status)

## Dudas a confirmar con payloads reales (feature #4)

- **La equivalencia entre `Alert.AlertId` del webhook y el ID de la API queda por confirmar.** Tive muestra un string con forma de UUID en el webhook y describe `alertId` como string en la ruta del PUT. Falta una correspondencia explícita. Capturar un webhook de un envío, localizar la misma alerta en el GET y comparar los IDs. Verificar la aceptación del ID en el PUT con una alerta de prueba. Confirmado en #24: en las alertas REST, el ID del envío de la ruta llega en `publicShipmentId`, y `shipmentId` es otro identificador ([muestra](../payloads/rest/shipment-alerts.json)). Queda por confirmar qué ocurre con alertas sin envío. [Webhook Data Structures](https://developers.tive.com/docs/data-structures) · [Get Shipment Alerts](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-alerts) · [Update alert status](https://developers.tive.com/reference/put_public-v3-shipments-shipmentid-alerts-alertid-status)
- Confirmar las claves, tipos y nulabilidad de cada medición y alerta REST, el cuerpo real del `200` del PUT y las condiciones que distinguen sus `400` y `404`. [Shipment Data](https://developers.tive.com/docs/shipment-data) · [Get Device Alerts](https://developers.tive.com/reference/get-device-alerts) · [Update alert status](https://developers.tive.com/reference/put_public-v3-shipments-shipmentid-alerts-alertid-status)
- Confirmar la paginación de `GET /Shipments`: la guía general indica número de página, pero la ficha de ese endpoint solo enumera `PageSize`. Comprobar si `next` conserva los filtros y qué esquema de URL devuelve en producción, porque el ejemplo muestra `http://` y la URL base documentada usa `https://`. Confirmar el orden de registros entre páginas y si los límites de `Start` y `End` son inclusivos en los endpoints de recuperación. [List Shipments](https://developers.tive.com/reference/list-shipments) · [Pagination](https://developers.tive.com/docs/pagination) · [REST API Overview](https://developers.tive.com/docs/rest-api-overview) · [Get Shipment Tracker Data](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-trackerdata) · [Get Shipment Alerts](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-alerts)
- Confirmar zona, precisión y unidad en respuestas reales cuando falte la zona o se reciba una fecha numérica. La guía REST declara milisegundos Unix, pero su ejemplo numérico de diez dígitos corresponde a segundos. [Timestamps](https://developers.tive.com/docs/timestamps) · [Device Data](https://developers.tive.com/docs/device-data)
