# TIV-28 · Auditoría preliminar de alertas de Tive

**15 de diciembre de 2026 · Base `main` en `721c4b6`.** Se revisaron el brief del usuario, el código, las muestras anonimizadas y la documentación pública de Tive. No se inició sesión en Tive ni se consultaron datos actuales de ninguna cuenta. El entorno local de desarrollo contiene los valores de ejemplo.

## Decisiones del usuario

- 1D y 5A. Empezar con una auditoría de solo lectura. Después, avanzar hacia la supervisión visual y la administración de configuraciones.
- 2C. Combinar alertas nativas y detección local sin duplicar incidencias. Antes de crear reglas, comparar en modo de observación los resultados internos con alertas recibidas y recuperadas por REST.
- 3C. Seleccionar desde Administración únicamente las cuentas que se auditan, con resultados separados por cuenta. La cuenta operativa se mantiene. En la primera etapa la selección será explícita y temporal desde la línea de comandos.
- 4. Detectar posibles faltas de protección en dispositivos y envíos, incluidas las reglas de batería y luz.

## Evidencia disponible

| Pregunta del brief | Resultado y límite de la evidencia |
|---|---|
| ¿Cuáles son las cuentas y presets actuales? | [List Accounts](https://developers.tive.com/reference/list-accounts) y [List Alert Presets](https://developers.tive.com/reference/list-alert-presets) permiten recorrer cuentas y presets paginados. Los diez nombres del brief son un punto de comparación para su cuenta de origen. No hay muestra real actual del listado de presets. |
| ¿Qué tiene asignado un dispositivo? | En [la muestra REST](../docs/payloads/rest/devices.json), dos de tres objetos tienen `alertPresetIds: []` y uno tiene un ID. Los identificadores están anonimizados. Esta muestra parcial no permite calcular la cobertura de la flota. [List Devices](https://developers.tive.com/reference/list-devices) documenta el campo. |
| ¿Qué tiene asignado un envío? | [List Shipments](https://developers.tive.com/reference/list-shipments) incluye `alertPresetIds` en `ShipmentLegResponse`. En [la muestra](../docs/payloads/rest/shipments.json) no hay envíos. Falta verificar la respuesta real de la cuenta seleccionada y qué tramo aplica. |
| ¿Se puede identificar el origen de una alerta? | Una de las dos [alertas REST archivadas](../docs/payloads/rest/shipment-alerts.json) tiene `trigger.alertPresetId` y tipo `LightChanges`. La otra carece de ese identificador. El [evento local](../docs/payloads/local/alert.json) es ficticio. Hace falta un webhook real anonimizado para responder si incluye el preset. |
| ¿Se heredan o sustituyen reglas? | Los GET observan asignaciones actuales. No demuestran si Tive aplicó un valor por defecto ni cómo actúa una actualización. Pruebas de escritura fuera de esta fase. |
| ¿Qué significan los avisos de patio, sus umbrales y destinatarios? | Revisar tipos, unidades, etapa, estado, flags y recuentos agregados de destinatarios en la cuenta de referencia. No deducir una geocerca por su nombre ni equiparar usuarios internos y externos. |

**Criterio de cobertura.** Una lista vacía indica que no consta una asignación directa en ese nivel. Cruzar dispositivo, tramo aplicable, estado y etapa de cada regla. Un campo omitido, un error de permisos o una página faltante dejan la evaluación incompleta. La existencia de una regla por sí sola tampoco comprueba su entrega al gestor. Ver [webhooks de Tive](https://developers.tive.com/docs/webhooks).

## Coste de seleccionar cuentas

El cliente actual solicita un token OAuth con `TIVE_CLIENT_ID` y `TIVE_CLIENT_SECRET`. [El transporte](../apps/api/src/tive-api/infrastructure/tive-request.ts) ya incorpora la cuenta en la cabecera y en la clave del limitador. [El arranque](../apps/api/src/main.ts) inyecta una cuenta operativa. En [el esquema](../apps/api/src/db/schema.ts) la instantánea de envíos activos se separa por cuenta, pero la unicidad de lecturas, alertas e incidencias no incluye dicha cuenta. Antes de operar simultáneamente hay que verificar aislamiento, históricos, autorización, notificaciones y destino de escrituras.

| Trabajo incremental | Estimación de esfuerzo de ingeniería con pruebas |
|---|---|
| Auditoría inicial para una cuenta e informe | 1–2 jornadas |
| Admitir selección explícita de varias cuentas en el informe | 0,5–1 jornada adicional |
| Selector de Administración con consulta por cuenta y permisos | 1–2 jornadas adicionales |


Total de 2,5 a 5 jornadas para la auditoría y el selector de Administración, sin monitoreo simultáneo. Estimación preliminar para una persona familiarizada con el proyecto, con acceso disponible y sin tiempos de aprobación o espera de eventos. No incluye el motor híbrido ni la edición remota. No es una medición de latencia.

Para estimar el tiempo de ejecución, contar páginas de cuentas y sumar por cuenta las páginas de presets, dispositivos y envíos, más los detalles y consultas de alertas necesarios. Con una página de cada listado por cuenta y un detalle de preset en la cuenta de referencia, cinco cuentas implicarían 17 GET antes de consultar alertas, además de la autenticación. [Tive limita las solicitudes](https://developers.tive.com/docs/rate-limiting) por cuenta y endpoint, con excepciones por IP. Medir latencia, número de páginas y reintentos en la primera corrida antes de dimensionar la actualización periódica.

## Próximo paso

Aprobar el borrador y habilitar OAuth en el servidor sin compartir secretos por chat. Enumerar las cuentas autorizadas y buscar los diez nombres en las seleccionadas. Si varias coinciden o la evidencia es parcial, dejar la referencia pendiente de confirmación. Mantener aislados los resultados y anonimizar evidencias antes de conservarlas. La verificación de webhooks reales se coordina con #4 sin crear un segundo receptor.
