# Evidencia local de TIV-1

Las muestras corresponden a la [fase 1 de webhook-live-test](../../specs/webhook-live-test/requirements.md#fase-1--prueba-local). Los ejemplos HTTP fueron generados en el repo y se firmaron en el entorno local con la clave provisionada. Las respuestas REST proceden de lecturas reales de la cuenta de prueba, saneadas antes de guardarlas.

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

La consulta de la cuenta omite `x-tive-account-id`. Las lecturas de dispositivos y envíos usan el ID seleccionado mediante el cliente de #5. Las páginas de la prueba no incluyeron `next` y las respuestas muestreadas no aportaron marcas temporales con las que verificar precisión, unidad, zona o extremos de ventanas REST. [Autenticación y cuenta](../tive/api.md#autenticación-y-cuenta) · [Dudas de la API](../tive/api.md#dudas-a-confirmar-con-payloads-reales-feature-4)

## Anonimización y reproducción

Los derivados REST preservan los campos, la estructura, los tipos, los booleanos y las diferencias entre valores nulos y campos ausentes. Los strings y números que identifican o describen operaciones se han sustituido. Los alias coinciden entre archivos cuando el valor de origen coincide. Las coordenadas se sustituyen por valores ficticios, las URL por un dominio reservado y las fechas válidas, si aparecen, se desplazan sin cambiar la zona ni el formato. Los números de página y otros números de las muestras son ilustrativos. Se excluyen credenciales, firmas y cabeceras sensibles. El mapa de sustituciones y las respuestas originales viven en memoria durante la ejecución. Los ejemplos locales contienen datos ficticios.

Desde la raíz del worktree, con Postgres local en marcha y las credenciales ya disponibles en `.env`:

```sh
node --env-file=.env apps/api/src/verification/webhook-live-account.ts
node --env-file=.env apps/api/src/verification/webhook-live-phase1.ts
```

El primer comando guarda el ID de Test solo en `.env`. El segundo ejecuta las pruebas HTTP locales en una base temporal migrada y vuelve a generar las muestras REST de las lecturas que se hayan podido realizar. Antes de versionar una nueva captura, revisar claves, ubicaciones y valores con el mismo criterio de privacidad. Los scripts muestran únicamente resultados y estados HTTP con rutas parametrizadas.

## Evidencias diferidas

La exposición HTTPS, el Run Test de Tive y las entregas firmadas por Tive de los tres flujos corresponden a la fase 2. La equivalencia de los IDs REST y webhook, la aceptación del PUT, y el comportamiento de reintentos quedan sin verificar.
