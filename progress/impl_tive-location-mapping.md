# impl: tive-location-mapping
Fecha: 2026-12-09

Feature #24 (TIV-24), rama `TIV-24-tive-location-mapping`. Spec aprobada el 2026-12-09: `specs/tive-location-mapping/requirements.md`, `design.md`, `tasks.md` y `traceability.md`. No se hizo ninguna petición a `api.tive.com`. Todos los tests usan transportes falsos o las muestras de `docs/payloads/rest/`.

## Línea base

Medida en `bf993d5` antes de tocar código, con `pnpm test` y `pnpm test:integration`:

- API: 429/429 unitarios y 181/181 de integración.
- Web: 94/94 unitarios, 156 e2e en verde y 0 de integración.
- Tooling de la raíz: 50/50 unitarios y 4/4 de integración.

Las capturas que reescribe la suite en cada ejecución (fechas relativas a `Date.now()`) se restauraron con `git checkout -- apps/web/tests/screenshots`.

## Archivos creados

- `apps/api/src/test-support/rest-samples.ts`: lee del disco las muestras de `docs/payloads/rest/`, sin copiarlas (R21).
- `apps/api/src/reconciliation/domain/reading-location-backfill.ts`: tipos, puertos (`ReadingLocationBackfillStore`, `TiveRequestBudget`), resumen y plan del `--dry-run` (`dryRunOf`, `estimatedPages`) (R11–R13).
- `apps/api/src/reconciliation/application/backfill-reading-locations.use-case.ts`: caso de uso del relleno. Recorre los envíos por fecha, pide `trackerData` con ventana explícita, solo completa filas y aplica el presupuesto y los fallos por envío (R11–R13).
- `apps/api/src/reconciliation/application/backfill-reading-locations.use-case.test.ts`: unitarios R11, R12 y R13 con dobles del puerto.
- `apps/api/src/reconciliation/infrastructure/drizzle-reading-location-backfill-store.ts`: `planPending` (un `SELECT` agrupado por envío) y `fillLocations` (un `UPDATE … FROM jsonb_to_recordset` por envío, sin insertar) (R11, R13).
- `apps/api/src/reconciliation/infrastructure/drizzle-reading-location-backfill-store.integration.test.ts`: plan y relleno del almacén contra Postgres (R11).
- `apps/api/src/reconciliation/infrastructure/guarded-tive-fetch.ts`: `fetch` del relleno. Solo admite `POST /authenticate` y `GET /Shipments/{id}/trackerData`, con `redirect: 'error'` y un tope que cuenta el token y los reintentos. Implementa `TiveRequestBudget` (R12).
- `apps/api/src/reconciliation/infrastructure/guarded-tive-fetch.test.ts`: rutas, redirecciones, tope y recuento (R12).
- `apps/api/src/reconciliation/infrastructure/backfill-reading-locations.ts`: comando `readings:backfill-locations` con `--dry-run`, `--max-requests=<1..500>` y las guardas de `TIVE_READ_ONLY=true`. Imprime una línea JSON y sale con `0`, `1` o `2` (R11–R13).
- `apps/api/src/reconciliation/infrastructure/backfill-reading-locations.test.ts`: guardas del comando, con 0 peticiones (R12).
- `apps/api/src/reconciliation/infrastructure/backfill-reading-locations.integration.test.ts`: relleno con la muestra real, colisión con el webhook, `--dry-run` en proceso y como proceso hijo, tope y fallos parciales con señales (R11–R13).
- `apps/api/src/reconciliation/domain/reconciliation-rest-mapper.test.ts`: la lectura api copia la ubicación y el punto original (R7).
- `apps/api/src/reconciliation/infrastructure/tracker-reading-location.test.ts`: R7 con el cliente sirviendo la muestra. Está en `infrastructure` porque `architecture.test.ts` prohíbe importar infraestructura desde los tests de `domain`.
- `apps/api/src/processing/infrastructure/drizzle-reading-store.integration.test.ts`: upsert con relleno, matriz sin cambios y señales (R8–R10).
- `apps/api/src/dashboard/infrastructure/incident-location-search.integration.test.ts`: búsqueda por la última dirección conocida en el listado, los KPIs y la exportación (R15).
- `apps/api/src/incidents/application/get-tive-live.use-case.test.ts`: «Consultar en Tive» con ubicación, validez de coordenadas y selección de la alerta (R18, R19).
- `apps/web/tests/tive-location-mapping.spec.ts`: e2e de la tarjeta «Ubicación» del detalle, en los puertos 47271/57271 (R16).
- `tests/tive-location-docs.test.ts`: tooling. Cada muestra REST se usa en un test con R-id (R21), y la documentación está al día (R22).

## Archivos modificados

- `apps/api/src/tive-api/domain/tive-types.ts`: campos opcionales nuevos: `TrackerDataPoint.locationAddress`, `locationMethod` y `raw`, `Device.lastLocation`, `ShipmentStatus.currentLocation` y `TiveAlert.publicShipmentId` (R1–R6).
- `apps/api/src/tive-api/infrastructure/http-tive-api-client.ts`:
  - `mapLocation` compartido, con `coordinates` y dirección en texto u objeto compuesta;
  - `mapTrackerPoint` con la forma real y `raw`;
  - `lastLocation`, `batteryPowerPercent` y `current*` como respaldo;
  - `publicShipmentId` (R1–R6).
- `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts`:
  - tests R1–R6 y R21 sobre las muestras reales;
  - casos de forma supuesta renombrados como «respaldo» (R21).
- `apps/api/src/reconciliation/domain/reconciliation-rest-mapper.ts`: `mapTrackerReading` copia la dirección y el método y guarda el punto original en `raw` (R7).
- `apps/api/src/reconciliation/application/run-reconciliation-round.test.ts`: el doble del puerto trae ubicación con los nombres del dominio (R7, R21).
- `apps/api/src/reconciliation/infrastructure/run-reconciliation-round.integration.test.ts`: ronda con ubicación (R7) y prueba de cadena desde `trackerData` real hasta la telemetría (R17).
- `apps/api/src/processing/infrastructure/drizzle-reading-store.ts`: `ON CONFLICT DO UPDATE … WHERE` con la condición de relleno y `RETURNING (xmax = 0)` (R8–R10).
- `apps/api/src/dashboard/infrastructure/drizzle-dashboard-repository.ts`: la subconsulta `"loc"` exige `location_address IS NOT NULL` (R15).
- `apps/api/src/incidents/domain/tive-live.ts`: `TiveLiveLocation` y `shipment.location` (R18).
- `apps/api/src/incidents/application/get-tive-live.use-case.ts`: `asLocation` con la validez de R18, `asShipment` con ubicación y el filtro `belongsTo` con `publicShipmentId` (R18, R19).
- `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts`: casos R18 y R19 con `shipment-status.json` y `shipment-alerts.json`. Dos tests de forma supuesta llevan «respaldo» en el título (R21).
- `apps/api/package.json`: script `readings:backfill-locations`.
- `apps/web/src/pages/Detail.svelte`: la tarjeta «Ubicación» tiene tres ramas: sin `location`, con dirección y con coordenadas (R16).
- `apps/web/src/lib/tive-live-view.ts`: el tipo gana `shipment.location`, y `liveLocationText` decide el texto de la fila (R20).
- `apps/web/src/components/TiveLivePanel.svelte`: fila «Ubicación» después de las medidas (R20).
- `apps/web/src/lib/audit-and-tive-live.test.ts`: unitario R20 de `liveLocationText`.
- `apps/web/tests/audit-tive-live.spec.ts`: `LIVE_OK` lleva `location: null` y se añade el e2e R20 con tres variantes.
- `docs/payloads/README.md`: los comandos de reproducción llevan `--import=./tooling/alias-hook.ts` (R22).
- `docs/probar-en-local.md`: subsección del relleno (R22).
- `docs/tive/api.md`: forma confirmada en «Envíos», «Trackers» y «Consultar alertas», con enlaces a las muestras. En «Dudas» se marca como confirmado el ID de envío de las alertas (R22).
- `specs/tive-location-mapping/traceability.md`: filas R1–R23.

## Requisitos cubiertos

- R1: `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R1 (#24): trackerData con la forma real (coordinates, location string, locationMethod)`, commit `95aa052`.
- R2: `http-tive-api-client.test.ts::R2 (#24): reglas tolerantes de la ubicación de un punto de trackerData`, commit `f073b23`.
- R3: `http-tive-api-client.test.ts::R3 (#24): objeto de ubicación compartido y dirección compuesta`, commit `9981c0e`.
- R4: `http-tive-api-client.test.ts::R4 (#24): lastLocation del dispositivo y estado del dispositivo con la forma real`, commit `ccb639d`.
- R5: `http-tive-api-client.test.ts::R5 (#24): estado del envío con la forma real`, commit `964028d`.
- R6: `http-tive-api-client.test.ts::R6 (#24): publicShipmentId en las alertas REST`, commit `72547d8`.
- R7: `reconciliation-rest-mapper.test.ts`, `tracker-reading-location.test.ts` y `run-reconciliation-round.integration.test.ts::R7 (#24): la ronda guarda la ubicación de las lecturas api`, commit `6d8c476`.
- R8, R9, R10: `apps/api/src/processing/infrastructure/drizzle-reading-store.integration.test.ts::R8 / R9 / R10 (#24)`, commit `d4c29a7`.
- R11, R12, R13: `backfill-reading-locations.integration.test.ts`, `backfill-reading-locations.test.ts`, `guarded-tive-fetch.test.ts`, `backfill-reading-locations.use-case.test.ts` y `drizzle-reading-location-backfill-store.integration.test.ts`, commit `e24e8f1`.
- R14: **pendiente de autorización**. Ver «R14 pendiente».
- R15: `apps/api/src/dashboard/infrastructure/incident-location-search.integration.test.ts::R15 (#24): la búsqueda usa la última dirección conocida del dispositivo`, commit `5ff93cd`.
- R16: `apps/web/tests/tive-location-mapping.spec.ts::R16 (#24): tarjeta «Ubicación» del detalle`, commit `884b523`.
- R17: `run-reconciliation-round.integration.test.ts::R17 (#24): de trackerData real a la telemetría de la consola`, commit `7063867`.
- R18, R19: `get-tive-live.use-case.test.ts::R18 / R19 (#24)` y `audit-and-tive-live.integration.test.ts::R18 / R19 (#24)`, commit `6846ce8`.
- R20: `apps/web/tests/audit-tive-live.spec.ts::R20 (#24): fila «Ubicación» del panel con dirección, solo con coordenadas y sin ubicación` y `apps/web/src/lib/audit-and-tive-live.test.ts::R20 (#24)`, commit `7b45e49`.
- R21: `tests/tive-location-docs.test.ts::R21 (#24): cada muestra REST real se usa en al menos un test con R-id` y `http-tive-api-client.test.ts::R21 (#24): el resto de muestras REST reales se mapean sin inventar ubicación`, commit `6c6a527`.
- R22: `tests/tive-location-docs.test.ts::R22 (#24): documentación del mapeo de ubicación`, commit `6c6a527`.
- R23: `./init.sh` completo sobre `6c6a527`. Ver «Verificación de la entrega».

## Decisiones de diseño

- **Relleno con `jsonb_to_recordset`:** un solo parámetro JSON por envío en lugar de `VALUES` con siete parámetros por fila. Así no se acerca al límite de parámetros de PostgreSQL con envíos grandes y sigue siendo una sentencia por envío, es decir, una sola señal de `dashboard_invalidate`.
- **Escritura al final de cada envío:** se leen todas las páginas y solo después se escribe. Si el tope se agota a mitad de un envío, ese envío queda intacto (test R12 con 4 páginas y tope 3).
- **Precomprobación del presupuesto:** antes de pedir un envío se compara `remaining()` con las páginas estimadas por sus filas pendientes (50 por página). Si Tive devuelve más páginas de las estimadas, el tope del transporte corta igual.
- **Ruta no permitida:** el transporte la rechaza sin despacharla y bloquea el resto (`remaining()` pasa a 0). El comando sale con `1` si hubo algún rechazo.
- **`--dry-run`:** solo crea el pool y el almacén y hace un `SELECT`. Retorna antes de cargar la configuración de Tive, crear el transporte o crear el cliente. Lo cubren un test en proceso (0 llamadas al `fetch` inyectado) y otro como proceso hijo, con `TIVE_API_BASE_URL` apuntando a un servidor local que cuenta visitas (0 visitas).
- **Señales deterministas en R10 y R13:** se cuentan los `NOTIFY` `{}` hasta un `pg_notify` centinela. Como las notificaciones llegan en orden de commit, no hace falta esperar con temporizadores.
- **`(xmax = 0)`** distingue inserción y actualización en el `RETURNING`, como prevé el diseño. R9 fija la semántica de `inserted` y `duplicate`.
- **Mapeo de puntos:** las coordenadas de la raíz y `coordinates` van primero, y `location` como objeto queda de respaldo (E3). `raw` guarda el punto original tal como llegó.
- **Medidas del estado del envío:** las claves que ya se leían tienen prioridad sobre `current*`, que son el respaldo. Así no cambia el comportamiento con payloads anteriores.
- **Validez en R18:** las coordenadas valen solo si las dos son finitas y están en rango. `location` es `null` si no hay coordenadas válidas ni dirección.
- **R20:** `liveLocationText` tolera que falte el campo (`undefined`), por si responde una API anterior a #24.
- **R16, e2e:** las incidencias sembradas están cerradas, con `closedAt`, para que la ventana de telemetría por defecto (24 h hasta el cierre) no dependa de la hora.
- **R21:** además de las cinco muestras de la ubicación, se cubren `device.json`, `shipments.json` y `device-alerts.json` con un test R21, y un test de tooling exige que cada muestra aparezca en un test con R-id.
- **Tipo `env` del comando:** se declara en línea porque `Env` no se exporta desde `config.ts`, y no hacía falta cambiar ese módulo.

## Verificación de la entrega

`./init.sh` completo sobre `6c6a527`, después de `graphify update .`. Terminó con **exit 0** en 6m48s:

```
→ Instalación (pnpm install --frozen-lockfile) ✅
→ Tests (docker compose up -d --wait && playwright install chromium && pnpm test && pnpm test:integration)
  apps/api test:              ℹ tests 479  ℹ pass 479  ℹ fail 0
  apps/web test (unit):       ℹ tests 95   ℹ pass 95   ℹ fail 0
  apps/web test (e2e):        161 passed (5.7m)
  tooling raíz:               ℹ tests 54   ℹ pass 54   ℹ fail 0
  apps/web test:integration:  ℹ tests 0    ℹ pass 0    ℹ fail 0
  apps/api test:integration:  ℹ tests 204  ℹ pass 204  ℹ fail 0
  tooling raíz integración:   ℹ tests 4    ℹ pass 4    ℹ fail 0
→ Lint (oxfmt --check): All matched files use the correct format. 441 files ✅ Lint sin errores
→ Typecheck (pnpm typecheck): apps/api tsc Done; apps/web svelte-check COMPLETED 396 FILES 0 ERRORS 0 WARNINGS ✅
✅ Todo verde. Listo para trabajar.
```

Diferencia con la línea base:

| Suite | Base | Ahora | Diferencia |
| --- | --- | --- | --- |
| API unitarios | 429 | 479 | +50 |
| API integración | 181 | 204 | +23 |
| Web unitarios | 94 | 95 | +1 |
| e2e | 156 | 161 | +5: 4 de R16 y 1 de R20 |
| Tooling de la raíz | 50 | 54 | +4: R21 y R22 |

En esta ejecución no hubo ningún `EADDRINUSE`. `architecture.test.ts` sigue en verde: los casos de uso nuevos no importan infraestructura, `pg` ni `hono`.

## R14 pendiente

La casilla «Autorización de lecturas reales (R14)» de `requirements.md` **no está marcada**. No se hizo ninguna petición a Tive, ni siquiera `/authenticate`, y no se ejecutó el relleno real.

**Comprobación previa del `--dry-run`:**

- **En el código:** `runBackfillReadingLocations` retorna en la rama `--dry-run` antes de `loadTiveReadOnly`, `loadTiveConfig`, `GuardedTiveFetch` y `HttpTiveApiClient`. `planPending` es un único `SELECT`.
- **En los tests:** `backfill-reading-locations.integration.test.ts::--dry-run muestra el plan sin hacer peticiones ni escribir, también como proceso`. Da 0 llamadas al `fetch` inyectado y 0 visitas al servidor local que hace de Tive en el proceso hijo, y la tabla queda igual.

**Ejecución:** `TIVE_API_BASE_URL=http://127.0.0.1:9/public/v3 pnpm --filter @tive/api readings:backfill-locations --dry-run`, contra el Postgres local del `.env` (solo lectura).

- La variable apunta a un puerto local cerrado como red de seguridad adicional. `--env-file` no sobrescribe las variables ya definidas.
- pnpm pasa `--dry-run` al script, como se ve en la línea de comando que imprime.

Salida (exit 0):

```json
{"mode":"dry-run","shipments":31,"readings":2818,"readingsWithoutShipment":0,"pagesPerShipment":[1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,5,10,2,6,7,2,3,3,3,3,1,2,2,2],"estimatedPages":69,"estimatedRequests":70}
```

**Plan:**

- 31 envíos y 2818 lecturas api sin ubicación;
- 0 lecturas sin envío;
- 69 páginas estimadas y 70 peticiones (más el token).

Cabe en la propuesta de la spec, que es de 100 peticiones con el token incluido. Si Tive sirve más puntos por ventana que filas pendientes, las páginas reales pueden ser más. En ese caso el tope corta sin escribir el envío en curso.

**Pasos que faltan** ([[design]] §12), con la casilla marcada y los topes del humano:

1. **Marcar la casilla.** Hay que fijar el máximo de peticiones del relleno (propuesta: 100) y el de consultas de «Consultar en Tive» (propuesta: 3), con fecha.
2. **Preparar.** Con la rama en `6c6a527` o posterior y las migraciones aplicadas, **detener** la API local del puerto 3000.
3. **Recuentos previos en `psql`:**
   - `SELECT count(*) FROM readings;`
   - `SELECT count(*) FROM readings WHERE source = 'api' AND latitude IS NULL AND longitude IS NULL AND location_address IS NULL;`
4. **Plan.** Ejecutar `TIVE_READ_ONLY=true pnpm --filter @tive/api readings:backfill-locations --dry-run`. Si las páginas estimadas más el token superan el tope, parar y consultar al humano.
5. **Relleno.** Ejecutar `TIVE_READ_ONLY=true pnpm --filter @tive/api readings:backfill-locations --max-requests=<tope>` y guardar la línea JSON del resumen: estado, peticiones y `httpStatuses` por ruta parametrizada.
6. **Recuentos posteriores.** Repetir los del paso 3: el primero debe ser igual y el segundo, menor.
7. **Plan restante.** Repetir el `--dry-run`. Solo deben quedar lecturas que Tive sirve sin ubicación.
8. **Comprobar la consola.** Arrancar la API con `TIVE_READ_ONLY=true pnpm --filter @tive/api start`. En la consola, con una incidencia de Omnisource que tenga lecturas en las últimas 24 h, comprobar:
   - la dirección en el detalle;
   - el marcador del panel de contexto;
   - el marcador del mapa de alertas abiertas, en la consola y en `/muro`;
   - la búsqueda por un fragmento de la dirección.
9. **Consultar en Tive.** Con sesión y dentro del tope de consultas, comprobar la ubicación, las medidas y la alerta, sin `tive_no_data` ni `tive_alert_not_found`. Contrastar a ojo la unidad de `currentTemperature` con la telemetría local del mismo envío (riesgo de R5).
10. **Registrar la evidencia** en este archivo: recuentos, resumen y lo observado, sin coordenadas, direcciones ni IDs reales. Actualizar después la fila R14 de `traceability.md` con el commit que la registra.

## Capturas

Ninguna captura cambia por R16 o R20, así que no hay commit de capturas regeneradas.

- **R16** solo cambia la tarjeta cuando la telemetría trae coordenadas sin dirección. Ninguna captura de la suite cumple esa condición:
  - `audit-tive-live`, `ui-a11y`, `ui-extensions`, `ui-console` y `r12-keyboard` siembran o simulan siempre una dirección;
  - `prototype-extras-console` no siembra coordenadas;
  - el único simulado con `address: null` es `ui-redesign-a.spec.ts`, y sus capturas son de analítica, administración, login y muro, no del detalle.
- **R20** solo añade la fila si `shipment.location` no es nulo. `LIVE_OK` lleva `location: null`, así que `detalle-tive-live.png` y `main-sesion-*.png` no cambian por la feature.

El `./init.sh` final reescribió 33 PNG por ruido de la suite: fechas y horas relativas a `Date.now()`. Por ejemplo, la diferencia de `detalle-tive-live.png` se reduce a fragmentos de horas. Se restauraron todas con `git checkout -- apps/web/tests/screenshots`. Son:

- `analitica-claro`, `analitica-oscuro`, `cierre-guiado-claro`, `cierre-guiado-oscuro`, `detalle-tive-live`, `login-enviando`, `main-claro`, `main-franja-oscuro`, `main-oscuro`, `main-sesion-claro` y `main-sesion-oscuro`;
- en `ui-redesign/`, `admin-conciliacion-*` (10), `analitica-*` (12) y `login-dialogo-expirado-320x440-light`.

Las capturas de `ui-redesign/monitoreo-detalle-*` y `detalle-sin-ubicacion-*` no las genera ningún spec de la suite. Su referencia sigue siendo la de #20, y en #22 se tomarán después de fusionar #24.

## Notas para el reviewer

- **R14 queda pendiente de autorización.** Es la única fila de `traceability.md` sin test.
- **Petición real a Tive:** ninguna. El único comando contra la base local del humano fue el `--dry-run`, un `SELECT`. No se arrancó la API con el `.env` real, y la API del puerto 3000 y Vite en el 5173 no se tocaron.
- **`publicShipmentId` en el filtro (R19):** con la forma real, la alerta trae `shipmentId` distinto del envío y `publicShipmentId` igual. Se acepta si coincide cualquiera de los dos. Si trae alguno y ninguno coincide, se descarta (`tive_alert_not_found`).
- **R15 cambia también los KPIs y la exportación,** porque comparten el filtro `q`. El test lo cubre en las tres rutas.
- **Títulos «respaldo» (R21):** se cambiaron los títulos de dos tests de `http-tive-api-client.test.ts` («campos extra se ignoran…» y «A2: …») y de dos de `audit-and-tive-live.integration.test.ts` («R6 R7 R8 R9: …» y «R10: cancelar…»). Conservan su R-id original.
- **El separador `--` se ignora** en los argumentos del comando. `pnpm --filter @tive/api readings:backfill-locations --dry-run` y `… -- --dry-run` funcionan igual.
- **Cambios ajenos:** `STATUS.md`, `feature_list.json` y `specs/ui-dashboard-redesign/` tenían cambios de otra sesión en el árbol de trabajo. No se añadieron a ningún commit ni se modificaron.

## R14 ejecutado (leader, 2026-12-09)

**Autorización:** casilla marcada en `requirements.md` (commit `d931aee`): relleno con un máximo de 100 peticiones y hasta 3 consultas de «Consultar en Tive». Lo ejecutó el leader en local, contra la cuenta Omnisource, con `TIVE_READ_ONLY=true` explícito en el entorno y la rama en `96e3292`. Se detuvo antes la API del puerto 3000.

**Recuentos antes, con la API detenida:**

| Recuento | Antes | Después |
| --- | --- | --- |
| `count(*)` de `readings` | 2823 | 2823 |
| Lecturas api sin ubicación | 2823 | 103 |
| Lecturas api con ubicación | 0 | 2720 |
| Lecturas webhook | 0 | 0 |

**Plan (`--dry-run`):** `{"mode":"dry-run","shipments":31,"readings":2823,"readingsWithoutShipment":0,"estimatedPages":69,"estimatedRequests":70}`. Cabe en el tope de 100.

**Relleno** (`--max-requests=100`), exit 0:

```json
{"mode":"run","status":"ok","shipmentsPlanned":31,"shipmentsProcessed":31,"shipmentsFailed":0,"rowsFilled":2720,"rowsStillMissing":103,"readingsWithoutShipment":0,"requests":32,"failures":{},"httpStatuses":{"POST /authenticate 200":1,"GET /Shipments/{shipmentId}/trackerData 200":31},"rejectedRequests":0}
```

- Se hicieron 32 peticiones de las 100 autorizadas: Tive sirvió cada envío en una sola página, menos de las 69 estimadas.
- Ninguna petición fuera de `POST /authenticate` y `GET /Shipments/{shipmentId}/trackerData`; ningún rechazo.

**Calidad de la ubicación guardada** (solo recuentos):

- 2720 lecturas con coordenadas y 2720 con dirección; ninguna con coordenadas sin dirección y ninguna fuera de rango.
- Método: gps 1451, wifi 661, cel 507, container 80, composite 18, vessel_approx 3. Se guarda tal como llega (pregunta 5).
- `raw` guarda el punto original (con `coordinates`) en las 2720 filas completadas (R7).
- 96 incidencias abiertas tienen un dispositivo con al menos una lectura con dirección.

**Plan restante** (`--dry-run` posterior): 21 envíos y 103 lecturas, 22 peticiones estimadas. Son lecturas para las que Tive no sirvió ubicación en su ventana. No se repitió el relleno real para no gastar más peticiones.

**Consola:** la API se arrancó de nuevo con el arreglo (`TIVE_READ_ONLY=true pnpm --filter @tive/api start`) y responde en `/health`. La comprobación visual (dirección en el detalle, marcadores del panel de contexto, del mapa de alertas y de `/muro`, búsqueda por fragmento de dirección) y las consultas de «Consultar en Tive» las hace el humano con su sesión; el leader no tiene credenciales de la consola.
