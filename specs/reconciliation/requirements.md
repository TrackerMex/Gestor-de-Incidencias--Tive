---
feature: "reconciliation"
status: draft
tags: [harness, spec]
---

# Requisitos — [[reconciliation]]

> Feature #7 · issue TIV-6 · prioridad P2.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas, [[../../docs/architecture|architecture]]
> para las reglas de arquitectura, [[../../docs/tive/api|Tive REST API]] para el contrato remoto,
> y [[../tive-api-client/requirements|tive-api-client]] (#5) /
> [[../event-worker/requirements|event-worker]] (#6) para cliente y upserts.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Recupera eventos que el webhook no entregó (probado con el receptor apagado) | R2, R3, R4 |
| Métrica de eventos recuperados por ronda | R5, R7, R8 |
| Nunca supera el límite de la API | R2, R6 |
| Confirmado cómo cruzar alertas de la API con las del webhook | R4 |
| (Candado, errores parciales, UI admin, compatibilidad y arquitectura) | R1, R9 |

## Requisitos funcionales

### Exclusión mutua y obtención de datos desde Tive

- **R1**: WHEN se inicia una ronda de conciliación (automática o manual), THE SYSTEM SHALL intentar adquirir un advisory lock exclusivo en Postgres (`pg_try_advisory_lock`) con clave fija de conciliación; IF el candado ya está tomado por otra ronda en curso, THEN THE SYSTEM SHALL abortar el intento sin llamar a Tive ni modificar `sync_checkpoints` (devolviendo `409 Conflict` si fue disparo manual, u omitiendo el ciclo si fue automático), y SHALL liberar el candado en `finally` al finalizar o fallar. Verificable con un test de integración concurrente contra Postgres.
- **R2**: WHEN una ronda adquiere el candado, THE SYSTEM SHALL usar la instancia compartida de `TiveApiClient` (#5, respetando su límite de 100 req/min) para listar envíos activos (`listShipments({ states: ['Active'] })`) y, para cada envío activo, consultar `getShipmentTrackerData` y `getShipmentAlerts` desde `checkpoint - RECONCILIATION_OVERLAP_MINUTES` (por defecto `30` min; si no existe checkpoint previo, desde `now - RECONCILIATION_INITIAL_LOOKBACK_HOURS`, por defecto `24` h). Verificable con tests unitarios usando un transporte falso de #5.
- **R3**: WHEN un envío que tuvo actividad reciente aparece en `Completed` (`listShipments({ states: ['Completed'], start })`) y no registra aún consulta final, THE SYSTEM SHALL ejecutar una última consulta de `getShipmentTrackerData` y `getShipmentAlerts` hasta su fecha de finalización (o `now`), procesar los registros recuperados y marcar ese envío como cerrado en conciliación para no volver a consultarlo en rondas posteriores. Verificable con tests unitarios simulando la transición de envío activo a completado.

### Normalización, dedupe y avance condicional de checkpoint

- **R4**: WHEN la ronda recibe mediciones y alertas REST de Tive, THE SYSTEM SHALL normalizar las fechas con `parseTolerantDate` (#6) a UTC ms, derivar `is_closed` de alertas como `reasons.includes('Closed')` (`docs/tive/api.md` § Consultar alertas, #2 decisión 2), y persistir mediante `ReadingStore`, `AlertStore` e `IncidentLifecycle` (#6) con `source = 'api'` (`INSERT ... ON CONFLICT DO NOTHING`, sin modificar `incidents.status` según H1); los eventos previamente entregados por webhook (#3 + #6) SHALL NO duplicar filas en `readings`, `alerts`, `incidents` ni `incident_events`. Verificable con un test de integración que siembra eventos por webhook y reconcilia los mismos más nuevos vía transporte falso de #5.
- **R5**: WHEN una ronda procesa envíos, THE SYSTEM SHALL contabilizar las filas efectivamente insertadas (`readingsRecovered`, `alertsRecovered`, `incidentsAffected`) y, IF y solo IF la ronda termina sin errores, SHALL avanzar `sync_checkpoints.cursor_at` al instante de inicio de la ronda (`roundStartedAt`) y actualizar `updated_at`; IF algún envío falla durante la ronda (error parcial), THEN THE SYSTEM SHALL registrar el error del envío, continuar procesando el resto de envíos y NO avanzar el checkpoint global para reintentar esa ventana en la ronda siguiente. Verificable con tests unitarios y de integración ante fallo parcial.

### Programación automática, disparo manual y UI de administración

- **R6**: WHEN se carga la configuración mediante `loadReconciliationConfig(env)` en `apps/api/src/config/config.ts` (sin alterar `loadConfig`), THE SYSTEM SHALL leer `RECONCILIATION_ENABLED` (booleano, por defecto `true`), `RECONCILIATION_INTERVAL_MS` (entero positivo, por defecto `900000` = 15 min), `RECONCILIATION_OVERLAP_MINUTES` (entero positivo, por defecto `30`) y `RECONCILIATION_INITIAL_LOOKBACK_HOURS` (entero positivo, por defecto `24`) desde `env`, registrándolas en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`; WHILE `RECONCILIATION_ENABLED=true` y exista configuración válida de Tive, THE SYSTEM SHALL ejecutar rondas periódicas cada `RECONCILIATION_INTERVAL_MS` ms con parada limpia ante `SIGINT`/`SIGTERM`, sin impedir el arranque de `/health` ni del tablero público si faltan credenciales de Tive. Verificable con tests unitarios de config y del bucle con reloj falso.
- **R7**: WHEN un usuario autenticado con rol `admin` (permiso `tive:sync:run` de #9) invoca `POST /api/reconciliation/run`, THE SYSTEM SHALL ejecutar una ronda (o responder `409` si ya hay una en curso), devolver `200` con el resumen (`status`, `startedAt`, `finishedAt`, `shipmentsProcessed`, `readingsRecovered`, `alertsRecovered`, `errors`) y persistir la acción en `audit_log` (#9) con `actorUserId`, `action = 'reconciliation:manual_run'` y `detail` con los conteos; WHEN el `admin` consulta `GET /api/reconciliation/status`, THE SYSTEM SHALL responder `200` con las métricas de la última ronda (o `null` si no ha corrido); IF falta sesión, THEN responder `401`; IF el rol es `monitorista`, THEN responder `403`. Verificable con tests HTTP y de integración.
- **R8**: WHEN un usuario con rol `admin` abre «Administración → Conciliación» en `apps/web/` ([[../../docs/design/maqueta|maqueta]]), THE SYSTEM SHALL mostrar el estado y métricas de la última ronda (fechas en `America/Mexico_City`, «Hora de México», envíos procesados, lecturas y alertas recuperadas, y errores parciales si hubo) y el botón «Conciliar ahora» (`POST /api/reconciliation/run`), deshabilitándolo durante la ejecución y mostrando aviso si ya hay ronda en curso (`409`); WHILE el visitante no tenga sesión o sea `monitorista`, THE SYSTEM SHALL ocultar la vista y bloquear su acceso. Verificable con tests Playwright.

### Compatibilidad, higiene y arquitectura

- **R9**: THE SYSTEM SHALL organizar `apps/api/src/reconciliation/` según [[../../docs/architecture|architecture]]: tipos, errores y puertos (`ReconciliationLock`, `CheckpointStore`, `ReconciliationStatusStore`) en `domain/` sin imports de `hono`, `pg`, `drizzle` ni `infrastructure/`; casos de uso (`RunReconciliationRound`, `GetReconciliationStatus`) en `application/` reutilizando `TiveApiClient` (#5), `ReadingStore`/`AlertStore` (#6), `IncidentLifecycle` (#6) y `AuditLogger` (#9); y adaptadores (`PostgresReconciliationLock`, `DrizzleCheckpointStore`, `reconciliation.routes.ts`, `reconciliation-loop.ts`) en `infrastructure/`, cumpliendo `apps/api/src/architecture.test.ts`, manteniendo en verde #3 y #6, y sin exponer secretos de Tive en respuestas, logs ni `audit_log`.

## Fuera de alcance

- Detección proactiva de huecos por silencio de dispositivo o falta de webhooks al arrancar (feature #8 `gap-detection`).
- Sincronización de cambios de estado humano hacia Tive (`PUT .../status`, feature #10 `alert-status-sync`).
- Captura de payloads reales en vivo para confirmar la equivalencia `Alert.AlertId` ↔ `alertId` REST (feature #4 `webhook-live-test`; si difieren, #7/#4 añadirán `api_alert_id` por migración).
- Coordinación multi-réplica del límite de 100 req/min de Tive (una sola instancia de proceso, según #5 decisión 6).

## Decisiones tomadas (2026-12-07)

> Decisiones vinculantes del humano (2026-12-07), incorporadas sin reabrirse:

1. **Acceso público vs sesión**: sin sesión solo se lee el tablero (datos del webhook); la conciliación usa la API de Tive y exige sesión de `admin` (`tive:sync:run`, #9) para dispararla y consultar su estado operativo (R7, R8).
2. **Roles (`monitorista` y `admin`)**: `monitorista` = cambiar estado de incidencias o alertas, escribir observaciones, consultar Tive en vivo y exportar a Excel; `admin` = lo mismo + conciliación manual + usuarios + catálogo de severidad.
3. **Auditoría**: toda ejecución manual de conciliación («Conciliar ahora») queda persistida en `audit_log` (#9, R7).
4. **Cierre del sensor vs resolución**: el cierre del sensor (`closed_at`) no resuelve la incidencia (`incidents.status` queda intacto en #6/#7; la resuelve una persona en #10).
5. **Zona horaria**: las fechas visibles de la última ronda en la UI se muestran en hora de México (`America/Mexico_City`).
6. **Reutilización de #5 y #6**: usa la instancia única de `TiveApiClient` (#5) y los puertos `ReadingStore`, `AlertStore` e `IncidentLifecycle` (#6) con `source = 'api'` sin duplicar datos ya ingeridos por webhook (#2/#6).

## Preguntas para el humano

1. **Granularidad de `sync_checkpoints` (checkpoint global vs por envío)**:
   - **Recomendación**: Usar un checkpoint global (`key = 'reconciliation:global'`) para envíos activos más una clave por envío completado (`key = 'reconciliation:completed:<shipmentId>'`) para recordar que ya ejecutó su consulta final (R3) sin repetirla en rondas futuras.
2. **Persistencia del estado de la última ronda (`GET /api/reconciliation/status`)**:
   - **Recomendación**: Persistir el JSON resumen de la última ronda en `sync_checkpoints` (`key = 'reconciliation:last_run'`, columna `note`) para que sobreviva reinicios sin añadir una tabla nueva en Postgres.
3. **Identificador de envío usado en `trackerData` y `alerts` (`shipmentId` vs `publicShipmentId`)**:
   - `docs/tive/api.md` (§ Dudas a confirmar) deja abierta la equivalencia entre ambos IDs hasta #4.
   - **Recomendación**: Usar `shipment.shipmentId ?? shipment.publicShipmentId` detrás del mapper REST en `reconciliation/infrastructure/`, de modo que si #4 confirma lo contrario baste cambiar una línea en el adaptador.

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__)
