---
feature: "reconciliation"
status: approved
tags: [harness, spec]
---

# Requisitos — [[reconciliation]]

> Feature #7 · issue TIV-6 · prioridad P2.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas, [[../../docs/architecture|architecture]]
> para las reglas de arquitectura, [[../../docs/tive/api|Tive REST API]] para el contrato remoto,
> [[../tive-api-client/requirements|tive-api-client]] (#5) /
> [[../event-worker/requirements|event-worker]] (#6) para cliente y upserts, y
> [[../gap-detection/requirements|gap-detection]] (#8) para el disparo compartido `ReconciliationTrigger` y el contexto local de envíos activos.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Recupera eventos que el webhook no entregó (probado con el receptor apagado) | R2, R3, R4 |
| Métrica de eventos recuperados por ronda | R5, R7, R8 |
| Nunca supera el límite de la API | R2, R6, R10 |
| Confirmado cómo cruzar alertas de la API con las del webhook | R4 (depende de confirmación real en #4) |
| (Candado, errores parciales por envío, trigger compartido con #8, UI admin y arquitectura) | R1, R5, R6, R9 |
| #8 dispone de envíos activos e intervalos de reporte en almacenamiento local | R10 |

## Requisitos funcionales

### Exclusión mutua, trigger compartido y obtención de datos desde Tive

- **R1**: WHEN se dispara una ronda de conciliación (automática periódica, manual `POST /api/reconciliation/run`, o temprana desde `ReconciliationTrigger` de #8 con `scope: 'full' | { shipmentId }` y `reason`), THE SYSTEM SHALL intentar adquirir de forma atómica un advisory lock exclusivo en Postgres (`pg_try_advisory_lock`) con clave fija de conciliación; IF el candado ya está ocupado por otra ronda en curso, THEN THE SYSTEM SHALL rechazar el disparo sin llamar a Tive ni modificar `sync_checkpoints` (devolviendo `'busy'` al trigger, `409 Conflict` si fue disparo manual, u omitiendo el ciclo si fue automático), y SHALL liberar el candado en `finally` al terminar o fallar. Verificable con un test de integración concurrente contra Postgres.
- **R2**: WHEN una ronda adquiere el candado, THE SYSTEM SHALL usar la instancia compartida de `TiveApiClient` (#5, respetando su límite de 100 req/min) para listar envíos activos (`listShipments({ states: ['Active'] })`, o el envío puntual si `scope` es `{ shipmentId }`) y, para cada envío, consultar `getShipmentTrackerData` y `getShipmentAlerts` desde `(checkpoint_del_envío - RECONCILIATION_OVERLAP_MINUTES)` (por defecto `30` min; si ese envío aún no tiene checkpoint propio, desde `now - RECONCILIATION_INITIAL_LOOKBACK_HOURS`, por defecto `24` h). Verificable con tests unitarios usando un transporte falso de #5.
- **R3**: WHEN un envío que tenía checkpoint activo previo aparece en `Completed` (`listShipments({ states: ['Completed'], start })`) y no registra aún consulta final, THE SYSTEM SHALL ejecutar una última consulta de `getShipmentTrackerData` y `getShipmentAlerts` hasta su fecha de finalización (o `now`), procesar los registros recuperados y marcar ese envío como cerrado en conciliación para no volver a consultarlo en rondas posteriores. Verificable con tests unitarios simulando la transición de envío activo a completado.

### Normalización, dedupe y avance por envío ante errores parciales

- **R4**: WHEN la ronda recibe mediciones y alertas REST de Tive, THE SYSTEM SHALL normalizar las fechas con `parseTolerantDate` (#6) a UTC ms, derivar `is_closed` de alertas como `reasons.includes('Closed')` (`docs/tive/api.md` § Consultar alertas, #2 decisión 2), y persistir mediante `ReadingStore` y `AlertStore` (#6) con `source = 'api'` (`INSERT ... ON CONFLICT DO NOTHING`), actualizando incidencias mediante `IncidentLifecycle` (#6, sin columna `source` en `incidents` y sin modificar `incidents.status` según H1); los eventos previamente entregados por webhook (#3 + #6) SHALL NO duplicar filas en `readings`, `alerts`, `incidents` ni `incident_events`. **Dependencia declarada con #4**: el cierre definitivo de #7 depende de que #4 (`webhook-live-test`) confirme con payloads reales la equivalencia `Alert.AlertId` ↔ `alertId` REST; si una alerta de la API no coincide con el formato esperado, #7 registra la discrepancia en el resumen de ronda. Verificable con un test de integración que siembra eventos por webhook y reconcilia los mismos más nuevos vía transporte falso de #5.
- **R5**: WHEN una ronda procesa envíos, THE SYSTEM SHALL contabilizar por ronda las filas efectivamente insertadas (`readingsRecovered`, `alertsRecovered`, `incidentsAffected`) y mantener el checkpoint **por envío** (`sync_checkpoints` con `key = 'reconciliation:shipment:<shipmentId>'`): cada envío que termina sin error avanza su propio `cursor_at` a `roundStartedAt` aunque otros envíos fallen; IF un envío falla durante la ronda (error parcial), THEN THE SYSTEM SHALL conservar su `cursor_at` previo, incrementar su contador de fallos consecutivos y continuar con los demás envíos; al alcanzar `RECONCILIATION_MAX_SHIPMENT_FAILURES` (por defecto `5`), marcará ese envío como apartado con aviso visible en el resumen de ronda para que no degrade indefinidamente el presupuesto de API. Verificable con tests unitarios y de integración ante fallo parcial y envío bloqueado.

### Programación automática, disparo manual asíncrono y UI de administración

- **R6**: WHEN se carga la configuración mediante `loadReconciliationConfig(env)` en `apps/api/src/config/config.ts` (sin alterar `loadConfig`), THE SYSTEM SHALL leer `RECONCILIATION_ENABLED` (booleano, por defecto `true`), `RECONCILIATION_INTERVAL_MS` (entero positivo, por defecto `900000` = 15 min), `RECONCILIATION_OVERLAP_MINUTES` (entero positivo, por defecto `30`), `RECONCILIATION_INITIAL_LOOKBACK_HOURS` (entero positivo, por defecto `24`) y `RECONCILIATION_MAX_SHIPMENT_FAILURES` (entero positivo, por defecto `5`) desde `env`, registrándolas en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`; WHILE `RECONCILIATION_ENABLED=true` y exista configuración válida de Tive, THE SYSTEM SHALL ejecutar rondas periódicas cada `RECONCILIATION_INTERVAL_MS` ms con parada limpia ante `SIGINT`/`SIGTERM`, sin ejecutar una ronda propia inmediata al arrancar (la ronda temprana de arranque tras una caída la dispara #8 mediante el puerto compartido `ReconciliationTrigger`) y sin impedir el arranque de `/health` ni del tablero público si faltan credenciales de Tive. Verificable con tests unitarios de config y del bucle con reloj falso.
- **R7**: WHEN un usuario autenticado con rol `admin` (permiso `tive:sync:run` de #9) invoca `POST /api/reconciliation/run`, THE SYSTEM SHALL validar la disponibilidad del candado (`409 Conflict` si ya hay una ronda en curso), iniciar la ronda en segundo plano sin bloquear la petición HTTP, registrar el disparo en `audit_log` (#9) con `actorUserId`, `action = 'reconciliation:manual_run'` y `detail` con `runId` y `reason = 'manual'`, y responder inmediatamente `202 Accepted` con `{ accepted: true, runId, startedAt }`; WHEN el `admin` consulta `GET /api/reconciliation/status`, THE SYSTEM SHALL responder `200` con `{ running, lastRun }` donde `lastRun` incluye `runId`, `reason`, `status`, `startedAt`, `finishedAt`, `shipmentsProcessed`, `readingsRecovered`, `alertsRecovered`, `incidentsAffected`, `parkedShipments` y `errors` (o `null` si no ha corrido ninguna); IF falta sesión, THEN responder `401`; IF el rol es `monitorista`, THEN responder `403`. Verificable con tests HTTP y de integración.
- **R8**: WHEN un usuario con rol `admin` abre «Administración → Conciliación» en `apps/web/` ([[../../docs/design/maqueta|maqueta]]), THE SYSTEM SHALL mostrar el estado actual (`running`), las métricas de la última ronda (fechas en `America/Mexico_City`, «Hora de México», envíos procesados, lecturas y alertas recuperadas, `incidentsAffected`, envíos apartados y errores parciales) y el botón «Conciliar ahora» (`POST /api/reconciliation/run` → `202`), consultando `GET /api/reconciliation/status` hasta que finalice la ronda y mostrando aviso si ya hay ronda en curso (`409`); WHILE el visitante no tenga sesión o sea `monitorista`, THE SYSTEM SHALL ocultar la vista y bloquear su acceso. Verificable con tests Playwright.

### Compatibilidad, higiene y arquitectura

- **R9**: THE SYSTEM SHALL organizar `apps/api/src/reconciliation/` según [[../../docs/architecture|architecture]]: tipos, errores y puertos (`ReconciliationLock`, `CheckpointStore`, `ReconciliationStatusStore`, `ReconciliationTrigger` y el almacén del contexto de R10) en `domain/` sin imports de `hono`, `pg`, `drizzle` ni `infrastructure/`; casos de uso (`RunReconciliationRound`, `GetReconciliationStatus`) en `application/` reutilizando `TiveApiClient` (#5), `ReadingStore`/`AlertStore` (#6), `IncidentLifecycle` (#6) y `AuditLogger` (#9); y adaptadores (`PostgresReconciliationLock`, `DrizzleCheckpointStore`, `reconciliation.routes.ts`, `reconciliation-loop.ts`) en `infrastructure/`, cumpliendo `apps/api/src/architecture.test.ts`, manteniendo en verde #3 y #6, y sin exponer secretos de Tive en respuestas, logs ni `audit_log`.

### Contexto de envíos activos para #8

- **R10**: WHEN se admite una ronda completa o puntual, THE SYSTEM SHALL refrescar y guardar en Postgres la instantánea de todos los envíos activos de la cuenta y la hora UTC de la consulta de esa lista. Reutiliza el listado paginado de R2 en rondas completas y realiza el mismo listado en rondas puntuales, que siguen recuperando mediciones y alertas solo del envío solicitado. Para cada envío activo guarda su ID opaco, su inicio cuando se conoce y los dispositivos asociados, con la referencia temporal de asociación y el intervalo de reporte de cada uno. Consulta `transmissionInterval` de `GET /Devices/{deviceId}` por el cliente compartido de #5, con un máximo de una consulta lógica por dispositivo distinto y ronda, bajo su límite de 100 solicitudes por 60 s por método, plantilla y cuenta, incluidos los reintentos. Una consulta individual fallida o sin intervalo deja ese dato desconocido y permite publicar una lista de envíos completa. Si falla el listado o queda incompleto, conserva la última instantánea completa y su hora original. Una lista completa vacía se guarda como tal. Antes de la primera publicación, el lector devuelve ausencia de instantánea. Verificable con transporte falso, reloj e integración con Postgres. [Tive — Envíos](../../docs/tive/api.md#envíos) · [Tive — Trackers](../../docs/tive/api.md#trackers) · [Tive — Transmisión y medición](https://developers.tive.com/docs/transmission-and-measurement) · [Cliente #5](../tive-api-client/requirements.md)

## Fuera de alcance

- Detección de silencio global/por dispositivo y disparo automático al arrancar tras caída (feature #8 `gap-detection`, que consume `ReconciliationTrigger` de #7).
- Sincronización de cambios de estado humano hacia Tive (`PUT .../status`, feature #10 `alert-status-sync`).
- Captura de payloads reales en vivo para confirmar la equivalencia `Alert.AlertId` ↔ `alertId` REST (feature #4 `webhook-live-test`; #7 depende de #4 para validar el cruce real).
- Coordinación multi-réplica del límite de 100 req/min de Tive (una sola instancia de proceso, según #5 decisión 6).

## Decisiones tomadas (2026-12-07)

> Decisiones vinculantes del humano (2026-12-07), incorporadas sin reabrirse:

1. **Acceso público vs sesión**: sin sesión solo se lee el tablero (datos del webhook); la conciliación usa la API de Tive y exige sesión de `admin` (`tive:sync:run`, #9) para dispararla y consultar su estado operativo (R7, R8).
2. **Roles (`monitorista` y `admin`)**: `monitorista` = cambiar estado de incidencias o alertas, escribir observaciones, consultar Tive en vivo y exportar a Excel; `admin` = lo mismo + conciliación manual + usuarios + catálogo de severidad.
3. **Auditoría**: toda ejecución manual de conciliación («Conciliar ahora») queda persistida en `audit_log` (#9, R7).
4. **Cierre del sensor vs resolución**: el cierre del sensor (`closed_at`) no resuelve la incidencia (`incidents.status` queda intacto en #6/#7; la resuelve una persona en #10).
5. **Zona horaria**: las fechas visibles de la última ronda en la UI se muestran en hora de México (`America/Mexico_City`).
6. **Reutilización de #5, #6 y puerto con #8**: usa la instancia única de `TiveApiClient` (#5) y los puertos `ReadingStore`, `AlertStore` e `IncidentLifecycle` (#6) con `source = 'api'` en lecturas y alertas sin duplicar datos ya ingeridos por webhook (#2/#6); #7 expone `ReconciliationTrigger` para que #8 dispare la ronda al arrancar tras una caída o por silencio sin duplicar rondas.

## Respuestas del humano (2026-12-07)

> El humano aprobó la spec y aceptó todas las recomendaciones. Estas respuestas son vinculantes y prevalecen sobre cualquier redacción anterior de esta spec.

1. Avance por envío (`reconciliation:shipment:<shipmentId>`), con tope de 5 fallos seguidos antes de apartar el envío y aviso visible.
2. Resumen de la última ronda en `sync_checkpoints` (`key = 'reconciliation:last_run'`), sin tabla nueva.
3. Identificador: `shipmentId ?? publicShipmentId`, en un solo mapper que se ajusta cuando #4 lo confirme.
4. **Puerta `ReconciliationTrigger` (acordada con #8).** Devuelve uno de tres resultados: `accepted` en cuanto toma el candado, `busy` si ya hay una ronda en curso, y `unavailable` si la conciliación está desactivada o faltan las credenciales de Tive.
5. **Envíos apartados.** Se reintentan solos cada `RECONCILIATION_PARKED_RETRY_MINUTES` (por defecto 60). «Conciliar ahora» los incluye siempre. Si #8 pide justo un envío apartado, se acepta y se intenta una vez. Cualquier éxito pone el contador de fallos en cero y lo saca de apartados. Esta variable se registra igual que las de R6.
6. **Origen.** Las lecturas y alertas que recupera se guardan con `source = 'api'` (R4); #13 lo usa para no anunciarlas por voz.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-07)
