# Webhooks de Tive

## Flujos y suscripción

Los webhooks se asocian a cuentas. Para recibir eventos, la configuración por API necesita al menos un `accountIds` y uno de estos indicadores en `true`. Tive ofrece plantillas personalizadas. Los campos de esta referencia corresponden a los ejemplos de la plantilla predeterminada. [Webhooks](https://developers.tive.com/docs/webhooks) · [Creating Webhooks](https://developers.tive.com/docs/creating-webhooks) · [Webhook Data Structures](https://developers.tive.com/docs/data-structures)

| Flujo | Indicador | Cuándo emite y qué envía |
| --- | --- | --- |
| All Tracker Data Streams | `applyToAllTrackers` | Al recibir una medición del dispositivo. La frecuencia depende del intervalo de medición y la conectividad. Envía la estructura de dispositivo. |
| All Shipment Events | `applyToAllShipments` | Para mediciones de dispositivos vinculados a un envío activo. Usa la misma estructura de dispositivo, con el contexto de envío mostrado abajo. También envía datos relacionados de contenedor o vía aérea cuando el tramo actual tiene número de contenedor o guía aérea. Si ambos flujos están activos en el mismo webhook, Tive no vuelve a enviar la misma medición por el segundo flujo. |
| All Alert Notifications | `applyToAllAlertPresets` | Envía la estructura de alerta. Para eventos puntuales como impacto, luz, llegada o salida, notifica al detectarlos. Para alertas de intervalo, como temperatura, batería o geocerca, notifica al abrir y al cerrar. `Alert.IsClosed` distingue ambas fases y `Alert.AlertId` permite correlacionarlas. |

[Webhooks — Data Streams](https://developers.tive.com/docs/webhooks#data-streams)

## Campos de tracker y shipment

Los tipos indican los valores JSON que se observan en los ejemplos oficiales. `null` observado indica que el ejemplo usa ese valor. `array` vacío deja sin demostrar el tipo de elemento. La tabla de telemetría incorpora también las variantes observadas en el ejemplo de alerta. [Webhook Data Structures](https://developers.tive.com/docs/data-structures)

| Campo exacto | Tipo y miembros observados |
| --- | --- |
| `EntityName`, `DeviceId`, `DeviceName` | string |
| `AccountId`, `EntryTimeEpoch` | entero JSON |
| `EntryTimeUtc`, `ShockTime` | string de fecha |
| `ShipmentId` | string o null |
| `PublicShipmentId` | null observado |
| `Cellular` | objeto con `SignalStrength` string y `Dbm` entero |
| `Temperature`, `ProbeTemperature` | objetos con `Celsius` y `Fahrenheit` numéricos |
| `Pressure` | objeto con `Psi` y `Atmospheric` numéricos |
| `Humidity` | objeto con `Percentage` numérico |
| `Weather` | objeto con `Temperature` (misma forma que arriba) y `Wind` (null observado) |
| `Accelerometer`, `Shock` | objetos con `G`, `X`, `Y`, `Z` numéricos |
| `Light`, `MinLight`, `MaxLight` | objetos con `Lux` numérico. El ejemplo de alerta muestra null en `MinLight.Lux` y `MaxLight.Lux`. |
| `Battery` | objeto con `Percentage` numérico e `IsCharging` booleano |
| `Shipment` | objeto de envío o null |
| `Location` | objeto de ubicación |

### Objeto `Shipment`

| Miembros exactos | Tipo observado |
| --- | --- |
| `Id`, `Description`, `DeviceId` | string |
| `DeviceIds` | array de string |
| `WebhookIds`, `AlertProfileIds` | array vacío observado |
| `AutoComplete` | booleano |
| `ShipFromDate`, `CurrentEtaUtc` | string de fecha |
| `ShipFrom`, `ShipTo` | objetos de ubicación |
| `CustomFields` | array de objetos con `Label` y `Value` string |
| `AutoCompleteHoursDelay`, `TimeRemainingMinutes` | entero |
| `RouteDistanceLeftInKm`, `RouteDistanceLeftInMiles` | número |
| `CreatedByUserId`, `CreatedDate`, `UpdatedDate`, `UpdatedByUserId`, `MeanKineticTemperature`, `StandardDeviation`, `DegreeMinutes`, `SharedUrl`, `Carrier`, `ContainerId` | null observado |

[Webhook Data Structures — Device Data Structure](https://developers.tive.com/docs/data-structures#device-data-structure)

### Objeto de ubicación

| Miembros exactos | Tipo observado |
| --- | --- |
| `Name` | null observado |
| `Latitude`, `Longitude` | número o null |
| `FormattedAddress`, `LocationMethod` | string o null |
| `Address` | objeto o null. En `ShipFrom` y `ShipTo`, el objeto tiene `Street`, `Sublocality`, `Locality`, `State`, `Country` y `ZipCode`, todos string. |
| `Accuracy` | objeto o null. Si hay objeto, `Meters`, `Kilometers`, `Miles` y `Feet` se observan como números o null. |

[Webhook Data Structures](https://developers.tive.com/docs/data-structures)

## Campos de alert

El ejemplo contiene los campos de telemetría de la primera tabla y los siguientes campos adicionales. [Webhook Data Structures — Alert Data Structure](https://developers.tive.com/docs/data-structures#alert-data-structure)

| Campo exacto | Tipo observado |
| --- | --- |
| `PlatformAlertUrl`, `FullPlatformUrl`, `PlatformUserPreferencesUrl` | string |
| `AlertDate`, `RealDate`, `RecoveredAlertDate` | string de fecha |
| `AlertName`, `AlertProfileName`, `AlertValue`, `AlertDisplayValue`, `AlertType` | string |
| `TriggerName`, `TriggerTransition`, `TriggerValue`, `TriggerUnit`, `TriggerDetails` | string, incluido `TriggerDetails` con valor `"true"` en el ejemplo |
| `RecoveredAlertDisplayValue` | null observado |
| `AlertTypeId` | entero |
| `Alert` | objeto descrito abajo |
| `CUSTOM_FIELD_1_LABEL`, `CUSTOM_FIELD_1_VALUE` hasta `CUSTOM_FIELD_5_LABEL`, `CUSTOM_FIELD_5_VALUE` | string para cada par de campos con índices 1 a 5 |

| Ruta dentro de `Alert` | Tipo observado |
| --- | --- |
| `AccountId`, `AlertProfileId`, `AlertTriggerId` | entero |
| `DeviceId`, `DeviceName`, `EntityName`, `AlertType` | string |
| `AlertId` | string con forma UUID en el ejemplo |
| `ShipmentId` | null observado |
| `IsClosed` | booleano |
| `Trigger` | objeto. `Id` entero, `type` y `Name` string, `Description` null, `IsEnabled` booleano, `CreatedByUserId` y `UpdatedByUserId` string, `CreatedDate` y `UpdatedDate` string de fecha. |
| `Details` | array de objetos con `Value` (objeto con `ShockCount` entero en el ejemplo), `DateTime` (string de fecha), `Reasons` (array de string, con `Created` y `Closed` en el ejemplo) y `Location` (objeto de ubicación). |

Tive documenta variables de plantilla para otros valores de `Alert.Details`, entre ellos batería, conectividad, humedad, luz, presión, retraso, parada y temperatura. En esa guía la variable de plantilla es `Alert.Trigger.Type`, mientras que el ejemplo JSON usa `Alert.Trigger.type`. [Template Variables](https://developers.tive.com/docs/template-parameters#alert-variables) · [Webhook Data Structures](https://developers.tive.com/docs/data-structures#alert-data-structure)

## Firma `x-tive-signature`

Cuando el webhook tiene clave secreta, Tive envía `x-tive-signature` con valor `t=<timestamp>,v1=<hash Base64>`. `t` es la hora de envío en UTC con formato `YYYY-MM-DD HH:mm:ssZ` (espacio antes de la hora). [Webhook Signatures](https://developers.tive.com/docs/webhook-signatures)

1. Obtén `secretKey` mediante la consulta de un webhook o el listado de webhooks. Extrae `t` y `v1` del encabezado.
2. Concatena el timestamp tal como llegó, un punto literal y el cuerpo original recibido, conservando espacios y saltos de línea del cuerpo.
3. Calcula HMAC-SHA-256 con el texto concatenado y la clave secreta, ambos codificados en UTF-8.
4. Codifica el resultado en Base64 y comprueba que coincida con `v1`. [Webhook Signatures — Signature Verification](https://developers.tive.com/docs/webhook-signatures#signature-verification)

Tive también ofrece `POST /public/v3/Webhooks/{webhookId}/VerifySignature`. Requiere `webhookId` y `x-tive-account-id` de tipo `int32`, y un cuerpo JSON con `signature` (el valor del encabezado) y `payload` (el cuerpo original), ambos string. Responde `200` para firma válida y `400` para firma inválida. También documenta `401` y `500`. [Verify Webhook Signature](https://developers.tive.com/reference/verifysignature)

## Entrega, orden y reintentos

Tive describe el flujo de mediciones como diseñado para entrega al menos una vez. La pérdida de confirmaciones en el enlace celular puede causar duplicados y los registros más recientes pueden adelantarse a los almacenados en el dispositivo. En el tramo HTTP, Tive indica un solo reintento ante un `5xx`. Si ese intento falla, sigue con los eventos siguientes y remite a la API para recuperar datos. Recomienda responder pronto con `2xx` y contemplar duplicados y registros fuera de orden. [Webhooks](https://developers.tive.com/docs/webhooks)

## IP de origen y HTTPS

Tive publica `34.195.102.163` como IP de origen. Admite HTTP y HTTPS y recomienda HTTPS. Para HTTPS exige un certificado válido y pone como ejemplo uno vigente y firmado por una CA pública. [Webhooks](https://developers.tive.com/docs/webhooks)

## Fechas

El ejemplo muestra `EntryTimeEpoch` como entero de 13 dígitos coherente con milisegundos Unix. `EntryTimeUtc` aparece como string sin sufijo de zona, con hasta siete decimales en el ejemplo de dispositivo y sin fracción en el de alerta. También se muestran fechas con `Z` (`AlertDate`, `RealDate`, `ShockTime`, `Shipment.CurrentEtaUtc`, `Alert.Details[].DateTime`, fechas de `Alert.Trigger`) y con `+00:00` y fracción (`Shipment.ShipFromDate`). El ejemplo muestra `RecoveredAlertDate` como `0001-01-01T00:00:00` y un `ShockTime` de `1970-01-01T00:00:00Z`. El timestamp de firma tiene un formato propio. [Webhook Data Structures](https://developers.tive.com/docs/data-structures) · [Webhook Signatures](https://developers.tive.com/docs/webhook-signatures)

## Dudas a confirmar con payloads reales (feature #4)

- **Identidad de alerta.** Verificar que `Alert.AlertId` de una alerta vinculada a un envío sea el mismo ID que devuelve el listado REST y que acepta el PUT. Tive confirma la correlación de apertura y cierre dentro del webhook. La equivalencia con REST queda por confirmar. [Webhooks](https://developers.tive.com/docs/webhooks) · [Get Shipment Alerts](https://developers.tive.com/reference/get_public-v3-shipments-shipmentid-alerts) · [Update alert status](https://developers.tive.com/reference/put_public-v3-shipments-shipmentid-alerts-alertid-status)
- Capturar los tres flujos con y sin envío y varios tipos de alerta. Confirmar presencia, nulabilidad, tipos mostrados solo como null o arrays vacíos, variantes de `Alert.Details[].Value`, casing de `Trigger.type`, significado de fechas extremas y equivalencia de `Shipment.Id`, `ShipmentId` y `PublicShipmentId`. Capturar por separado los eventos de contenedor y vía aérea, cuyo formato queda por confirmar. [Webhook Data Structures](https://developers.tive.com/docs/data-structures) · [Template Variables](https://developers.tive.com/docs/template-parameters) · [Webhooks](https://developers.tive.com/docs/webhooks)
- Medir demora de reintento y resultado ante timeout, error de conexión o `4xx`. Confirmar si un reintento conserva la firma y qué identificadores permanecen estables para deduplicar. Las guías dejan abierta la ventana de tolerancia del timestamp y el comportamiento frente a repeticiones. [Webhooks](https://developers.tive.com/docs/webhooks) · [Webhook Signatures](https://developers.tive.com/docs/webhook-signatures)
