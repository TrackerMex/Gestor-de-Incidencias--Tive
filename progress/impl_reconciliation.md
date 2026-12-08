# impl: reconciliation
Fecha: 2026-12-08

## Archivos creados
- apps/api/src/reconciliation/domain/reconciliation-types.ts — tipos puros (scope, trigger input/result, summary, lastRun, checkpoint, snapshot R10)
- apps/api/src/reconciliation/domain/reconciliation-ports.ts — puertos (lock, trigger, checkpoints, status, contexto, runner)
- apps/api/src/reconciliation/domain/shipment-checkpoint.ts — transiciones puras éxito/fallo y elegibilidad de apartados
- apps/api/src/reconciliation/domain/reconciliation-rest-mapper.ts — mapper REST→normalizado (`shipmentId ?? publicShipmentId`, `is_closed` desde `reasons`, `source='api'`)
- apps/api/src/reconciliation/application/run-reconciliation-round.use-case.ts — `RunReconciliationRound` (R2,R3,R4,R5,R9,R10)
- apps/api/src/reconciliation/application/get-reconciliation-status.use-case.ts — `GetReconciliationStatus` (R7)
- apps/api/src/reconciliation/application/run-reconciliation-round.test.ts — unitarios R2,R3,R4,R5,R9,R10
- apps/api/src/reconciliation/infrastructure/postgres-reconciliation-lock.ts + integration.test — advisory lock (R1)
- apps/api/src/reconciliation/infrastructure/reconciliation-trigger.ts + .test — puerta accepted/busy/unavailable + isRunning (R1)
- apps/api/src/reconciliation/infrastructure/reconciliation-loop.ts + .test — bucle scheduled sin ráfaga (R6)
- apps/api/src/reconciliation/infrastructure/drizzle-checkpoint-store.ts + integration.test — checkpoints y lastRun en `sync_checkpoints` (R5,R7)
- apps/api/src/reconciliation/infrastructure/drizzle-active-shipment-context-store.ts + integration.test — instantánea por cuenta (R10)
- apps/api/src/reconciliation/infrastructure/run-reconciliation-round.integration.test.ts — cero duplicados webhook/API (R4)
- apps/api/src/reconciliation/infrastructure/reconciliation.routes.ts + .test — POST /run 202/409/503, GET /status (R7)
- apps/api/src/reconciliation/infrastructure/reconciliation-status.integration.test.ts — 202 + auditoría + running con Postgres (R7)
- apps/api/src/config/reconciliation-config.test.ts — `loadReconciliationConfig` (R6)
- apps/api/drizzle/0010_reconciliation-context.sql + meta/0010_snapshot.json + _journal — tabla `reconciliation_active_shipment_context` (R10)
- apps/web/tests/reconciliation.spec.ts — Playwright R8 (oculta sin sesión/monitorista, MX, 202+sondeo, 409)

## Archivos modificados
- apps/api/src/config/config.ts — `loadReconciliationConfig` + 6 vars en `CONFIG_ENV_VARS` (R6)
- apps/api/src/app.ts — montaje `/api/reconciliation` (stub 503 sin auth) (R7)
- apps/api/src/main.ts — instancia única `HttpTiveApiClient` compartida con #10, pool/stores/trigger/loop de #7, parada limpia (R2,R6,R7)
- apps/api/src/tive-api/domain/tive-types.ts + infrastructure/http-tive-api-client.ts + .test — `Device.transmissionIntervalMinutes` (R10)
- apps/web/src/lib/api.ts — `getReconciliationStatus`, `postReconciliationRun` (R8)
- apps/web/src/pages/Admin.svelte — sección «Conciliación» solo admin (R8)
- docs/conventions.md + .env.example — tabla y valores de las 6 `RECONCILIATION_*` (R6)
- specs/reconciliation/traceability.md — filas R1–R10 con test y commit (ninguna pendiente)

## Requisitos cubiertos
- R1: lock `postgres-reconciliation-lock.integration.test.ts`, trigger `reconciliation-trigger.test.ts`, commit `0e96444`
- R2: `run-reconciliation-round.test.ts::R2`, commit `1050d46`
- R3: `run-reconciliation-round.test.ts::R3`, commit `1050d46`
- R4: `run-reconciliation-round.integration.test.ts::R4` + unit `::R4`, commit `54a4eeb`
- R5: unit `::R5` + `drizzle-checkpoint-store.integration.test.ts::R5`, commit `1050d46`
- R6: `reconciliation-config.test.ts::R6` + `reconciliation-loop.test.ts::R6`, commit `e63dc47`
- R7: `reconciliation.routes.test.ts::R7` + `reconciliation-status.integration.test.ts::R7`, commit `da0dbe2`
- R8: `apps/web/tests/reconciliation.spec.ts::R8`, commit `7a3c2a1`
- R9: `architecture.test.ts::R8` + unit `::R9` (códigos, canario), commit `54a4eeb`
- R10: device `::R10` + unit `::R10` + `drizzle-active-shipment-context-store.integration.test.ts::R10`, commit `62fe0ee`

## Decisiones de diseño
- Mapper REST en `domain/` (no en `infrastructure/` como sugería design): `application` no puede importar de `infrastructure` (regla + `architecture.test.ts`).
- Estado operativo en `sync_checkpoints.note` como JSON versionado (fallos, parked, closed, resumen); sin tabla nueva salvo la de R10.
- Errores del resumen solo con códigos estables (`tive_unavailable|tive_rejected|store_failed|unexpected`); nunca mensajes (precedente de #10).
- `GET /status` funciona sin Tive (stub solo sin auth); `POST /run` sin Tive → 503.
- Consulta final de completados con `end: now` (el puerto #5 no expone fecha de finalización); `startedAt` de envíos `null` hasta que #4 confirme campos.
- Puerta con `isRunning()` en el servicio (no en el puerto) para el flag `running` sin acoplar rutas al fondo.

## Verificación de la entrega
```
./init.sh → ✅ Tests pasados (120 s) + ✅ Typecheck sin errores (tsc + svelte-check 0/0)
Playwright incluido (reconciliation.spec.ts 4/4 en el build final).
```

## Notas para el reviewer
- Revisar `run-reconciliation-round.use-case.ts`: orden listado→snapshot→finales→recuperación; `parkedShipments` se relee de stores al final.
- R4 depende de #4 para el cruce real `Alert.AlertId` ↔ `alertId`; las discrepancias quedan en el resumen.
- `ActiveShipmentContextReader` queda expuesto para que #8 lo componga; la escritura es de #7.
- No se tocó `feature_list.json`, `STATUS.md` ni `progress/current.md`; sin push ni merge.
