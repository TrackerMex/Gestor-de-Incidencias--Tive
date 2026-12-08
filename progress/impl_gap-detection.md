# impl: gap-detection
Fecha: 2026-12-08

## Archivos creados
- apps/api/src/config/gap-config.test.ts — umbrales GAP_* (R1)
- apps/api/src/gap-detection/domain/gap-types.ts — motivos, propuestas, episodios, estado público, reloj (R1–R12)
- apps/api/src/gap-detection/domain/gap-ports.ts — trigger/context de #7, lector de recepción, sonda de lecturas, métricas (R2,R5,R6,R8,R11)
- apps/api/src/gap-detection/domain/public-webhook-status.ts — clasificador online/silent/idle/waiting/unknown (R9)
- apps/api/src/gap-detection/application/gap-detector.ts — detector con episodios y antirrebote (R3–R8)
- apps/api/src/gap-detection/application/gap-detector.test.ts — 25 tests con fakes y reloj inyectado (R3–R8)
- apps/api/src/gap-detection/application/get-webhook-status.use-case.ts + .test.ts — serialización pública (R9)
- apps/api/src/gap-detection/infrastructure/drizzle-webhook-reception-store.ts + integration.test.ts — MAX(received_at) webhook (R2)
- apps/api/src/gap-detection/infrastructure/drizzle-reading-probe.ts + integration.test.ts — última medición por par en (inicio, ahora] (R5)
- apps/api/src/gap-detection/infrastructure/in-memory-gap-metrics.ts + .test.ts — conteos cerrados, gauges y logs sin IDs (R11)
- apps/api/src/gap-detection/infrastructure/webhook-status.routes.ts + .test.ts — GET público 200/503 (R9)
- apps/api/src/gap-detection/infrastructure/gap-detector-loop.ts + .test.ts — evaluación inmediata, ciclos no solapados, parada limpia (R12)
- apps/web/src/lib/webhook-status-view.ts + .test.ts — textos, tono ámbar/rojo y hora de México (R10)
- apps/web/src/lib/webhook-status-board.svelte.ts — estado reactivo + relectura por SSE sin stream nuevo (R10)
- apps/web/src/components/WebhookIndicator.svelte — `role="status"`, segundos en vivo, título MX (R10)
- apps/web/tests/gap-webhook.spec.ts — 7 tests e2e (R10)

## Archivos modificados
- apps/api/src/config/config.ts — `loadGapConfig` + 5 vars en `CONFIG_ENV_VARS` (R1)
- apps/api/src/app.ts — montaje `/api/dashboard/webhook-status` + stub 503 (R9)
- apps/api/src/main.ts — pool, detector, loop, endpoint cableados con parada ordenada (R6–R12)
- apps/api/src/dashboard/domain/dashboard-ports.ts — reexport `ArrivalPage` (usado en tipos de #8)
- apps/web/src/lib/api.ts + types.ts — `getWebhookStatus` + `WebhookStatusView` (R9,R10)
- apps/web/src/App.svelte — indicador en cabecera + relectura por SSE (R10)
- apps/web/src/app.css — clases `.warn`/`.bad` en ambos temas (R10)
- apps/web/tests/reconciliation.spec.ts — re-siembra del resumen tras la ronda temprana de arranque (interacción #7/#8, ver decisiones)
- docs/conventions.md + .env.example — tabla y valores de las 5 `GAP_*` (R1)
- specs/gap-detection/traceability.md — filas R1–R12 sin pendientes

## Requisitos cubiertos
- R1: test `apps/api/src/config/gap-config.test.ts::R1`, commit `feat(gap-detection): umbrales GAP_* configurables (R1)`
- R2: test `.../drizzle-webhook-reception-store.integration.test.ts::R2`, commit `feat(gap-detection): marca de recepción del webhook (R2)`
- R3: test `.../gap-detector.test.ts::R3`, commit `feat(gap-detection): detector con episodios y antirrebote (R3,R4,R5,R6,R7,R8)`
- R4: test `...::R4`, mismo commit C3
- R5: tests `...::R5` + `drizzle-reading-probe.integration.test.ts::R5`, commits C3 + C5
- R6: test `...::R6`, commit C3
- R7: test `...::R7`, commit C3
- R8: test `...::R8`, commit C3
- R9: tests `get-webhook-status.use-case.test.ts::R9` + `webhook-status.routes.test.ts::R9`, commit `feat(gap-detection): estado público y observabilidad (R9,R11)`
- R10: tests `webhook-status-view.test.ts::R10` + `gap-webhook.spec.ts::R10`, commit `feat(web): ciclo, cableado e indicador público (R5,R10,R12)`
- R11: test `in-memory-gap-metrics.test.ts::R11`, commit C4
- R12: test `gap-detector-loop.test.ts::R12`, commit C5

## Decisiones de diseño
- Motivos del puerto: `startup`/`silence`; lo fino (`webhook_silence`/`device_gap`) vive en #8 (selección, métricas, logs). El diseño mencionaba esos nombres para el puerto pero el tipo compartido de #7 (normativo, en main) solo admite el cerrado; R6/R7 no nombran motivos, así que no hay contradicción que bloquee.
- Sin exclusión de simuladas en R2: la respuesta humana ordena contar Run Test como actividad; la regla única de #13 queda referenciada para cuando #4 confirme el campo.
- `missing_context` como resultado registrado (no intento) cuando el contexto falta/caduca/falla con recepción válida; sin evaluación previa o con fallo de recepción el endpoint da 503.
- Sin endpoint de métricas en el proyecto: observabilidad = registro en memoria + logs JSON de campo cerrado; el reviewer decide si exponerla.
- Interacción #7/#8: la ronda temprana de arranque reescribe `last_run`; el spec Playwright de #7 re-siembra su fixture tras asentarse (solo test, sin tocar producción).

## Verificación de la entrega
```
./init.sh → ✅ Tests pasados + ✅ Typecheck sin errores (tsc + svelte-check 0/0)
Playwright: 56/56 en la última pasada completa (incluye gap-webhook.spec.ts 7/7 y reconciliation.spec.ts 4/4).
```

## Notas para el reviewer
- Revisar `consume()` (solo cubre episodios vencidos en el ciclo) y el rearme por `firstSeen`/lectura fresca.
- `peekPublicStatus` exige al menos una evaluación; si no, 503.
- El `InMemoryGapMetrics` es por proceso; con varias réplicas habría que externalizarlo.
- No se tocó `feature_list.json`, `STATUS.md` ni `progress/current.md`; sin push ni merge.
