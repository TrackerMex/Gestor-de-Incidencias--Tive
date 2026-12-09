---
feature: "tive-location-mapping"
status: approved     # draft | approved
tags: [harness, spec]
---

# Requisitos — [[tive-location-mapping]]

> Feature #24 · TIV-24 · prioridad P1. La ubicación que envía la API REST de Tive llega a `readings`, a la consola y a «Consultar en Tive».
> Notación EARS. Cada requisito tiene un id único R<n>, inmutable una vez aprobado. Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]] para las reglas de capas.
> Insumo principal: el [reporte de exploración](../../progress/explore_tive-location-mapping.md), con una lectura real de solo GET de Omnisource (2026-12-09), y las [muestras anonimizadas](../../docs/payloads/README.md#respuestas-rest-reales) de `docs/payloads/rest/`. Para no confundirlos con estos requisitos, los riesgos R1–R11 del explorer se citan aquí como **E1–E11**.

## Decisiones del humano (2026-12-09), vinculantes

1. #24 se implementa **antes** que #22 `design-system`.
2. Incluye una lectura de solo GET (`TIVE_READ_ONLY=true`) de un envío de Omnisource para versionar ejemplos anonimizados de `GET /Shipments/{id}/trackerData` y de `GET /Devices/{id}` con `lastLocation`. **Hecha** durante la exploración: commit `a3c6852`. Ese commit versiona también `shipment-status.json` y `shipment-alerts.json`.

## Precondiciones

- La rama `TIV-24-tive-location-mapping` ya contiene las muestras (`a3c6852`) y sale de `main` con #23 fusionada. Los imports usan `@/` y el código pasa por Oxfmt.
- #22 `design-system` no ha empezado a implementarse. Si #24 cambia alguna captura (R16, R20), las referencias de la fase 0 de #22 se toman después de fusionar #24.
- Las preguntas 1 a 8 tienen respuesta. Requisitos que dependen de cada una:

  | Pregunta | Requisitos |
  | --- | --- |
  | 1 | R5, R18, R20 |
  | 2 | R5, R6, R18, R19 |
  | 3 | R11–R14 |
  | 4 | R7, R8 |
  | 5 | R3 |
  | 6 | R8, R9 |
  | 7 | R16 |
  | 8 | R11 |
- Para R14, la casilla de [Autorización de lecturas reales](#autorización-de-lecturas-reales-r14) está marcada con sus topes. Si no, el humano ejecuta él el procedimiento de [[design]] §12.
- No hace falta ninguna migración: las columnas `latitude`, `longitude`, `location_address`, `location_method` y `raw` ya existen en `readings`, y los disparadores de `0006_dashboard-notify.sql` no cambian.

## Correspondencia con los criterios de aceptación

| Criterio de aceptación (`feature_list.json`) | Requisitos | Nota |
| --- | --- | --- |
| Ejemplo real anonimizado de `GET /Shipments/{id}/trackerData` (y de `GET /Devices/{id}` con `lastLocation`) en `docs/payloads/rest/`, según `docs/payloads/README.md` | R21, R22 | Cumplido antes de esta spec, en `a3c6852`. R21 usa las muestras como fixtures y R22 corrige los comandos de reproducción del README (E11). |
| Las lecturas de la conciliación REST guardan latitud, longitud, dirección y método cuando Tive los envía, con la forma real | R1, R2, R7, R8, R9, R10 | La forma real coincide con la del criterio. La `description` de la feature, en cambio, sitúa las coordenadas en `lastLocation` y el fallo en `mapDevice`. En `trackerData` están en `coordinates`, en la raíz del punto, y `location` es la dirección en texto. |
| «Consultar en Tive» muestra la ubicación actual del dispositivo con la forma real (`lastLocation`) | R3, R4, R5, R18, R19, R20 | **Mal formulado.** `GetTiveLive` no llama a `getDevice` ni a `getDeviceStatus`. Usa `getShipmentStatus` y `getShipmentAlerts`, y además hoy responde probablemente `tive_no_data` (E1) y `tive_alert_not_found` (E2) con datos reales. La pregunta 1 propone una redacción nueva. |
| Las lecturas ya guardadas sin ubicación se recuperan sin duplicar lecturas | R11, R12, R13, R14 | La pregunta 3 propone añadir «sin cambiar `count(*)` de `readings`». |
| La consola muestra la ubicación de las incidencias de Omnisource en local | R14, R15, R16, R17 | La comprobación con datos reales es R14. R17 la automatiza con la muestra. |
| Sin regresiones: unitarios, integración, e2e, lint y typecheck | R9, R21, R23 | |

## Términos

- **Lectura api / webhook:** fila de `readings` con `source = 'api'` o `source = 'webhook'`.
- **Fila sin ubicación:** fila con `latitude`, `longitude` y `location_address` nulas.
- **Lectura con ubicación:** lectura normalizada con `latitude` y `longitude` no nulas, o con `locationAddress` no nula.
- **Punto de `trackerData`:** cada elemento de `data[]` de `GET /Shipments/{id}/trackerData`. Su ubicación va en la raíz: `coordinates`, `location` (string) y `locationMethod`.
- **Objeto de ubicación:** el objeto con `coordinates` y dirección (`formattedAddress` string o `address` objeto) que traen `details[].location` de las alertas, `lastLocation` del dispositivo y `currentLocation` del estado del dispositivo y del envío.
- **Muestras reales:** `docs/payloads/rest/shipment-tracker-data.json`, `device-last-location.json`, `shipment-status.json` y `shipment-alerts.json`.
- **Relleno:** el comando de recuperación de R11–R13.
- **E<n>:** el riesgo R<n> del [reporte del explorer](../../progress/explore_tive-location-mapping.md#riesgos-y-ambigüedades).

## Requisitos funcionales

### Mapeo de la API REST (cliente de #5)

- **R1**: WHEN `getShipmentTrackerData` recibe una página de `GET /Shipments/{id}/trackerData` con la forma real, THE SYSTEM SHALL exponer en cada `TrackerDataPoint` `latitude` y `longitude` desde `coordinates.latitude` y `coordinates.longitude`, `locationAddress` desde `location` cuando es string y `locationMethod` desde `locationMethod`. Los campos que ya expone conservan sus valores actuales.
  - **Punto sin ubicación:** si el punto omite `coordinates`, `location` y `locationMethod`, los tres campos de ubicación quedan `undefined` y el punto se conserva con sus medidas.
  - **Valores tal cual:** dirección y método se exponen como llegan. No se cambia el caso del método (E4, pregunta 5).
  - **Verificación:** test `R1 (#24)` del cliente con un `fetch` falso que sirve `shipment-tracker-data.json`. El segundo punto da `10.002`, `-20.002`, `muestra-204` y `wifi`. El primero no tiene ubicación y conserva `entryTime` `2025-11-04T15:26:02Z`, `temperatureCelsius` `20002.5` y `batteryPercent` `20010`. Hoy falla porque el cliente lee `latitude` en la raíz.
- **R2**: IF un punto de `trackerData` trae la ubicación en otra forma o con valores no utilizables, THEN THE SYSTEM SHALL mapearlo sin lanzar error, con estas reglas:
  - **Par de coordenadas:** `latitude` y `longitude` se exponen solo si las dos son números finitos, o strings numéricos como en el resto del mapeo. Si falta una o no es válida, las dos quedan `undefined`.
  - **Respaldo:** si no hay `coordinates`, se leen `latitude` y `longitude` de la raíz del punto, la forma supuesta hasta hoy.
  - **`location` como objeto (E3):** se mapea como objeto de ubicación (R3) y aporta coordenadas, dirección y método que el punto no traiga en su raíz.
  - **Textos:** una dirección o un método vacíos o con solo espacios se tratan como ausentes. Un valor que no es string se ignora.
  - **El cero es un dato (E6):** `0, 0` se expone como `0` y `0`.
  - **Verificación:** test `R2 (#24)` con una tabla de puntos sintéticos, al menos uno por regla.
- **R3**: WHEN el cliente mapea un objeto de ubicación, THE SYSTEM SHALL exponer un `DeviceLocation` con estos campos:
  - **Coordenadas:** de `coordinates.latitude` y `coordinates.longitude`, con la raíz del objeto como respaldo y la regla del par de R2.
  - **Dirección:**
    - `formattedAddress` si es un string no vacío;
    - si no, `address` si es un string no vacío;
    - si no, `address` como objeto (E5): `street`, `sublocality`, `locality`, `state`, `postalCode` y `country`, en ese orden, recortados, sin los vacíos y unidos con «, ». Sin partes, `undefined`.
  - **Método:** `locationMethod`, con `method` como respaldo, tal cual y con la regla de textos de R2.
  - **Verificación:** test `R3 (#24)` con las muestras:
    - `shipment-alerts.json`: la primera fase de la primera alerta da `10.016`, `-20.011`, `muestra-206` y `Unknown`;
    - `device-last-location.json`: `lastLocation` da la dirección `muestra-210, muestra-211, muestra-212, muestra-213`, porque `sublocality` y `postalCode` llegan vacíos, y el método `gps`;
    - `shipment-status.json`: `currentLocation` da la misma dirección y método `undefined`.

    El test incluye también direcciones objeto sintéticas con todos los campos y sin ninguno.
- **R4**: WHEN el cliente recibe un dispositivo (`GET /Devices`, `GET /Devices/{id}`) o el estado de un dispositivo (`GET /Devices/{id}/status`) con la forma real, THE SYSTEM SHALL exponer `Device.lastLocation` y `DeviceStatus.currentLocation` según R3, y la batería del estado desde `batteryPowerPercent` cuando falta `batteryPercent`.
  - **Sin cambios en lo demás:** `transmissionIntervalMinutes`, `batteryPercent` en string convertido a número y `deviceId` ausente como `undefined`.
  - **Sin llamadas nuevas:** ningún caso de uso empieza a llamar a `getDevice` ni a `getDeviceStatus` en esta feature (pregunta 1).
  - **Verificación:** test `R4 (#24)` con `device-last-location.json` y con un estado sintético con la forma descrita en la exploración, que no se versiona. Un dispositivo de `devices.json` sin `lastLocation` da `lastLocation` `undefined`.
- **R5**: WHEN `getShipmentStatus` recibe la forma real de `GET /Shipments/{id}/status`, THE SYSTEM SHALL exponer `temperatureCelsius`, `humidityPercent` y `lightLux` desde `currentTemperature`, `currentHumidity` y `currentLight`, y `currentLocation` según R3. Conserva `lastUpdatedAt` y da prioridad a las claves que ya lee.
  - **E1:** hoy todas las medidas llegan `undefined` y «Consultar en Tive» responde `tive_no_data`.
  - **Unidad:** `currentTemperature` se toma en °C, igual que `temperature` en `trackerData` (riesgo en [[design]]).
  - **Presión:** la forma real no la trae, así que `pressurePsi` queda `undefined`. Las distancias quedan fuera de alcance.
  - **Verificación:** test `R5 (#24)` con `shipment-status.json`. Espera `20109.5`, `20110`, `20111.5`, `lastUpdatedAt` `2025-11-04T19:19:38Z` y la ubicación de R3. Los tests existentes con `temperatureCelsius` siguen en verde.
- **R6**: WHEN el cliente mapea una alerta REST (`getShipmentAlerts`, `getDeviceAlerts`), THE SYSTEM SHALL exponer también `publicShipmentId`, sin cambiar `shipmentId` ni el resto de campos.
  - **E2:** en la forma real, `shipmentId` de la alerta es otro identificador y `publicShipmentId` es el `shipmentId` de la ruta.
  - **Conciliación:** no cambia. `mapShipmentAlert` sigue usando el ID de la consulta.
  - **Verificación:** test `R6 (#24)` con `shipment-alerts.json`. Espera `shipmentId` `muestra-216` y `publicShipmentId` `muestra-200`, y las ubicaciones de las fases según R3.

### Conciliación y persistencia

- **R7**: WHEN la conciliación convierte un punto de `trackerData` en lectura (`mapTrackerReading`), THE SYSTEM SHALL copiar `latitude`, `longitude`, `locationAddress` y `locationMethod` del punto, o `null` si faltan, y guardar en `raw` el elemento original de `data[]` tal como lo devolvió Tive (pregunta 4).
  - **Respaldo:** si el punto no trae el original, como en los dobles del puerto que usan los tests, `raw` es el punto mapeado, igual que hoy.
  - **Sin cambios en el resto:** los demás campos y la regla de identidad se mantienen. Sin `deviceId` o sin fecha válida, `null`.
  - **Verificación:**
    - test unitario `R7 (#24)` con el segundo punto de la muestra mapeado por el cliente: la lectura lleva `10.002`, `-20.002`, `muestra-204` y `wifi`, y `raw` es igual (`deepEqual`) al elemento de la muestra;
    - test de integración `R7 (#24)` de la ronda: las lecturas api nuevas quedan con ubicación en `readings`.
- **R8**: WHEN `DrizzleReadingStore.upsert` recibe una lectura api con ubicación y ya existe la fila (`device_id`, `entry_time`) como lectura api sin ubicación, THE SYSTEM SHALL completar en la misma sentencia `latitude`, `longitude`, `location_address`, `location_method` y `raw` con los valores de la lectura recibida, sin cambiar ninguna otra columna, y devolver `'duplicate'`.
  - **Ubicación como unidad:** las cuatro columnas de ubicación salen de la misma lectura, aunque alguna llegue `null` (pregunta 6).
  - **Sin duplicar:** `count(*)` de `readings` no cambia.
  - **Verificación:** test de integración `R8 (#24)` contra Postgres. Se siembra una fila api sin ubicación y se hace el upsert de la misma lectura con ubicación. Se comprueba que se completan las cinco columnas, que no cambian las medidas, `shipment_id`, `source` ni `id`, que `count(*)` es igual y que devuelve `'duplicate'`.
- **R9**: IF la fila existente es una lectura webhook o ya tiene ubicación, o la lectura recibida es de webhook o no trae ubicación, THEN THE SYSTEM SHALL dejar la fila sin cambios y devolver `'duplicate'`. Devuelve `'inserted'` solo cuando inserta una fila nueva.
  - **Webhook (#6):** igual que hoy. Una lectura de webhook que choca con una fila api no la modifica.
  - **Resumen de la ronda:** `readingsRecovered` sigue contando solo inserciones.
  - **Verificación:** test de integración `R9 (#24)` con esta matriz:
    - fila webhook sin ubicación y lectura api con ubicación;
    - fila api con ubicación y lectura api con otra ubicación;
    - fila api sin ubicación y lectura api sin ubicación;
    - fila api sin ubicación y lectura webhook con ubicación;
    - inserción nueva, que devuelve `'inserted'`.

    En los cuatro primeros casos la fila queda idéntica. El test de #7 R4, que comprueba que el webhook queda intacto, sigue en verde.
- **R10**: WHEN termina un upsert de lectura, THE SYSTEM SHALL emitir `dashboard_invalidate` solo si insertó o completó una fila, y ninguna señal si fue un duplicado sin cambios.
  - **Mecanismo:** los disparadores por sentencia de `0006_dashboard-notify.sql`, sin migración nueva.
  - **Verificación:** test de integración `R10 (#24)` con `LISTEN dashboard_invalidate`. Un duplicado sin cambios no produce ninguna señal dentro del plazo de espera del test; un relleno produce una y una inserción, una.

### Recuperación de las lecturas guardadas

- **R11**: WHEN el operador ejecuta el relleno de ubicaciones (`readings:backfill-locations` de `apps/api`), THE SYSTEM SHALL recuperar desde Tive la ubicación de las lecturas api sin ubicación ya guardadas, sin insertar lecturas:
  - **Selección:** las lecturas api sin ubicación en el momento de la ejecución, agrupadas por `shipment_id`. No hay fecha de corte, así que cubre también lo que haya entrado hasta el despliegue del arreglo (E7).
  - **Ventana explícita por envío:** una consulta de `trackerData` con `Start` = `min(entry_time) − 1 min` y `End` = `max(entry_time) + 1 min` de sus lecturas pendientes. No depende de los checkpoints ni del lookback de la conciliación (E8).
  - **Solo completa:** empareja cada punto con su fila por `deviceId` y `entryTime` y aplica la regla de R8 y R9. Nunca inserta lecturas ni modifica otras columnas (pregunta 8).
  - **Resumen:** al terminar informa del estado (`ok`, `partial` o `budget_exhausted`) y de estos datos:
    - envíos planificados, procesados y fallidos;
    - filas completadas y filas que siguen sin ubicación;
    - lecturas sin `shipment_id` omitidas;
    - peticiones HTTP hechas;
    - fallos por ruta parametrizada y código HTTP.

    La salida no incluye coordenadas, direcciones, nombres, IDs de Tive ni credenciales.
  - **`--dry-run`:** muestra solo el plan, sin contactar con Tive ni escribir. El plan lista el número de envíos y de lecturas y las páginas estimadas, `ceil(n / 50)` por envío.
  - **Verificación:** test de integración `R11 (#24)` con Postgres y un transporte falso que sirve la muestra:
    - las filas api pendientes se completan y `count(*)` no cambia;
    - un punto que Tive devuelve pero no está en la base no se inserta;
    - una fila webhook del mismo envío queda intacta;
    - las ventanas pedidas son las esperadas;
    - `--dry-run` no hace peticiones.
- **R12**: IF `TIVE_READ_ONLY` no es `true`, falta `--max-requests` o el relleno intenta una petición distinta de `POST /authenticate` o `GET /Shipments/{shipmentId}/trackerData`, THEN THE SYSTEM SHALL no enviarla, no escribir en la base y terminar con un código de salida distinto de cero. En los dos primeros casos termina antes de cualquier petición.
  - **Tope:** `--max-requests=<n>`, un entero de 1 a 500. Cuenta cada petición HTTP despachada, incluidos el token y los reintentos. Al alcanzarlo no despacha ninguna más: el envío en curso queda sin cambios y la ejecución termina con el resumen y el estado `budget_exhausted`.
  - **Sin redirecciones**, como el modo de solo lectura de #4.
  - **Verificación:** tests `R12 (#24)` del transporte y del comando:
    - sin `TIVE_READ_ONLY=true` o sin `--max-requests`, 0 peticiones;
    - una ruta no permitida se rechaza sin llegar al `fetch`;
    - con tope 3 y un envío que necesita 4 páginas, se despachan 3 peticiones y el envío queda sin cambios.
- **R13**: WHILE el relleno procesa envíos, THE SYSTEM SHALL completar las filas de cada envío en una única sentencia, con como máximo una señal `dashboard_invalidate` por envío y ninguna si no completa filas.
  - **Fallos:** si un envío falla, sus filas quedan intactas y el relleno sigue con el siguiente.
  - **Idempotencia:** si se repite la ejecución, la base queda en el mismo estado.
  - **Repetición:** una segunda ejecución sin cambios en Tive completa 0 filas, no actualiza ninguna y no emite señales.
  - **Fallos por envío:** un 4xx o 5xx, el límite de 429 agotado o un envío completado que Tive ya no sirve (E9) se cuentan en el resumen. Si falla alguno, el estado es `partial` y el código de salida es distinto de cero.
  - **Convive con la conciliación:** puede ejecutarse con la API en marcha sin duplicar ni pisar filas, gracias a R8 y R9. Para medir `count(*)` en R14 se detiene la API.
  - **Verificación:** test de integración `R13 (#24)` con dos envíos. El primero falla con 404 y el segundo se completa. Con `LISTEN` se recibe una única señal. Una segunda ejecución completa 0 filas y no emite señales.
- **R14**: WHEN se ejecuta en local el relleno contra la cuenta Omnisource con `TIVE_READ_ONLY=true` y la [autorización](#autorización-de-lecturas-reales-r14) marcada, THE SYSTEM SHALL completar las lecturas api sin ubicación para las que Tive sirve la ubicación, sin cambiar `count(*)` de `readings` y sin superar el número de peticiones autorizado.
  - **Procedimiento:** [[design]] §12. El implementer solo hace peticiones reales con la casilla marcada y dentro de los topes que fije el humano.
  - **Evidencia** en `progress/impl_tive-location-mapping.md`, sin coordenadas, direcciones ni IDs reales:
    - el plan del `--dry-run`;
    - `count(*)` y el número de lecturas api sin ubicación, antes y después, con la API detenida;
    - el resumen del relleno, las peticiones hechas y los códigos HTTP por ruta parametrizada.
  - **Resultado esperado:** el número de lecturas api sin ubicación baja de forma importante. Quedan al menos los puntos que Tive sirve sin ubicación, como el primero de cada envío.
  - **Consola:** tras arrancar la API con el arreglo, una incidencia de Omnisource con lecturas en las últimas 24 h muestra:
    - la dirección en el detalle;
    - el marcador en el mapa del panel de contexto;
    - el marcador en el mapa de alertas abiertas, en la consola y en el Modo muro.

    Además, la búsqueda por un fragmento de su dirección encuentra la incidencia. Se registra como texto, sin capturas con datos reales en el repo.
  - **«Consultar en Tive»:** dentro del número de consultas autorizado, muestra ubicación y medidas. No da `tive_no_data` ni `tive_alert_not_found` para una incidencia cuya alerta pertenece al envío.

### Consola

- **R15**: WHEN el listado de incidencias (`GET /api/dashboard/incidents`), o los KPIs y la exportación, que comparten su filtro, reciben `q`, THE SYSTEM SHALL buscar en la `location_address` no nula más reciente del dispositivo de la incidencia. Hoy busca en la de su última lectura, aunque sea `null`.
  - **Resto de la búsqueda:** igual que en #14 R1 (dispositivo, envío, ID e ID de alerta, sin distinguir mayúsculas).
  - **Verificación:** test de integración `R15 (#24)`. El dispositivo tiene una lectura antigua con la dirección «Av. Prueba 1» y otra posterior sin ubicación. `q=prueba` encuentra la incidencia, cosa que hoy no ocurre. Si hay una dirección más reciente distinta, la búsqueda por la antigua deja de encontrarla.
- **R16**: WHEN el detalle de una incidencia recibe una `location` con `address` `null`, THE SYSTEM SHALL mostrar en la tarjeta «Ubicación» las coordenadas como «<latitud>, <longitud>», con la precisión recibida, en lugar de «Sin datos de ubicación» (pregunta 7). Con dirección, la muestra como hoy. Sin `location`, mantiene «Sin datos de ubicación».
  - **Coherencia:** el panel de contexto («Ubicación: lat, lon») y el mapa de alertas abiertas ya muestran así las coordenadas.
  - **Verificación:** e2e `R16 (#24)` en `apps/web/tests/tive-location-mapping.spec.ts`, con API y Postgres reales. Siembra tres incidencias: una con dirección, otra solo con coordenadas (incluido `0, 0`) y otra sin ubicación. Si cambia alguna captura de referencia, se regenera y la revisa el humano.
- **R17**: WHEN la conciliación guarda lecturas de un `trackerData` con la forma real, THE SYSTEM SHALL devolverlas en `GET /api/dashboard/incidents/{id}/telemetry` como `location`, con coordenadas y dirección. Así el detalle, el panel de contexto y el mapa de alertas abiertas (consola y Modo muro) las muestran sin cambios en esas vistas.
  - **Verificación:** test de integración `R17 (#24)` de cadena:
    - `HttpTiveApiClient` con un `fetch` falso que sirve la muestra;
    - `RunReconciliationRound`;
    - `DrizzleReadingStore`;
    - lectura de la telemetría de una incidencia del dispositivo con un rango explícito.

    `location` es el último punto con ubicación: `10.027`, `-20.024` y `muestra-206`. Los e2e existentes de los mapas (#17, #20) siguen en verde con el mismo contrato.

### «Consultar en Tive»

- **R18**: WHEN «Consultar en Tive» obtiene el estado del envío con la forma real, THE SYSTEM SHALL devolver en `shipment` las medidas de R5 y una `location` `{ latitude, longitude, address }` desde `currentLocation`, sin hacer peticiones adicionales a Tive. El envío cuenta como dato útil si tiene alguna medida o ubicación (preguntas 1 y 2).
  - **Validez:** las coordenadas se incluyen solo si las dos son finitas y están en rango (latitud de −90 a 90 y longitud de −180 a 180). Si no, son `null`. Sin coordenadas válidas ni dirección, `location` es `null`.
  - **Hora:** la de `lastUpdatedAt` del envío, que ya se devuelve. La ubicación no trae una propia.
  - **Peticiones:** las mismas de #18 R8, `getShipmentStatus` y, si procede, `getShipmentAlerts`.
  - **#18 R9:** sin persistencia ni campos crudos.
  - **Verificación:** test `R18 (#24)` del caso de uso y de la ruta con un transporte falso que sirve `shipment-status.json`:
    - `shipment` trae medidas y ubicación, sin aviso `tive_no_data`;
    - un estado con solo ubicación da un `shipment` no nulo;
    - sin medidas ni ubicación, `tive_no_data` como hoy;
    - el número de peticiones es el de hoy.
- **R19**: WHEN «Consultar en Tive» recorre las alertas del envío, THE SYSTEM SHALL aceptar la alerta con `alertId` exacto cuyo `shipmentId` o `publicShipmentId` sea el envío consultado, o que no traiga ninguno de los dos. IF trae alguno y ninguno coincide, THEN THE SYSTEM SHALL descartarla por incompatible, como exige #18.
  - **E2:** hoy, con la forma real, responde `tive_alert_not_found`.
  - **Adaptador compartido:** la equivalencia vive en el cliente compartido (R6), sin un mapeo especial para la pantalla (#18 R7).
  - **Verificación:** test `R19 (#24)` con `shipment-alerts.json`:
    - la alerta `muestra-215` del envío `muestra-200` da `condition: 'active'` y `observedAt` `2025-11-04T17:39:39.000Z`;
    - con los dos identificadores distintos del envío, `tive_alert_not_found`;
    - sin ninguno de los dos, se acepta.
- **R20**: WHEN la respuesta de «Consultar en Tive» trae `shipment.location`, THE SYSTEM SHALL mostrar en el panel de consulta en vivo una fila «Ubicación» con la dirección, o con «<latitud>, <longitud>» si no hay dirección. Sin `location`, no muestra la fila.
  - **Sin mapa en el panel.** La hora de referencia es la de «Última medición del envío».
  - **Verificación:** e2e `R20 (#24)` en `apps/web/tests/audit-tive-live.spec.ts`, con la ruta simulada en tres variantes: con dirección, solo con coordenadas y sin ubicación.

### Fixtures, documentación y regresión

- **R21**: WHEN se ejecutan los tests del cliente REST, de «Consultar en Tive» y de la conciliación, THE SYSTEM SHALL comprobar el mapeo contra las muestras reales, leídas del disco desde `docs/payloads/rest/` (E10).
  - **Formas supuestas:** quedan solo como casos de respaldo tolerante y se nombran así.
  - **Tests HTTP:** los de `http-tive-api-client.test.ts` y `audit-and-tive-live.integration.test.ts` que hoy usan formas supuestas para `trackerData`, el estado del dispositivo y el estado del envío añaden el caso real.
  - **Dobles del puerto:** los `TiveApiClient` falsos de la conciliación incluyen ubicación con los nombres del dominio.
  - **Muestras:** no se modifican.
  - **Verificación:** el reviewer comprueba que cada muestra real se usa en al menos un test con R-id. `pnpm test` y `pnpm test:integration` en verde.
- **R22**: WHEN se entrega la feature, THE SYSTEM SHALL tener al día esta documentación:
  - `docs/payloads/README.md`, con `--import=./tooling/alias-hook.ts` en sus comandos de reproducción (E11);
  - `docs/probar-en-local.md`, con el relleno: cuándo usarlo, `--dry-run`, `--max-requests`, `TIVE_READ_ONLY=true` y qué informa;
  - `docs/tive/api.md`, con la forma confirmada de la ubicación REST y la equivalencia de `publicShipmentId` en las alertas, enlazando las muestras.
  - **Verificación:** test de tooling `R22 (#24)` que extrae los comandos `node` de los bloques `sh` de `docs/payloads/README.md` y exige el hook. El reviewer revisa el resto.
- **R23**: WHEN se entrega la feature, THE SYSTEM SHALL pasar `./init.sh` completo: instalación, unitarios, integración, e2e, lint (`pnpm fmt:check`) y typecheck.
  - **Arquitectura:** `architecture.test.ts` sigue en verde. Los casos de uso nuevos no importan infraestructura, `pg` ni `hono`.
  - **Capturas:** si cambian, se regeneran y las revisa el humano.
  - **Grafo:** se ejecuta `graphify update .` tras los cambios de código.
  - **Verificación:** la ejecución de `./init.sh` del implementer y la del reviewer.

## Fuera de alcance

- **Método de ubicación en la consola.** No se muestra ni se normaliza su caso; se guarda como llega (pregunta 5).
- **Distancias del estado del envío** (`totalDistance`, `distanceTravelled` y `distanceRemaining`) y su unidad. No las usa ninguna vista.
- **Webhook.** No se rellenan lecturas webhook, ni filas api a partir de lecturas webhook. Tampoco cambia `normalizeReading`, ni se comparte el mapeador con la REST, porque las formas son distintas.
- **Alertas ya guardadas.** No se corrige `alerts.raw` de las alertas api (153 fases sin coordenadas en local) ni se vuelven a pedir alertas. Las nuevas sí llevan coordenadas por R3.
- **Lecturas que faltan en la base.** El relleno no inserta lecturas que Tive tenga y la base no (pregunta 8).
- **Conciliación.** No se reinician checkpoints ni cambian la ventana, el solape o el lookback.
- **«Consultar en Tive» con el dispositivo.** No se usan `getDevice` ni `getDeviceStatus`, ni se añade un mapa al panel (pregunta 1).
- **Ventana de la telemetría.** El rango por defecto de 24 h no cambia, aunque decide qué incidencias muestran ubicación en los mapas.
- **El relleno como servicio.** No se expone como ruta HTTP ni se ejecuta al arrancar la API.
- **Esquema.** Sin migraciones, índices nuevos ni cambios de esquema.
- **Muestras.** No se versiona `GET /Devices/{id}/status`, que no tiene llamadores en producción. No se hacen más lecturas a Tive fuera de R14.
- **Precisión de la ubicación** (`accuracy`). La REST no la trae.
- **Cambios de #22** `design-system`.

## Preguntas para el humano

1. **«Consultar en Tive»: ¿de dónde sale la ubicación actual? (R5, R18, R20).** Opciones del explorer:
   - (a) `currentLocation` de `GET /Shipments/{id}/status`, que ya se pide. No añade peticiones y comparte la hora `lastUpdatedAt` con las medidas. No trae método.
   - (b) `lastLocation` de `GET /Devices/{id}`. Añade una petición por consulta, no trae fecha y obliga a añadir `deviceId` a `TiveLiveLink`.
   - (c) `currentLocation` de `GET /Devices/{id}/status`. Añade una petición y trae método, pero `lastUpdatedAt` llega sin zona.

   *Recomendación:* (a). No gasta cupo del límite por actor de #18 (6 por minuto) ni del de Tive (100 por minuto y ruta) y no alarga el plazo de 8 s. La posición y las medidas quedan del mismo instante, y el panel ya muestra «Última medición del envío». (b) daría una posición sin hora en un panel «en vivo». El cliente expone igualmente `lastLocation` (R4), por si se cambia más adelante.

   *Redacción propuesta del criterio 3:* «"Consultar en Tive" muestra la ubicación actual del envío con la forma real (`currentLocation` de `GET /Shipments/{id}/status`, que ya se consulta) y, con datos reales, deja de responder `tive_no_data` y `tive_alert_not_found`».
2. **¿Entran E1 (`mapShipmentStatus`) y E2 (filtro de alertas por `shipmentId`) en #24? (R5, R6, R18, R19).** *Recomendación:* sí, por estas razones:
   - Están en el mismo cliente y en la misma vista.
   - Con la opción (a), la ubicación sale de la misma respuesta que las medidas. Si se arregla solo la ubicación, el panel la mostraría junto a «Tive no devolvió mediciones del envío».
   - Hoy dejan «Consultar en Tive» sin uso con datos reales.
   - Cuestan poco: un campo en `mapAlert`, una condición en el filtro y tres claves de respaldo. Tienen muestra real para el test.
   - Separarlos obligaría a otra spec, otra revisión y otra verificación con Omnisource sobre los mismos archivos.

   El cambio de E2 respeta #18. La equivalencia no es especulativa, porque la confirma la lectura real, y vive en el adaptador compartido.
3. **¿Cómo se recuperan las lecturas y con cuántas peticiones? (R11–R14).** Opciones: (a) un relleno puntual con ventana explícita o (b) reiniciar los checkpoints. *Recomendación:* (a), como comando de una sola ejecución (igual que `auth:seed-admin`), con `--max-requests` obligatorio y `TIVE_READ_ONLY=true` exigido. (b) tiene estos problemas:
   - pierde las lecturas del borde del lookback (E8);
   - vuelve a pedir también todas las alertas;
   - no permite acotar las peticiones;
   - no rellena nada sin el upsert de R8.

   El explorer estima unas 68 páginas para 31 envíos. Se propone autorizar un máximo de **100 peticiones**, incluido el token.

   *Redacción propuesta del criterio 4:* «Las lecturas ya guardadas sin ubicación se recuperan sin duplicar lecturas ni cambiar `count(*)` de `readings`».
4. **¿`readings.raw` de la REST guarda el JSON original del punto? (R7, R8).** *Recomendación:* sí, por estas razones:
   - Es lo que hace el webhook con su payload.
   - Hoy la ubicación no se puede recuperar de la base porque `raw` guarda el punto ya mapeado. Con el original, un error de mapeo futuro se corrige sin volver a pedir datos a Tive.
   - Ninguna ruta ni vista lee `readings.raw`, y el coste es de unos cientos de bytes por fila.

   Si se elige el punto mapeado, R7 guarda el `TrackerDataPoint` con sus campos de ubicación nuevos y R8 lo reemplaza igual.
5. **¿Con qué formato se muestra la dirección que llega como objeto? ¿Se muestra el método? (R3).** *Recomendación:*
   - Orden: `street`, `sublocality`, `locality`, `state`, `postalCode` y `country`, separados por «, » y sin los vacíos. Es una regla simple y predecible, y solo afecta al panel de «Consultar en Tive», porque `trackerData` y las alertas ya traen la dirección formateada.
   - Método: se guarda tal como llega y no se muestra en la consola. Ninguna vista lo usa y los valores no son uniformes (E4).
6. **¿Qué filas puede completar el upsert? (R8, R9).** *Recomendación:* solo lecturas api sin ubicación, solo a partir de lecturas api, y la ubicación entera como unidad. Así una lectura webhook sigue siendo exactamente lo que entregó el webhook (`raw` y columnas), el camino del worker (#6) no cambia y no se mezclan coordenadas de una fuente con la dirección de otra. La alternativa es un `COALESCE` por columna, que también completaría filas webhook. Esa opción mezcla orígenes y amplía las pruebas de #6 sin un caso real que lo pida, porque en local `tive_events_raw` = 0.
7. **¿El detalle muestra las coordenadas cuando falta la dirección? (R16).** Hoy muestra «Sin datos de ubicación» aunque el mapa del panel de contexto pinte el marcador. *Recomendación:* sí, con el mismo formato que el panel de contexto y el mapa de alertas abiertas. Cubre lecturas webhook sin `FormattedAddress` y los puntos de Tive sin `location`.
8. **¿Debe el relleno insertar lecturas que Tive tiene y la base no? (R11).** La ventana del relleno puede traer puntos que la conciliación no guardó. *Recomendación:* no. El relleno solo completa filas existentes. Así `count(*)` no cambia por construcción, la comprobación de R14 es directa y recuperar lecturas perdidas sigue siendo trabajo de la conciliación (#7).

**Respuesta del humano (2026-12-09):** se aprueba la spec con las ocho recomendaciones tal como están redactadas. La autorización de lecturas reales (R14) es aparte y queda sin marcar hasta que el humano la dé de forma explícita.

## Autorización de lecturas reales (R14)

> No es la aprobación de la spec. Sin esta casilla marcada, el implementer no hace ninguna petición a Tive.

- [x] El humano autoriza al implementer a ejecutar en local, contra la cuenta Omnisource y con `TIVE_READ_ONLY=true`, el relleno con un máximo de 100 peticiones (incluido el token) y hasta 3 consultas de «Consultar en Tive», siguiendo [[design]] §12 (fecha: 2026-12-09). Respuesta del humano: «autorizo que ejecutes el relleno de ubicaciones». Lo ejecuta el leader; las consultas de «Consultar en Tive» las hace el humano con su sesión.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-09)
