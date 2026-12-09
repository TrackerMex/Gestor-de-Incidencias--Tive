---
feature: "tive-location-mapping"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[tive-location-mapping]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden. Los tests nombran el R-id
> con el número de la feature (`R1 (#24): …`). Ver [[design]] para las decisiones
> de cada requisito.
>
> Orden sugerido:
> 1. R1–R6 (cliente);
> 2. R7 (mapeador);
> 3. R8–R10 (upsert);
> 4. R11–R13 (relleno);
> 5. R15–R17 (consola);
> 6. R18–R20 («Consultar en Tive»);
> 7. R21 y R22;
> 8. R23.
>
> R14 va al final y solo con la autorización de lecturas reales marcada.

## R1 — `trackerData` con la forma real (`coordinates`, `location` string, `locationMethod`)

- [ ] (1) Escribir el test que falla para R1 en `http-tive-api-client.test.ts`. El `fetch` falso sirve `docs/payloads/rest/shipment-tracker-data.json`. Se espera la ubicación del segundo punto y la ausencia de ubicación del primero, con sus medidas intactas. Hoy falla porque el cliente lee `latitude` en la raíz.
- [ ] (2) Implementación mínima en `mapTrackerPoint` y en `TrackerDataPoint`: `locationAddress`, `locationMethod` y coordenadas desde `coordinates`.
- [ ] (3) Refactor con los tests en verde. Extraer las funciones auxiliares de coordenadas y textos (§1).

## R2 — reglas tolerantes de la ubicación de un punto

- [ ] (1) Escribir el test de tabla que falla para R2: par incompleto, raíz como respaldo, `location` objeto, textos vacíos o no string, `0, 0` y coordenadas en string numérico.
- [ ] (2) Implementación mínima de la regla del par, el respaldo y `location` objeto en `mapTrackerPoint`.
- [ ] (3) Refactor con los tests en verde.

## R3 — objeto de ubicación compartido y dirección compuesta

- [ ] (1) Escribir el test que falla para R3 con `shipment-alerts.json`, `device-last-location.json` y `shipment-status.json`, más direcciones objeto sintéticas completas y vacías.
- [ ] (2) Implementación mínima: reescribir `mapLocation` con coordenadas anidadas, `formattedAddress`, `address` string y `address` objeto compuesto, y el método.
- [ ] (3) Refactor con los tests en verde. Comprobar que el test de alertas de 2026-12-08 sigue igual.

## R4 — `lastLocation` del dispositivo y estado del dispositivo

- [ ] (1) Escribir el test que falla para R4 con `device-last-location.json`, un dispositivo de `devices.json` sin `lastLocation` y un estado sintético con `currentLocation` y `batteryPowerPercent`.
- [ ] (2) Implementación mínima: `Device.lastLocation` en el tipo y en `mapDevice`, y `batteryPowerPercent` como respaldo en `mapDeviceStatus`.
- [ ] (3) Refactor con los tests en verde. El test «campos extra se ignoran» sigue igual.

## R5 — estado del envío con la forma real

- [ ] (1) Escribir el test que falla para R5 con `shipment-status.json`: medidas `current*`, `lastUpdatedAt` y `currentLocation`.
- [ ] (2) Implementación mínima en `mapShipmentStatus` y en `ShipmentStatus.currentLocation`.
- [ ] (3) Refactor con los tests en verde. Los tests de #18 con `temperatureCelsius` siguen en verde y se renombran como «respaldo».

## R6 — `publicShipmentId` en las alertas

- [ ] (1) Escribir el test que falla para R6 con `shipment-alerts.json`: `shipmentId` `muestra-216` y `publicShipmentId` `muestra-200`.
- [ ] (2) Implementación mínima en `mapAlert` y en `TiveAlert`.
- [ ] (3) Refactor con los tests en verde. Comprobar que `mapShipmentAlert` sigue usando el ID de la consulta.

## R7 — la lectura api copia la ubicación y guarda el JSON original

- [ ] (1) Escribir los tests que fallan para R7:
  - unitario de `mapTrackerReading` con el punto mapeado por el cliente desde la muestra: la ubicación y `raw` igual al elemento original;
  - integración de la ronda: lecturas api nuevas con ubicación en `readings`.
- [ ] (2) Implementación mínima: `raw` en `mapTrackerPoint` y copia de las cuatro claves en `mapTrackerReading`, con `raw: point.raw ?? point`.
- [ ] (3) Refactor con los tests en verde. Añadir ubicación a los dobles del puerto de la conciliación.

## R8 — el upsert completa una lectura api sin ubicación

- [ ] (1) Escribir el test de integración que falla para R8: se siembra una fila api sin ubicación y se hace el upsert con ubicación. Se esperan las cinco columnas completadas, el resto intacto, el mismo `count(*)` y `'duplicate'`.
- [ ] (2) Implementación mínima en `DrizzleReadingStore.upsert`: `ON CONFLICT … DO UPDATE` con el `SET` y el `WHERE` del §5.
- [ ] (3) Refactor con los tests en verde.

## R9 — casos sin cambios y semántica de `'inserted'`

- [ ] (1) Escribir el test de integración que falla para R9 con la matriz de [[requirements]]: webhook frente a api, fila ya con ubicación, lectura sin ubicación, lectura webhook e inserción nueva.
- [ ] (2) Implementación mínima: completar el `WHERE` y el `RETURNING` con `(xmax = 0)`, o la CTE alternativa.
- [ ] (3) Refactor con los tests en verde. El test de #7 R4 y los del worker de #6 siguen en verde.

## R10 — señales `dashboard_invalidate` del upsert

- [ ] (1) Escribir el test de integración que falla para R10 con `LISTEN dashboard_invalidate`. Un duplicado sin cambios no da ninguna señal; un relleno da una y una inserción, una. Si el estado actual ya pasa alguno de los casos, el test lo fija como regresión.
- [ ] (2) Implementación mínima: ajustar el `WHERE` si algún caso emite de más. No debería hacer falta una migración.
- [ ] (3) Refactor con los tests en verde.

## R11 — relleno con ventana explícita, solo completando filas

- [ ] (1) Escribir los tests que fallan para R11:
  - unitario de `BackfillReadingLocations` con dobles: ventanas, orden y resumen;
  - integración del almacén con Postgres: plan, relleno, `count(*)` igual, sin inserción de puntos ajenos y fila webhook intacta;
  - `--dry-run` sin peticiones.
- [ ] (2) Implementación mínima de los puertos de `reading-location-backfill.ts`, el caso de uso, `drizzle-reading-location-backfill-store.ts`, el comando y el script `readings:backfill-locations`.
- [ ] (3) Refactor con los tests en verde. Comprobar que la salida no contiene coordenadas, direcciones ni IDs.

## R12 — guardas del relleno: solo lectura, rutas permitidas y tope

- [ ] (1) Escribir los tests que fallan para R12:
  - sin `TIVE_READ_ONLY=true` o sin `--max-requests`, 0 peticiones y código distinto de cero;
  - una ruta no permitida se rechaza sin despacharla;
  - con tope 3 y 4 páginas, se despachan 3, el envío queda sin cambios y el estado es `budget_exhausted`.
- [ ] (2) Implementación mínima de `guarded-tive-fetch.ts` y de la validación de argumentos y entorno del comando.
- [ ] (3) Refactor con los tests en verde.

## R13 — atomicidad por envío, señales, fallos parciales e idempotencia

- [ ] (1) Escribir el test de integración que falla para R13 con dos envíos. Uno falla con 404 y el otro se completa con una sola señal. Una segunda ejecución completa 0 filas y no emite señales. Se esperan el estado `partial` y el código 2.
- [ ] (2) Implementación mínima: un `UPDATE … FROM (VALUES …)` por envío y la continuación tras un fallo.
- [ ] (3) Refactor con los tests en verde.

## R14 — verificación en local contra Omnisource (con autorización)

- [ ] (1) Comprobar que la casilla de «Autorización de lecturas reales» está marcada y anotar sus topes. Si no lo está, pedir al humano que ejecute él el procedimiento. Registrar los recuentos previos con la API detenida y el plan del `--dry-run`. Si el plan supera el tope, parar.
- [ ] (2) Ejecutar el relleno y las comprobaciones de consola y de «Consultar en Tive» de [[design]] §12, sin superar los topes.
- [ ] (3) Registrar la evidencia en `progress/impl_tive-location-mapping.md`, sin datos reales. Si algo no cuadra (por ejemplo, la unidad de la temperatura), documentarlo y avisar al leader.

## R15 — búsqueda por la última dirección conocida

- [ ] (1) Escribir el test de integración que falla para R15: una lectura antigua con dirección y otra posterior sin ubicación. `q` debe encontrar la incidencia; hoy no la encuentra.
- [ ] (2) Implementación mínima: `location_address IS NOT NULL` en la subconsulta `"loc"`.
- [ ] (3) Refactor con los tests en verde. Los tests de #14 (filtros, KPIs y exportación) siguen igual.

## R16 — el detalle muestra las coordenadas si falta la dirección

- [ ] (1) Escribir el e2e que falla para R16 en `apps/web/tests/tive-location-mapping.spec.ts`, con API y Postgres reales: con dirección, solo con coordenadas (también `0, 0`) y sin ubicación.
- [ ] (2) Implementación mínima en la tarjeta «Ubicación» de `Detail.svelte`.
- [ ] (3) Refactor con los tests en verde. Si cambia alguna captura, regenerarla y pedir la revisión del humano.

## R17 — de `trackerData` real a la telemetría de la consola

- [ ] (1) Escribir el test de integración de cadena que falla para R17: cliente con la muestra, ronda, almacén y telemetría con un rango explícito. Se espera `location` con `10.027`, `-20.024` y `muestra-206`.
- [ ] (2) Implementación mínima: no debería hacer falta código más allá de R1–R9. Corregir lo que falte.
- [ ] (3) Refactor con los tests en verde. Los e2e de los mapas de #17 y #20 siguen en verde.

## R18 — «Consultar en Tive» devuelve medidas y ubicación del envío

- [ ] (1) Escribir el test que falla para R18 en el caso de uso y en `audit-and-tive-live.integration.test.ts`, con `shipment-status.json`:
  - medidas y ubicación, sin `tive_no_data`;
  - solo ubicación;
  - sin datos;
  - mismo número de peticiones que hoy.
- [ ] (2) Implementación mínima en `tive-live.ts` y en `asShipment`.
- [ ] (3) Refactor con los tests en verde.

## R19 — selección de la alerta con `publicShipmentId`

- [ ] (1) Escribir el test que falla para R19 con `shipment-alerts.json`:
  - la alerta del envío se acepta, con su condición y `observedAt`;
  - con los dos identificadores distintos, `tive_alert_not_found`;
  - sin identificadores, se acepta.
- [ ] (2) Implementación mínima del filtro en `GetTiveLive.execute`.
- [ ] (3) Refactor con los tests en verde.

## R20 — el panel en vivo muestra la ubicación

- [ ] (1) Escribir el e2e que falla para R20 en `apps/web/tests/audit-tive-live.spec.ts`, con la ruta simulada en tres variantes: con dirección, solo con coordenadas y sin ubicación.
- [ ] (2) Implementación mínima en `tive-live-view.ts` y en `TiveLivePanel.svelte`.
- [ ] (3) Refactor con los tests en verde.

## R21 — tests sobre las muestras reales

- [ ] (1) Inventariar los tests con forma supuesta y comprobar que cada muestra real tiene al menos un test con R-id que la lee del disco. Falla mientras falte alguna.
- [ ] (2) Implementación mínima: ayuda de lectura de muestras, si hace falta, y renombrar los casos supuestos como «respaldo».
- [ ] (3) Refactor con los tests en verde (`pnpm test` y `pnpm test:integration`).

## R22 — documentación al día

- [ ] (1) Escribir el test de tooling que falla para R22 en `tests/tive-location-docs.test.ts`: cada comando `node` del README de muestras lleva el hook.
- [ ] (2) Implementación mínima: corregir `docs/payloads/README.md` y documentar el relleno en `docs/probar-en-local.md` y la forma confirmada en `docs/tive/api.md`.
- [ ] (3) Refactor con los tests en verde.

## R23 — sin regresiones

- [ ] (1) Ejecutar `./init.sh` completo antes de cerrar y anotar cualquier fallo.
- [ ] (2) Corregir lo que falle, sin cambiar requisitos ya verdes.
- [ ] (3) Ejecutar `graphify update .`, repetir `./init.sh` y registrar el resultado en `progress/impl_tive-location-mapping.md`.
