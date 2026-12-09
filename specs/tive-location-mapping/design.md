---
feature: "tive-location-mapping"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[tive-location-mapping]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Insumo: [reporte de exploración](../../progress/explore_tive-location-mapping.md) (riesgos E1–E11) y [muestras REST](../../docs/payloads/README.md#respuestas-rest-reales).

## 0 · Forma real confirmada

| Origen | Coordenadas | Dirección | Método | Hora |
| --- | --- | --- | --- | --- |
| Punto de `trackerData` | `coordinates.latitude/longitude` en la raíz del punto | `location` (string formateado) | `locationMethod` (`gps`, `wifi` o `cel`) | `measurementTime`, que coincide al segundo con `readings.entry_time` |
| `details[].location` de una alerta | `coordinates.*` | `formattedAddress` (string) | `locationMethod` (`Unknown`) | `dateTime` de la fase |
| `lastLocation` de `GET /Devices/{id}` | `coordinates.*` | `address` (objeto) | `locationMethod` | No tiene |
| `currentLocation` de `GET /Devices/{id}/status` | `coordinates.*` | `address` (objeto) | `locationMethod` | `lastUpdatedAt` del estado, sin zona |
| `currentLocation` de `GET /Shipments/{id}/status` | `coordinates.*` | `address` (objeto, sin `sublocality`) | No tiene | `lastUpdatedAt` del estado, con `Z` |

Un punto sin ubicación **omite** las tres claves; ninguna llega a `null`. En las alertas, `shipmentId` es otro identificador y `publicShipmentId` es el `shipmentId` de la ruta.

## Decisiones técnicas

### 1 · Lectura de la ubicación en el cliente REST — `tive-api`, infrastructure (R1–R4)

- **Funciones auxiliares puras** junto a los mapeadores de `http-tive-api-client.ts`. Si el archivo crece mucho, pueden ir en un módulo hermano, `tive-location-mapping.ts`, dentro de `tive-api/infrastructure/`:
  - **Coordenadas de un registro:** primero `coordinates.latitude` y `coordinates.longitude`, y si falta `coordinates`, `latitude` y `longitude` del propio registro. Se aplica la regla del par: o las dos con `asNumber`, o ninguna.
  - **Texto no vacío:** como `asString`, pero devuelve `undefined` si el texto está vacío o solo tiene espacios. Devuelve el valor original, sin recortar.
  - **Dirección de un objeto de ubicación:**
    - `formattedAddress`;
    - si no, `address` como string;
    - si no, `address` como objeto, compuesto en el orden fijo de R3: cada parte recortada, sin las vacías y unidas con «, ».
- **`mapLocation`** se reescribe con estas funciones. Lo usan las alertas, `mapDevice` (nuevo, para `lastLocation`), `mapDeviceStatus` y `mapShipmentStatus` (nuevo, para `currentLocation`). Hoy `record['address'] ?? record['formattedAddress']` devuelve `undefined` cuando `address` es objeto, porque `??` no salta un objeto. Ese fallo desaparece.
- **`mapTrackerPoint`** lee la ubicación de la raíz del punto:
  - coordenadas con la función de coordenadas;
  - dirección de `location` solo si es string;
  - si `location` es objeto (E3), se mapea con `mapLocation` y sirve de respaldo de coordenadas, dirección y método;
  - método de `locationMethod`.

  Añade `raw`, que es el elemento original de `data[]`, sin copiarlo ni transformarlo (R7).
- **Tipos del dominio** (`tive-api/domain/tive-types.ts`, todos opcionales como el resto):
  - `TrackerDataPoint` gana `locationAddress`, `locationMethod` y `raw: unknown`;
  - `Device` gana `lastLocation: DeviceLocation`;
  - `ShipmentStatus` gana `currentLocation: DeviceLocation`;
  - `TiveAlert` gana `publicShipmentId`.

  Las firmas del puerto `TiveApiClient` no cambian.
- **`mapDeviceStatus`:** `batteryPercent ?? batteryPowerPercent` (R4).
- **Precedencia:** se mantienen las claves que ya se leen y las nuevas se añaden como respaldo. Así no cambia nada de lo que hoy funciona con los tests existentes. En las coordenadas el orden se invierte: `coordinates.*` va primero y la raíz es el respaldo.

### 2 · Estado del envío — `tive-api`, infrastructure (R5)

`mapShipmentStatus` añade `currentTemperature`, `currentHumidity` y `currentLight` como respaldo de las medidas y `currentLocation` con `mapLocation`. Las distancias no se tocan: siguen leyendo sus claves supuestas y ninguna vista las usa.

### 3 · Alertas — `tive-api`, infrastructure (R6)

`mapAlert` añade `publicShipmentId: asString(record['publicShipmentId'])`. `mapShipmentAlert` de la conciliación no cambia, porque usa el ID de la consulta.

### 4 · Lectura normalizada — `reconciliation`, domain (R7)

`mapTrackerReading` copia las cuatro claves de ubicación con `?? null` y usa `raw: point.raw ?? point`. Sigue siendo puro y sin IO. El webhook (`normalizeReading`) no cambia, porque su forma es otra (PascalCase, `Location.Latitude`).

### 5 · Upsert con relleno — `processing`, infrastructure (R8–R10)

`DrizzleReadingStore.upsert` pasa de `ON CONFLICT DO NOTHING` a una sola sentencia `INSERT … ON CONFLICT (device_id, entry_time) DO UPDATE`:

- **`SET`:** `latitude`, `longitude`, `location_address`, `location_method` y `raw` toman los valores de `excluded`. Ninguna otra columna.
- **`WHERE` de la actualización:** todas estas condiciones a la vez:
  - `readings.source = 'api'` y `excluded.source = 'api'`;
  - `readings.latitude`, `readings.longitude` y `readings.location_address` son nulas;
  - `excluded.latitude` y `excluded.longitude` no son nulas, o `excluded.location_address` no es nula.

  En Drizzle es `onConflictDoUpdate({ target, set, setWhere })`, o su equivalente.
- **Resultado:** `RETURNING` devuelve si la fila se insertó, con el idioma `(xmax = 0)`. Si no devuelve filas, el `WHERE` no se cumplió: es `'duplicate'`. Si devuelve una fila con `xmax <> 0`, se rellenó: también es `'duplicate'`. Solo con `xmax = 0` es `'inserted'`. El puerto `ReadingStore` no cambia de tipo.
- **Señales:** con `ON CONFLICT DO UPDATE`, PostgreSQL dispara los disparadores por sentencia `AFTER INSERT` y `AFTER UPDATE`. Las tablas de transición contienen solo las filas insertadas o actualizadas. Si el `WHERE` no se cumple, las dos están vacías y `dashboard_notify()` no emite nada. R10 lo comprueba con `LISTEN`, porque depende del motor.
- **Concurrencia:** la sentencia es atómica por fila. El worker, la conciliación y el relleno pueden coincidir sin duplicar.

### 6 · Relleno de ubicaciones — `reconciliation`, las tres capas (R11–R13)

- **Domain** (`reconciliation/domain/reading-location-backfill.ts`): tipos y puertos, sin implementación.
  - `LocationBackfillPlanItem`: `shipmentId`, `from`, `to` y `pendingRows`.
  - Puerto `ReadingLocationBackfillStore`:
    - `planPending()`: envíos con lecturas api sin ubicación y las filas sin `shipment_id`;
    - `fillLocations(shipmentId, readings)`: devuelve las filas completadas.
  - Puerto `TiveRequestBudget`, con `used()` y `remaining()`.
- **Application** (`reconciliation/application/backfill-reading-locations.use-case.ts`): `BackfillReadingLocations` recibe `TiveApiClient`, el almacén y el presupuesto.
  - **Orden:** procesa los envíos del más antiguo al más reciente según `from`, porque los antiguos son los que más arriesgan dejar de estar disponibles (E8, E9).
  - **Por envío:**
    1. Si `remaining()` es menor que `ceil(pendingRows / 50)`, para con `budget_exhausted` antes de empezar el envío.
    2. Pide `getShipmentTrackerData(shipmentId, { start: from − 1 min, end: to + 1 min })`.
    3. Mapea con `mapTrackerReading`.
    4. Se queda con las lecturas con ubicación y llama a `fillLocations`.
  - **Fallos:** si una petición falla y el presupuesto llegó a cero, el estado es `budget_exhausted` y se para. Con cualquier otro fallo, cuenta el error (ruta parametrizada y estado HTTP) y sigue con el siguiente envío.
  - **Resultado:** devuelve el resumen de R11. No escribe nada si falla la lectura de Tive de un envío, porque `getPaged` reúne todas las páginas antes de devolver.
  - **`--dry-run`:** se resuelve antes del caso de uso, solo con `planPending()`.
- **Infrastructure:**
  - **`drizzle-reading-location-backfill-store.ts`:**
    - `planPending` es un `GROUP BY shipment_id` con `min(entry_time)`, `max(entry_time)` y `count(*)`, filtrado por lecturas api sin ubicación;
    - `fillLocations` es **un único** `UPDATE readings … FROM (VALUES …)` por envío, con las mismas condiciones del §5 más `readings.shipment_id = $envío`. Es una sentencia, así que produce una invocación del disparador y como máximo una señal (R13). No inserta nunca (R11, pregunta 8).
  - **`guarded-tive-fetch.ts`:** un `FetchFn` que envuelve al `fetch` real.
    - Admite solo `POST {base}/authenticate` y `GET {base}/Shipments/{id}/trackerData` del origen configurado, con `redirect: 'error'`.
    - Cuenta cada despacho, incluidos los reintentos de `performTiveRequest`.
    - Al llegar al tope lanza un error propio sin despachar. El cliente puede reintentar con su retroceso (500 ms, ×2, 3 reintentos), pero esos intentos no llegan a la red.
    - Implementa `TiveRequestBudget`.
  - **`backfill-reading-locations.ts`:** el comando, con el patrón `invokedAsScript` de `auth:seed-admin`.
    - Lee `DATABASE_URL` y `loadTiveConfig(process.env)`.
    - Exige `loadTiveReadOnly(process.env) === true` y `--max-requests=<1..500>` antes de crear el cliente. Admite `--dry-run`.
    - Crea un `HttpTiveApiClient` propio con el `fetch` guardado: no es el de la API en marcha, así que su cuota y su token son independientes.
    - Imprime el resumen como una línea JSON en stdout.
    - Códigos de salida: `0` si todo fue bien, `1` por configuración o guardas y `2` si el resultado es `partial` o `budget_exhausted`.
  - **Script** en `apps/api/package.json`: `readings:backfill-locations`, con `--env-file-if-exists=../../.env --import=../../tooling/alias-hook.ts`, como el resto.
- **Coste esperado:** unas 68 páginas para 31 envíos y 2780 lecturas, más el token. La ventana de ±1 min puede añadir algún punto, pero rara vez una página. El limitador del cliente (100 por 60 s y ruta) espera solo si hace falta.

### 7 · Búsqueda por dirección — `dashboard`, infrastructure (R15)

En `filteredFromWhere`, la subconsulta lateral `"loc"` añade `AND "r"."location_address" IS NOT NULL` antes del `ORDER BY "r"."entry_time" DESC LIMIT 1`. La sirve el índice único (`device_id`, `entry_time`), que recorre hacia atrás hasta la primera dirección. La comparten el listado, los KPIs y la exportación, así que los tres quedan coherentes.

### 8 · Detalle — web (R16)

En `Detail.svelte`, la tarjeta «Ubicación» tiene tres ramas:

- `loc === null`: «Sin datos de ubicación»;
- `loc.address !== null`: la dirección;
- en otro caso: `${loc.latitude}, ${loc.longitude}`.

No cambian estilos ni estructura. `0` se pinta como `0`, porque no se usan comprobaciones de verdad.

### 9 · «Consultar en Tive» — `incidents` (domain y application) y web (R18–R20)

- **`tive-live.ts`:** `TiveLiveView['shipment']` gana `location: { latitude: number | null; longitude: number | null; address: string | null } | null`. Es un campo nuevo, así que el contrato de #18 sigue siendo compatible.
- **`asShipment`:**
  - construye la ubicación desde `currentLocation` con la validez de R18;
  - devuelve `null` solo si no hay medidas ni ubicación;
  - con solo ubicación, las medidas van a `null`.
- **Filtro de alertas** en `GetTiveLive.execute`: se acepta la alerta si `alertId` coincide y además se cumple una de estas condiciones:
  - no trae `shipmentId` ni `publicShipmentId`;
  - `shipmentId === shipmentId`;
  - `publicShipmentId === shipmentId`.

  La equivalencia sale del adaptador compartido (§3).
- **Web:** `tive-live-view.ts` amplía el tipo y `TiveLivePanel.svelte` añade la fila `<dt>Ubicación</dt>` después de las medidas. Usa la dirección, o las coordenadas si no la hay.
- **Peticiones:** no cambia el número de llamadas, ni el plazo ni el límite por actor.

### 10 · Fixtures — tests (R21)

- Los tests leen las muestras con `readFile(new URL('../../../../../docs/payloads/rest/<archivo>', import.meta.url))`, o con una pequeña ayuda en `apps/api/src/test-support/`, y las sirven tal cual desde el `fetch` falso.
- No se copian: la muestra versionada es la única fuente.
- Los casos con forma supuesta se renombran con «respaldo» en el título y conservan su R-id original.
- El estado del dispositivo no tiene muestra. Su fixture sintético sigue la forma descrita en la exploración: `currentLocation` como `lastLocation`, `batteryPowerPercent`, `lastUpdatedAt` sin zona y sin `deviceId`.

### 11 · Documentación (R22)

- **`docs/payloads/README.md`:** se añade `--import=./tooling/alias-hook.ts` a los dos comandos de reproducción.
- **`docs/probar-en-local.md`:** nueva subsección en «Lecturas reales de Tive en local» con el relleno: requisitos, `--dry-run`, `--max-requests`, salida y códigos.
- **`docs/tive/api.md`:**
  - en «Envíos», «Trackers» y «Consultar alertas», una línea con la forma confirmada en #24 y el enlace a su muestra;
  - en «Dudas», se marca como confirmado qué identificador de envío traen las alertas.
- **`tests/tive-location-docs.test.ts`:** extrae los comandos `node` de los bloques `sh` del README y exige el hook.

### 12 · Procedimiento de verificación en local (R14)

Solo con la casilla de autorización marcada y con los topes que fije el humano.

1. Código de la rama con todos los requisitos anteriores en verde y migraciones aplicadas. API local **detenida**.
2. En `psql`, anotar estos recuentos:
   - `SELECT count(*) FROM readings`;
   - `SELECT count(*) FROM readings WHERE source = 'api' AND latitude IS NULL AND longitude IS NULL AND location_address IS NULL`.
3. `TIVE_READ_ONLY=true pnpm --filter @tive/api readings:backfill-locations --dry-run`. Si las páginas estimadas más el token superan el tope autorizado, parar y consultar al humano.
4. `TIVE_READ_ONLY=true pnpm --filter @tive/api readings:backfill-locations --max-requests=<tope>`. Guardar el resumen.
5. Repetir los recuentos del paso 2. El primero debe ser igual y el segundo, menor.
6. Repetir el `--dry-run`. El plan restante solo debe contener lecturas que Tive sirve sin ubicación.
7. Arrancar la API con `TIVE_READ_ONLY=true pnpm --filter @tive/api start`. Su conciliación es la operación habitual en local. En la consola, elegir una incidencia de Omnisource con lecturas en las últimas 24 h y comprobar:
   - la dirección en el detalle;
   - el marcador del panel de contexto;
   - el marcador del mapa de alertas abiertas, en la consola y en `/muro`;
   - la búsqueda por un fragmento de la dirección.
8. Con sesión, pulsar «Consultar en Tive» hasta el número de consultas autorizado y comprobar la ubicación, las medidas y la alerta.
9. Registrar en `progress/impl_tive-location-mapping.md` los recuentos, el resumen y lo observado, sin coordenadas, direcciones ni IDs reales.

### Convención de tests

Cada `describe` o `test` empieza por `R<n> (#24):`. Los unitarios van junto al código (`*.test.ts`), los de Postgres en `*.integration.test.ts` y los e2e en `apps/web/tests/`.

## Archivos afectados

**API · `tive-api`**
- `apps/api/src/tive-api/domain/tive-types.ts` — domain: campos opcionales nuevos (§1).
- `apps/api/src/tive-api/infrastructure/http-tive-api-client.ts` — infrastructure: `mapLocation`, `mapTrackerPoint`, `mapDevice`, `mapDeviceStatus`, `mapShipmentStatus` y `mapAlert`. Opcionalmente, `tive-location-mapping.ts` en la misma carpeta.
- `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts` — tests R1–R6 y R21.

**API · `reconciliation`**
- `apps/api/src/reconciliation/domain/reconciliation-rest-mapper.ts` — domain: R7. Más su test unitario, nuevo.
- `apps/api/src/reconciliation/domain/reading-location-backfill.ts` — domain, nuevo: tipos y puertos del relleno.
- `apps/api/src/reconciliation/application/backfill-reading-locations.use-case.ts` — application, nuevo. Más su test unitario.
- `apps/api/src/reconciliation/infrastructure/drizzle-reading-location-backfill-store.ts` — infrastructure, nuevo. Más su test de integración.
- `apps/api/src/reconciliation/infrastructure/guarded-tive-fetch.ts` — infrastructure, nuevo. Más su test unitario.
- `apps/api/src/reconciliation/infrastructure/backfill-reading-locations.ts` — infrastructure, nuevo: el comando. Más su test unitario de guardas.
- `apps/api/src/reconciliation/infrastructure/run-reconciliation-round.integration.test.ts` — R7, R17 y R21.
- `apps/api/src/reconciliation/application/run-reconciliation-round.test.ts` — dobles con ubicación (R21).

**API · otros módulos**
- `apps/api/src/processing/infrastructure/drizzle-reading-store.ts` — infrastructure: upsert con relleno (R8–R10). Más un test de integración, `drizzle-reading-store.integration.test.ts`, nuevo o ampliando uno existente.
- `apps/api/src/dashboard/infrastructure/drizzle-dashboard-repository.ts` — infrastructure: subconsulta `"loc"` (R15). Más su test de integración.
- `apps/api/src/incidents/domain/tive-live.ts` — domain: `shipment.location`.
- `apps/api/src/incidents/application/get-tive-live.use-case.ts` — application: `asShipment` y filtro de alertas (R18, R19). Más un test unitario, nuevo.
- `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts` — R18, R19 y R21.
- `apps/api/package.json` — script `readings:backfill-locations`.

**Web**
- `apps/web/src/pages/Detail.svelte` — R16.
- `apps/web/src/components/TiveLivePanel.svelte` y `apps/web/src/lib/tive-live-view.ts` — R20.
- `apps/web/tests/tive-location-mapping.spec.ts` (nuevo) y `apps/web/tests/audit-tive-live.spec.ts` — e2e de R16 y R20.

**Documentación y tooling**
- `docs/payloads/README.md`, `docs/probar-en-local.md` y `docs/tive/api.md` — R22.
- `tests/tive-location-docs.test.ts` (nuevo) — R22.

No cambian `apps/api/src/db/schema.ts`, `apps/api/drizzle/`, `normalize.ts`, `run-reconciliation-round.use-case.ts`, `ContextPanel.svelte`, `OpenAlertsMap.svelte` ni `room-data.ts`.

## Alternativas descartadas

- **Reiniciar los checkpoints (opción b del explorer).** Con el lookback configurado no se llega a las lecturas más antiguas (E8). También pide de nuevo todas las alertas, no permite acotar las peticiones, mezcla la recuperación con la semántica de los cursores y, sin el upsert de R8, no rellena nada.
- **Recuperar la ubicación desde `readings.raw`.** No es posible: el `raw` de las 2780 filas api es el punto ya mapeado, sin ubicación.
- **`COALESCE` por columna en el upsert, también en filas webhook.** Mezclaría orígenes en una misma fila y cambiaría el camino del worker (#6) sin un caso real (pregunta 6).
- **Un `UPDATE` por fila en autocommit para el relleno.** Produciría unas 2800 invalidaciones de la consola. Se usa una sentencia por envío.
- **El relleno como ruta HTTP de administración o como paso del arranque.** Es una operación puntual que consume cuota de Tive. Un comando explícito, como `auth:seed-admin`, deja la decisión y el tope en manos de una persona y no amplía la superficie de la API.
- **Contar las peticiones dentro de `HttpTiveApiClient`.** Habría que tocar el cliente compartido para un caso puntual. Envolver el `fetch` cuenta exactamente lo que sale a la red, incluidos el token y los reintentos, igual que el script de la exploración.
- **Insertar en el relleno las lecturas que falten** (pregunta 8). Rompe la invariante de `count(*)`, que es la comprobación más simple de «sin duplicar», y duplica el trabajo de #7.
- **Compartir el mapeador entre webhook y REST.** Las formas son distintas: PascalCase con coordenadas planas frente a `coordinates` anidado y `location` string.
- **Ubicación de «Consultar en Tive» desde `GET /Devices/{id}` o `/status`** (pregunta 1). Añade una petición por consulta, `deviceId` al vínculo y una posición sin hora o con hora sin zona.
- **Mostrar el método de ubicación o normalizar su caso.** Ninguna vista lo necesita y los valores no son uniformes (E4). Se guarda como llega.

## Riesgos

- **Unidad de `currentTemperature` (R5).** Se asume °C, igual que `temperature` de `trackerData`. La muestra anonimizada no lo confirma. Si fuera °F, el panel en vivo mostraría un valor erróneo. R14 lo contrasta a ojo con la telemetría local del mismo envío.
- **Límites de `Start` y `End`.** No se sabe si son inclusivos (dudas de `docs/tive/api.md`). El margen de ±1 min lo cubre, y los puntos de más se ignoran.
- **Envíos completados (E9).** Si Tive ya no sirve su `trackerData`, el envío falla en el resumen y sus filas quedan sin ubicación. Hoy los checkpoints locales están abiertos.
- **Envíos con varios dispositivos.** `currentLocation` del envío puede no ser la del dispositivo de la incidencia. En Omnisource se ha visto un dispositivo por envío. Si apareciera un envío con varios, se trataría en otra feature.
- **Relleno parcial con solo dirección.** Si una lectura api llega con dirección y sin coordenadas, rellena la dirección. Una relectura posterior con coordenadas ya no la completa, porque la fila deja de estar «sin ubicación». Con la forma real, coordenadas y dirección llegan juntas. Además, `readTelemetry` exige coordenadas válidas, así que esa fila no daría `location`.
- **`xmax = 0`.** Es un idioma de PostgreSQL muy extendido, pero depende de un detalle interno. Si molesta, la alternativa es una CTE que distinga inserción y actualización. R9 fija el comportamiento con tests.
- **Disparadores con `ON CONFLICT DO UPDATE`.** Dependen de que las tablas de transición solo contengan las filas afectadas. R10 lo verifica contra el Postgres real del proyecto.
- **La API sigue conciliando (E7).** Hasta que se despliegue el arreglo entran filas sin ubicación. El relleno selecciona por estado, no por fecha, así que basta con ejecutarlo después de desplegar. Para medir `count(*)` se detiene la API.
- **Ventana de 24 h de la telemetría.** Una incidencia sin lecturas en las últimas 24 h no muestra ubicación en el mapa del muro aunque el relleno funcione. R14 elige una incidencia con lecturas recientes.
- **Capturas.** El cambio de R16 puede cambiar referencias si algún e2e siembra coordenadas sin dirección. Se regeneran con revisión humana, y #22 toma sus referencias después de #24.
- **Privacidad.** `raw` guarda el JSON original de Tive, con `deviceName` y la dirección, en la base local, que ya guarda la dirección en columnas. Ninguna ruta expone `readings.raw`. La salida del relleno y la evidencia de R14 no llevan datos reales.
