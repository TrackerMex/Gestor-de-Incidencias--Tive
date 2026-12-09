# review: tive-location-mapping (#24, TIV-24)
Fecha: 2026-12-09 15:56 CST
Rama: `TIV-24-tive-location-mapping` · revisado `main..HEAD` en `c393ee9`. Los commits de la implementación van de `95aa052` (R1) a `c393ee9` (reporte). `ed43dcb`, `a3c6852`, `a009e2f`, `1d58d58` y `bf993d5` son anteriores a la implementación: alta, muestras, spec y paso a `in_progress`.
Veredicto: **APROBADO** (`approved`)

> **R14 sigue pendiente a propósito.** La casilla «Autorización de lecturas reales (R14)» de `requirements.md` no está marcada, así que el relleno real contra Omnisource no se ha ejecutado. Por indicación del leader no lo cuento como fallo. Es la única fila de `traceability.md` sin test ni commit. El cierre de #24 como `done` depende de que el humano autorice R14 y se registre la evidencia, o de que el humano decida cerrar sin ella. Más abajo reviso que los pasos de «R14 pendiente» son seguros.
>
> No hice ninguna petición a `api.tive.com`. No leí `.env` ni `secret/`. No toqué la API del puerto 3000, Vite del 5173 ni la base local: los tests de integración y mis sondas usan bases temporales o transportes falsos.

## Checklist C2 — Estado coherente
- [x] Solo una feature en `in_progress`: #24 `tive-location-mapping`, según `feature_list.json` e `init.sh` («Feature en progreso: tive-location-mapping»).
- [x] `progress/current.md` describe la sesión activa de #24, con R14 como bloqueo. Dice «implementer: en curso» y «reviewer: pendiente»; lo actualiza el leader.

## Checklist C3 — Arquitectura
- [x] **domain sin imports de infrastructure.** `reconciliation/domain/reading-location-backfill.ts` solo importa el tipo `NormalizedReading` de `processing/domain`. `incidents/domain/tive-live.ts` y `tive-api/domain/tive-types.ts` solo ganan tipos. `reconciliation-rest-mapper.ts` sigue siendo puro.
  - El test R7 que usa `HttpTiveApiClient` está en `reconciliation/infrastructure/tracker-reading-location.test.ts`, no en `domain/`, porque `architecture.test.ts` lo prohíbe. Ese test sigue en verde.
- [x] **Los contratos de domain son interfaces puras:** `ReadingLocationBackfillStore` y `TiveRequestBudget`. `dryRunOf` y `estimatedPages` son funciones puras de dominio, sin IO.
- [x] **application depende de interfaces.** `BackfillReadingLocations` recibe `TiveApiClient`, `ReadingLocationBackfillStore` y `TiveRequestBudget`. Solo importa `@/tive-api/domain`, `@/processing/domain` y `@/reconciliation/domain`. `GetTiveLive` importa tipos de `@/tive-api/domain`. Los casos de uso nuevos no importan `pg`, `hono` ni infraestructura.
- [x] **infrastructure sin lógica de negocio.** `GuardedTiveFetch` implementa `TiveRequestBudget`. `DrizzleReadingLocationBackfillStore` implementa el puerto. El comando `backfill-reading-locations.ts` es la raíz de composición: argumentos, guardas, cableado y salida. La decisión de qué filas se completan vive en el caso de uso y en las condiciones SQL que fija la spec.

## Checklist C4 — TDD
- [x] **Cada R<n> tiene al menos un test que lo nombra.** Vi en mi ejecución los títulos `R1 (#24)` a `R13 (#24)` y `R15 (#24)` a `R22 (#24)` en verde (lista en «Output de ./init.sh»).
  - R23 es el propio `./init.sh` (abajo).
  - R14 no tiene test por diseño: se verifica con evidencia manual, que está pendiente de autorización.
  - Los tests citados en `traceability.md` existen con esos nombres.
- [x] **Historial por requisito, no todo junto.** Hay un commit por requisito o grupo, y cada uno trae sus tests con el código: R1, R2 … R7, R8–R10, R11–R13, R15, R17, R18–R19, R16, R20 y R21–R22. Es el criterio aceptado en revisiones anteriores. Cada commit actualiza la fila del commit anterior en `traceability.md`, porque el hash solo se conoce después.
- [x] **Ningún test viejo perdió su R-id.** `git diff main..HEAD` solo cambia cuatro títulos, todos con el sufijo «respaldo» para R21:
  - `R6 R7 R8 R9: … (respaldo: forma supuesta del estado)` y `R10: cancelar … (respaldo: …)` en `audit-and-tive-live.integration.test.ts`;
  - «respaldo (…): campos extra se ignoran…», que sigue dentro de `describe('R9: …')` en `http-tive-api-client.test.ts:164`;
  - `A2: … (respaldo: forma supuesta de trackerData)`, que conserva su prefijo `A2:` de `main`.

  No se borró ninguna aserción. Las únicas líneas de test eliminadas son esos títulos, dos imports ampliados y el fixture de `fakeTive` de #7, que ahora lleva además ubicación.

## Checklist C5 — Trazabilidad
- [x] `traceability.md` tiene R1–R13 y R15–R23 con test y commit. **Excepción acordada:** R14 «pendiente de autorización», bloqueada por la casilla humana y no por falta de implementación.
- [x] **Formato de los commits:** `<tipo>(tive-location-mapping): <desc> (R…)`. Los tipos `feat`, `fix`, `test` y `docs` tienen precedentes en `main` (#21, #18). Todos llevan sus R-ids.

## Checklist C6 — Spec aprobada
- [x] `requirements.md` tiene `status: approved` y la casilla «Aprobado por humano (fecha: 2026-12-09)» marcada.
- [x] `git log` de `requirements.md`, `design.md` y `tasks.md` solo muestra `a009e2f` (borrador) y `1d58d58` (aprobación). Ningún commit de la implementación los modifica.

## Checklist C7 — Sin código huérfano
- [ ] N/A — #24 no reemplaza ningún módulo. Amplía `mapLocation`, `mapTrackerPoint` y el upsert, y añade el relleno.
  - No borra ni renombra archivos de código.
  - Los campos nuevos que nadie consume, `Device.lastLocation` y `DeviceStatus.currentLocation`, los pide R4 a propósito (pregunta 1).

## Verificación por punto

### 1 · Seguridad del relleno (R11–R13): correcta

- **Solo `POST /authenticate` y `GET /Shipments/{id}/trackerData`.** `guarded-tive-fetch.ts:41-55` exige tres cosas:
  - el mismo `origin` que `TIVE_API_BASE_URL`;
  - el prefijo de ruta de la base;
  - `POST` + `/authenticate` exacto, o `GET` + `^/Shipments/[^/]+/trackerData$`.

  Cualquier otra petición lanza `GuardedTiveFetchError` sin llamar al `fetch` real (L57-62) y deja `remaining()` a 0 para el resto de la ejecución (L76). Además de los 9 casos del test, sondeé el guardia con un `fetch` falso, sin red. Rechaza todas estas peticiones sin despacharlas:
  - barra final y segmento vacío;
  - `%2e%2e` normalizado hacia `/Devices`;
  - método en minúsculas, `HEAD` y `DELETE`;
  - `/public/v3x`, `http:` en lugar de `https:` y un host con sufijo (`api.tive.com.evil.test`).

  La paginación del cliente no lo esquiva. `rewriteNext` lleva `next` al origen de la base, pero conserva la ruta, y el guardia vuelve a validarla.
- **Todas las peticiones pasan por el guardia, también el token.** El comando crea su propio `HttpTiveApiClient` con `fetchFn: guard.fetch` (`backfill-reading-locations.ts:117-121`). `TiveTokenProvider` usa ese mismo `fetchFn` para `POST {base}/authenticate`, y `performTiveRequest` también para cada reintento.
- **Sin redirecciones.** El guardia despacha con `{ ...init, redirect: 'error' }` (L65), que pisa cualquier `redirect` del llamante; lo comprobé pasando `redirect: 'follow'`. El cliente en modo solo lectura también lo fuerza.
- **El tope cuenta el token y los reintentos.** `dispatched` sube antes de cada despacho, así que también cuentan los fallos de red.
  - Al llegar al tope lanza el error sin despachar (L63). Los reintentos del cliente chocan con el guardia y no llegan a la red.
  - Lo cubren los tests `guarded-tive-fetch.test.ts` «cuenta cada despacho, también el token y los reintentos» (token + 503 + 200 = 3) y «al llegar al tope no despacha ninguna más».
  - Mi sonda con tope 2 y respuestas 503 dio 2 despachos y luego «tope alcanzado».
- **Sin `TIVE_READ_ONLY=true` o sin `--max-requests`, el comando no hace peticiones ni escribe.** Las guardas están en `backfill-reading-locations.ts:88-102`, antes de `loadTiveConfig`, del cliente y de crear el `Pool` de la ejecución real.
  - `--max-requests` solo admite enteros de 1 a 500; rechaza `0`, `501`, `abc`, `1.5` y `07a`.
  - Los tests R12 del comando comprueban código 1, 0 llamadas al `fetch` y una base inalcanzable que no se toca.
  - `loadTiveReadOnly` acepta `true` o `1`, como en el resto del proyecto (#4).
- **`--dry-run` no contacta con Tive.** La rama L74-86 retorna antes de cargar la configuración de Tive y de crear el guardia y el cliente. Solo hace el `SELECT` de `planPending`.
  - El test R11 lo comprueba en proceso (0 URLs) y como proceso hijo contra un servidor local que cuenta visitas (0). La tabla queda igual.
  - Como no puede hacer peticiones, `--dry-run` no exige `TIVE_READ_ONLY` ni `--max-requests`. Es coherente con design §6 y §12, paso 3 (ver H6).
- **Nunca inserta filas.** `fillLocations` es un único `UPDATE … FROM jsonb_to_recordset` por envío (`drizzle-reading-location-backfill-store.ts:78-90`), sin `INSERT`. Exige todo esto:
  - `shipment_id` del envío y `source = 'api'`;
  - fila sin ubicación: `latitude`, `longitude` y `location_address` nulas;
  - una lectura entrante con ubicación.

  Los tests R11 (almacén y comando) comprueban que `count(*)` no cambia, que un punto que la base no tiene no se inserta, y que la fila webhook y la de otro envío quedan intactas.
- **Un envío a medias queda intacto.** `getPaged` reúne todas las páginas antes de devolver, y el caso de uso solo escribe después (`backfill-reading-locations.use-case.ts:63-82`). El test R12 de integración (tope 3, cuatro páginas) da 3 peticiones, `budget_exhausted`, código 2 y una instantánea idéntica.
- **Una señal por envío, idempotente.**
  - El test R13 (un 404 y un envío completado) recibe una sola señal `{}` y el estado `partial`. La segunda ejecución emite 0 señales, completa 0 filas y deja la base igual.
  - El `UPDATE` sin filas no emite nada, porque las tablas de transición de `0006` quedan vacías.
- **La salida no imprime coordenadas, direcciones, IDs de Tive ni credenciales.**
  - El resumen (`LocationBackfillSummary`) y el plan (`LocationBackfillDryRun`) solo llevan recuentos, `failures` y `httpStatuses` con la ruta parametrizada `GET /Shipments/{shipmentId}/trackerData <código>`.
  - Los errores salen con mensajes genéricos (L80-82 y L139-142). Los de `ConfigError` solo nombran la variable (`config.ts:149-155`, `199-213`).
  - El test R11 comprueba que la salida no contiene `muestra-`, `10.002`, `20.002`, `wifi` ni el secreto. El test de configuración inválida no imprime el secreto.

### 2 · Upsert de R8 y R9 (`drizzle-reading-store.ts`): correcto
- **Una sola sentencia.** `INSERT … ON CONFLICT (device_id, entry_time) DO UPDATE SET latitude, longitude, location_address, location_method, raw = excluded.*`, con `setWhere` (L14-17 y L53-64). Exige las cuatro condiciones a la vez:
  - `readings.source = 'api'`;
  - `excluded.source = 'api'`;
  - la fila existente sin ubicación;
  - la lectura entrante con ubicación.

  En consecuencia:
  - una fila webhook no se pisa nunca;
  - una fila con ubicación no se pisa;
  - una lectura webhook nunca rellena;
  - no hay mezcla por columna.

  `SET` no incluye ninguna otra columna. El test R8 compara `id`, `source`, `shipment_id`, las medidas y `entry_time`.
- **`inserted` y `duplicate`.** `RETURNING (xmax = 0)`: una inserción da `inserted`; un relleno, o ninguna fila porque el `WHERE` no se cumple, da `duplicate`.
  - Llamadores de producción: el worker de #6 (`process-event.use-case.ts:36`) ignora el resultado, y la conciliación (`run-reconciliation-round.use-case.ts:253`) solo cuenta `inserted`. `readingsRecovered` no cambia de semántica.
  - El test R9 cubre la matriz de cuatro casos sin cambios, más la inserción.
  - El test de #7 R4 sigue en verde.
- **R10.** Los disparadores por sentencia de `0006_dashboard-notify.sql` solo notifican si sus tablas de transición tienen filas, así que un duplicado sin cambios no emite nada. Los tests R10 dan 0, 1 y 1 con un `NOTIFY` centinela, sin esperas por tiempo.
- **Sin cambios de esquema.** `git log main..HEAD -- apps/api/drizzle apps/api/src/db` está vacío.

### 3 · R19 y el aislamiento de #18: se mantiene
`belongsTo` (`get-tive-live.use-case.ts:89-92`) acepta la alerta en tres casos: si no trae `shipmentId` ni `publicShipmentId`, si `shipmentId === consultado` o si `publicShipmentId === consultado`. En cualquier otro caso la descarta.

Lo comprobé con una sonda del caso de uso sobre un puerto falso, con las ocho combinaciones:

| Identificadores de la alerta | Resultado |
| --- | --- |
| `{S}` | aceptada |
| `{public S}` | aceptada |
| `{X}` | `tive_alert_not_found` |
| `{public X}` | `tive_alert_not_found` |
| `{X, public S}` | aceptada |
| `{S, public X}` | aceptada |
| `{X, public Y}` | `tive_alert_not_found` |
| `{}` | aceptada |

Siguen siendo obligatorios el `alertId` exacto y la consulta por la ruta del propio envío. Con alguno de los dos identificadores presente y sin coincidencia, la alerta se descarta.

### 4 · Mapeo REST (R1–R6) y R7: conforme a la spec
- **`coordinatesOf`:** la regla del par con `asNumber` finito, `coordinates` primero y la raíz solo si no hay `coordinates`. El cero es un dato.
- **`asText`:** descarta los valores vacíos o con solo espacios y los que no son string, sin recortar el resto.
- **`mapLocation`:** dirección con el orden `formattedAddress` → `address` string → `address` objeto compuesto (orden fijo, recortado, sin vacíos). Método con `locationMethod` → `method`.
- **`mapTrackerPoint`:** usa `location` como objeto solo de respaldo (E3) y guarda en `raw` el elemento original.
- **`mapShipmentStatus`:** las claves que ya se leían tienen prioridad y `current*` es el respaldo.
- **Otros campos:** `batteryPowerPercent` es el respaldo de la batería y `publicShipmentId` es nuevo. `mapTrackerReading` copia las cuatro claves y guarda `raw: point.raw ?? point`.
- **`readings.raw`:** ninguna consulta de producción lo lee; solo lo escribe el relleno.

### 5 · Consola y «Consultar en Tive» (R15–R18, R20)
- **R15:** la subconsulta `"loc"` solo la usa el filtro `q` (L89), y la comparten el listado, los KPIs y la exportación. El test cubre las tres rutas.
- **R16:** `Detail.svelte` tiene tres ramas. Las coordenadas se interpolan sin comprobar si son verdaderas, así que `0, 0` se pinta. `TelemetryLocation` garantiza `latitude` y `longitude` no nulas.
- **R18:** `asLocation` exige que las dos coordenadas sean finitas y estén en rango; si no hay coordenadas válidas ni dirección, devuelve `null`. `shipment` solo es `null` si no hay medidas ni ubicación.
  - Las peticiones son las mismas de #18: token, estado y alertas, comprobadas en el test de la ruta.
  - La respuesta no expone `currentLocation`, `coordinates` ni `publicShipmentId`.
- **R20:** `liveLocationText` y la fila después de las medidas. `LIVE_OK` lleva `location: null`, así que las capturas de #18 no cambian.

### 6 · Alcance
- **Archivos que no cambian:** `normalizeReading`, el webhook, `main.ts`, la ventana y los checkpoints de la conciliación (`run-reconciliation-round.use-case.ts`), las migraciones y las muestras.
- **Muestras:** solo las toca `a3c6852`, anterior a la spec.
- **Lo que no hace:** no expone el relleno como ruta HTTP, no lo arranca con la API y no muestra el método de ubicación.
- **«Consultar en Tive»:** no llama a `getDevice` ni a `getDeviceStatus`. El doble del test lanza un error si se llaman.

### 7 · Fixtures reales (R21) y documentación (R22)
- **Cada muestra se usa en un test con R-id.** Lo comprobé por mi cuenta, muestra por muestra:

  | Muestra | Tests |
  | --- | --- |
  | `shipment-tracker-data.json` | R1, R7, R11 y R17 |
  | `device-last-location.json` | R3, R4 y R17 |
  | `shipment-status.json` | R3, R5 y R18 |
  | `shipment-alerts.json` | R3, R6, R18 y R19 |
  | `devices.json` | R4 |
  | `device.json`, `shipments.json` y `device-alerts.json` | R21 |

  Ver H5 sobre la precisión del test de tooling.
- **Documentación:** `docs/payloads/README.md`, `docs/probar-en-local.md` y `docs/tive/api.md` cubren lo que pide R22, y su test R22 pasa. La subsección del relleno describe con exactitud las guardas, `--dry-run`, la salida y los códigos.

### 8 · Convenciones de #23
- **Imports:** todos con `@/`, salvo `./` del mismo directorio y el `../../api/src/db/test-helpers.ts` del e2e entre apps, una excepción ya permitida. `tests/import-style.test.ts` sigue en verde.
- **Formato:** `oxfmt --check` da «All matched files use the correct format», con 441 archivos.

### 9 · Pasos de «R14 pendiente» del reporte: seguros y correctos
- **Pasos:**
  - siguen design §12;
  - exigen la casilla con topes y fecha;
  - detienen la API del 3000 antes de medir `count(*)`;
  - planifican con `--dry-run`, que no carga credenciales;
  - paran si las páginas estimadas más el token superan el tope;
  - ejecutan con `TIVE_READ_ONLY=true` y `--max-requests`;
  - repiten los recuentos y el plan;
  - registran la evidencia sin datos reales.
- **Recuento:** la consulta del paso 3 coincide con la definición de «fila sin ubicación» de la spec.
- **Entorno:** `--env-file-if-exists` no pisa `TIVE_READ_ONLY=true` si viene del shell.
- **Plan medido:** 31 envíos, 2818 lecturas y 70 peticiones estimadas. Cabe en la propuesta de 100.
- **El `--dry-run` del implementer sobre la base local fue solo lectura, por construcción:**
  - la rama `--dry-run` solo ejecuta el `SELECT` de `planPending` y no carga credenciales;
  - apuntó además `TIVE_API_BASE_URL` a un puerto cerrado.

## Observaciones (no bloqueantes)

| # | Severidad | Dónde | Hallazgo |
| --- | --- | --- | --- |
| H1 | Baja | `apps/api/src/reconciliation/infrastructure/run-reconciliation-round.integration.test.ts:86` y `:204` | El fixture de `fakeTive` añade ubicación con el comentario «no pisa la fila del webhook (R9)». La aserción de #7 R4 solo lee `entry_time, source`, así que no comprueba la ubicación de la fila webhook T1. Lo cubren ya la matriz R9 (`drizzle-reading-store.integration.test.ts`) y el test R11 del relleno. Se podría añadir `latitude`/`location_address` a esa consulta para que el comentario quede verificado ahí. |
| H2 | Baja | `apps/api/src/incidents/application/get-tive-live.use-case.test.ts:122-147` | R19 no tiene un caso explícito con **solo** `publicShipmentId` distinto (sin `shipmentId`). El código es correcto: lo comprobé con la sonda del punto 3. El caso de solo `shipmentId` distinto lo cubre el test de #18 con `shipmentId: 'another'`. |
| H3 | Baja (rendimiento) | `apps/api/src/dashboard/infrastructure/drizzle-dashboard-repository.ts:123-127` | Con `location_address IS NOT NULL`, la subconsulta `"loc"` recorre el índice (`device_id`, `entry_time`) hacia atrás hasta encontrar una dirección. Si un dispositivo no tiene ninguna, lee todas sus lecturas por cada incidencia del filtro. Es lo que acepta design §7, que no permite índices nuevos. Conviene vigilarlo cuando crezca `readings`; un índice parcial sería trabajo de otra feature. |
| H4 | Info | `apps/api/src/reconciliation/application/backfill-reading-locations.use-case.ts:157-161` | Si la última petición permitida falla (por ejemplo, un 404 que agota el tope), el envío no se cuenta en `shipmentsFailed` ni en `failures`, y el estado es `budget_exhausted`. Sigue design §6. `httpStatuses` muestra igualmente ese 404. |
| H5 | Info | `tests/tive-location-docs.test.ts:26-28` | El test R21 de tooling comprueba que el **archivo** de test cita la muestra y contiene algún `R<n> (#24)`, no que la cita esté dentro de un test con R-id. Hoy se cumple de verdad (punto 7), pero la protección es débil frente a cambios futuros. |
| H6 | Info | `apps/api/src/reconciliation/infrastructure/backfill-reading-locations.ts:74-86` | `--dry-run` no exige `TIVE_READ_ONLY=true` ni `--max-requests`. Es coherente con design §6 y §12 y con el test R11 del proceso hijo, e inocuo: no carga credenciales ni crea el cliente. |
| H7 | Info | `progress/impl_tive-location-mapping.md:175` (R14, paso 8) | Arrancar la API con `TIVE_READ_ONLY=true` activa el bucle de conciliación, que hace peticiones GET reales fuera de los topes de la casilla de R14. Design §12 lo acepta como la operación habitual en local. Conviene que el humano lo tenga presente al fijar la autorización. |

## Output de ./init.sh

`./init.sh` completo, sin `--harness-only`, sobre `c393ee9`. Salió con **exit 0** a la primera y no hubo ningún `EADDRINUSE`. Log completo: `/tmp/claude-1000/s/880479300233/scratchpad/init_full.log`.

```
→ Verificando entorno...            ✅ node, pnpm, docker, graphify · .env · DATABASE_URL
→ Instalando dependencias...         ✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness ✅ feature_list.json válido · ⚠️ Feature en progreso: tive-location-mapping
                                     ✅ Feature 'tive-location-mapping' supera los gates para in_progress
                                     ✅ STATUS.md sincronizado con feature_list.json
→ Build...                           ⚠️ BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
  apps/api test:              ℹ tests 479  ℹ pass 479  ℹ fail 0
  apps/web test (unit):       ℹ tests 95   ℹ pass 95   ℹ fail 0
  apps/web test (e2e):        161 passed (5.9m)
  tooling raíz:               ℹ tests 54   ℹ pass 54   ℹ fail 0
  apps/web test:integration:  ℹ tests 0    ℹ pass 0    ℹ fail 0
  apps/api test:integration:  ℹ tests 204  ℹ pass 204  ℹ fail 0
  tooling raíz integración:   ℹ tests 4    ℹ pass 4    ℹ fail 0
✅ Tests pasados (421 s)
→ Lint...  $ oxfmt --check → All matched files use the correct format. Finished in 685ms on 441 files  ✅ Lint sin errores
→ Typecheck... apps/api tsc Done · apps/web svelte-check COMPLETED 396 FILES 0 ERRORS 0 WARNINGS  ✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
  Features: 21/25 completadas | 1 pendientes
EXIT=0
```

**Tests de #24 en verde en esta ejecución:**

| Suite | Tests |
| --- | --- |
| Unitarios de la API | R1–R7, R11, R12 (caso de uso, comando y transporte), R13, R18, R19 y R21 |
| Integración de la API | R7, R8, R9, R10, R11 (×2), R12, R13, R15, R17, R18 y R19 |
| Web | R20 (unitario y e2e) y los 4 e2e de R16 |
| Tooling | R21 y R22 |

Las cifras coinciden con las del reporte del implementer, incluidas las de la línea base más los tests nuevos.

**Capturas.** La suite reescribió 34 PNG por el ruido de fecha y hora relativo a `Date.now()`:

- las 33 que lista el reporte;
- `ui-redesign/muro-1920x1080-dark` y `muro-360x800-dark`, que muestran el reloj del Modo muro.

Ninguna pertenece a R16 ni a R20. Las restauré con `git checkout -- apps/web/tests/screenshots`. El árbol queda con los mismos cambios ajenos que al empezar: `STATUS.md`, `feature_list.json` y `specs/ui-dashboard-redesign/`.
