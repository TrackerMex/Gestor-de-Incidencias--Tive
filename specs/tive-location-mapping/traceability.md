---
feature: "tive-location-mapping"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[tive-location-mapping]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R1 (#24): trackerData con la forma real (coordinates, location string, locationMethod)` | `95aa052` feat(tive-location-mapping): map trackerData location from the real REST shape (R1) |
| R2 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R2 (#24): reglas tolerantes de la ubicación de un punto de trackerData` | `f073b23` feat(tive-location-mapping): tolerant location rules for trackerData points (R2) |
| R3 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R3 (#24): objeto de ubicación compartido y dirección compuesta` | `9981c0e` feat(tive-location-mapping): shared location object with composed address (R3) |
| R4 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R4 (#24): lastLocation del dispositivo y estado del dispositivo con la forma real` | `ccb639d` feat(tive-location-mapping): device lastLocation and device status battery fallback (R4) |
| R5 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R5 (#24): estado del envío con la forma real` | `964028d` fix(tive-location-mapping): read shipment status measures and location from the real shape (R5) |
| R6 | `apps/api/src/tive-api/infrastructure/http-tive-api-client.test.ts::R6 (#24): publicShipmentId en las alertas REST` | `72547d8` feat(tive-location-mapping): expose publicShipmentId on REST alerts (R6) |
| R7 | `apps/api/src/reconciliation/domain/reconciliation-rest-mapper.test.ts::R7 (#24): la lectura api copia la ubicación del punto y guarda el JSON original`; `apps/api/src/reconciliation/infrastructure/tracker-reading-location.test.ts::R7 (#24): de la muestra real de trackerData a la lectura normalizada`; `apps/api/src/reconciliation/infrastructure/run-reconciliation-round.integration.test.ts::R7 (#24): la ronda guarda la ubicación de las lecturas api` | `6d8c476` feat(tive-location-mapping): api readings copy location and keep the original Tive point (R7) |
| R8 | `apps/api/src/processing/infrastructure/drizzle-reading-store.integration.test.ts::R8 (#24): el upsert completa una lectura api sin ubicación` | `d4c29a7` feat(tive-location-mapping): reading upsert fills missing api location in one statement (R8,R9,R10) |
| R9 | `apps/api/src/processing/infrastructure/drizzle-reading-store.integration.test.ts::R9 (#24): casos sin cambios y semántica de inserted`; #7 R4 sigue en `apps/api/src/reconciliation/infrastructure/run-reconciliation-round.integration.test.ts` | `d4c29a7` feat(tive-location-mapping): reading upsert fills missing api location in one statement (R8,R9,R10) |
| R10 | `apps/api/src/processing/infrastructure/drizzle-reading-store.integration.test.ts::R10 (#24): señales dashboard_invalidate del upsert` | `d4c29a7` feat(tive-location-mapping): reading upsert fills missing api location in one statement (R8,R9,R10) |
| R11 | `apps/api/src/reconciliation/infrastructure/backfill-reading-locations.integration.test.ts::R11 (#24): relleno de ubicaciones contra Postgres con un transporte falso`; `apps/api/src/reconciliation/application/backfill-reading-locations.use-case.test.ts::R11 (#24): relleno con ventana explícita, solo completando filas`; `apps/api/src/reconciliation/infrastructure/drizzle-reading-location-backfill-store.integration.test.ts::R11 (#24): plan y relleno del almacén, sin insertar` | `e24e8f1` feat(tive-location-mapping): readings:backfill-locations command with read-only guard and request cap (R11,R12,R13) |
| R12 | `apps/api/src/reconciliation/infrastructure/backfill-reading-locations.test.ts::R12 (#24): guardas del comando antes de cualquier petición`; `apps/api/src/reconciliation/infrastructure/guarded-tive-fetch.test.ts::R12 (#24): transporte del relleno con rutas permitidas, sin redirecciones y con tope`; `apps/api/src/reconciliation/infrastructure/backfill-reading-locations.integration.test.ts::R12 (#24): el tope corta el relleno sin escribir el envío en curso`; `apps/api/src/reconciliation/application/backfill-reading-locations.use-case.test.ts::R12 (#24): el presupuesto de peticiones corta el relleno` | `e24e8f1` feat(tive-location-mapping): readings:backfill-locations command with read-only guard and request cap (R11,R12,R13) |
| R13 | `apps/api/src/reconciliation/infrastructure/backfill-reading-locations.integration.test.ts::R13 (#24): atomicidad por envío, señales, fallos parciales e idempotencia`; `apps/api/src/reconciliation/application/backfill-reading-locations.use-case.test.ts::R13 (#24): fallos por envío y continuación` | `e24e8f1` feat(tive-location-mapping): readings:backfill-locations command with read-only guard and request cap (R11,R12,R13) |
| R14 | pendiente | pendiente |
| R15 | `apps/api/src/dashboard/infrastructure/incident-location-search.integration.test.ts::R15 (#24): la búsqueda usa la última dirección conocida del dispositivo` | `5ff93cd` fix(tive-location-mapping): search the latest known device address (R15) |
| R16 | `apps/web/tests/tive-location-mapping.spec.ts::R16 (#24): tarjeta «Ubicación» del detalle` | `884b523` fix(tive-location-mapping): detail location card shows coordinates when there is no address (R16) |
| R17 | `apps/api/src/reconciliation/infrastructure/run-reconciliation-round.integration.test.ts::R17 (#24): de trackerData real a la telemetría de la consola` | `7063867` test(tive-location-mapping): chain from real trackerData to console telemetry location (R17) |
| R18 | `apps/api/src/incidents/application/get-tive-live.use-case.test.ts::R18 (#24): «Consultar en Tive» devuelve medidas y ubicación del envío`; `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R18 (#24): con shipment-status.json devuelve medidas y ubicación sin tive_no_data ni peticiones extra` | `6846ce8` fix(tive-location-mapping): Consultar en Tive returns shipment location and accepts alerts by publicShipmentId (R18,R19) |
| R19 | `apps/api/src/incidents/application/get-tive-live.use-case.test.ts::R19 (#24): selección de la alerta con shipmentId o publicShipmentId`; `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R19 (#24): con shipment-alerts.json acepta la alerta del envío por publicShipmentId` | `6846ce8` fix(tive-location-mapping): Consultar en Tive returns shipment location and accepts alerts by publicShipmentId (R18,R19) |
| R20 | `apps/web/tests/audit-tive-live.spec.ts::R20 (#24): fila «Ubicación» del panel con dirección, solo con coordenadas y sin ubicación`; `apps/web/src/lib/audit-and-tive-live.test.ts::R20 (#24): texto de la fila «Ubicación» con dirección, coordenadas o sin ubicación` | `7b45e49` feat(tive-location-mapping): live panel shows the shipment location row (R20) |
| R21 | pendiente | pendiente |
| R22 | pendiente | pendiente |
| R23 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
R14 se cubre con la evidencia de `progress/impl_tive-location-mapping.md`, no con un test. Su fila cita esa evidencia y el commit que la registra.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
