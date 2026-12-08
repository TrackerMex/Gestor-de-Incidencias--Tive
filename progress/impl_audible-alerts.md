# impl: audible-alerts
Fecha: 2026-12-08

## Archivos creados
- apps/api/src/simulation/domain/simulation.ts — **regla única de simulación** (dueño #13, la reutilizan #8/#14/#15): `classifySimulation` (simulation/real/undetermined), `isSimulatedRaw` (puerta: solo `IsSimulation === true`), `simulationSqlPredicate` (SQL equivalente sobre jsonb)
- apps/api/src/simulation/domain/simulation.test.ts — matriz de la regla (R13)
- apps/api/src/simulation/simulation-sql.integration.test.ts — equivalencia dominio↔SQL en Postgres (R13)
- apps/api/src/dashboard/infrastructure/incident-arrivals-register.integration.test.ts — registro de altas: rollback, updates sin alta, concurrencia con orden de commit, ráfaga (R2)
- apps/api/src/dashboard/infrastructure/incident-arrivals.integration.test.ts — contrato `GET /api/dashboard/incident-arrivals` + severidad ajena + paginación (R2,R4)
- apps/api/src/dashboard/application/list-incident-arrivals.use-case.ts — validación del cursor opaco (R2)
- apps/api/src/dashboard/domain/dashboard-arrivals.ts — `INCIDENT_ARRIVAL_PAGE_LIMIT = 100` (R2)
- apps/web/src/lib/arrivals-consumer.ts + .test — línea base, páginas, dedupe UUID, pendiente, cursor ante fallo, hueco de reconexión (R3)
- apps/web/src/lib/announcement.ts + .test — texto «Nueva incidencia …» desde el resolvedor (R4)
- apps/web/src/lib/audio-modes.ts + .test — 4 modos, defecto «Todas», storage con fallback (R5)
- apps/web/src/lib/audio-engine.ts + .test — cola FIFO, gesto, watchdog 20 s, voces, silencio (R6–R9)
- apps/web/src/lib/voice-select.ts + .test — preferencia es-MX/es (R9)
- apps/web/src/lib/audio-policy.ts + .test — drop simuladas, info recuperadas/huecos, retry sin severidad (R13,R14)
- apps/web/src/lib/audio-log.ts + .test — bitácora sessionStorage tope 100, hora UTC, memoria ante fallo (R11)
- apps/web/src/lib/web-beep.ts — pitido WebAudio con unlock en gesto (R7,R8)
- apps/web/src/lib/web-speech.ts — Web Speech API con es-MX/es y aviso (R4,R9)
- apps/web/src/lib/audio-board.svelte.ts — cableado reactivo del tablero (R1,R3–R11,R13,R14)
- apps/web/src/components/AudioNotice.svelte — aviso visual con enlace (R10)
- apps/web/src/components/AudioLogView.svelte — bitácora con hora de México (R10,R11)
- apps/web/tests/audible-alerts.spec.ts — 8 tests Playwright con fakes (R1,R10–R12 + R13/R14/R3/R6/R7/R9)

## Archivos modificados
- apps/api/src/db/schema.ts — `incident_audio_arrivals` (seq bigint, incident FK única) + `incident_audio_arrival_counter` (R2)
- apps/api/drizzle/0011_audio-arrivals.sql + meta — migración con trigger `record_incident_audio_arrival` (contador bloqueado hasta commit) y seed del contador (R2)
- apps/api/src/dashboard/domain/dashboard-types.ts — `simulation: boolean` en summary/detail + `IncidentArrival` (con `seq`) + `ArrivalPage` + `ArrivalOrigin` (R2,R4,R13,R14)
- apps/api/src/dashboard/domain/dashboard-ports.ts — `DashboardReader.listArrivals` (R2)
- apps/api/src/dashboard/infrastructure/drizzle-dashboard-repository.ts — `listArrivals` + `simulation` en lista/detalle (R2,R4)
- apps/api/src/dashboard/infrastructure/dashboard.routes.ts — `GET /api/dashboard/incident-arrivals` (R2)
- apps/api/src/alert-catalog/domain/alert-catalog-types.ts + application/resolve-alert-catalog.use-case.ts — `label` en `ResolvedAlertCatalog` (R4)
- apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts — clave `simulation` (R4)
- apps/api/src/incidents/application/resolve-protocol.use-case.test.ts + auth-routes.test.ts — fakes con `label`/`listArrivals` (R4)
- apps/api/src/alert-catalog/application/resolve-alert-catalog.use-case.test.ts — expectativas con etiqueta (R4)
- apps/web/src/lib/api.ts — `getIncidentArrivals` + `ArrivalPage` (R2)
- apps/web/src/lib/types.ts — `simulation` + `IncidentArrival`/`ArrivalPage`/`ArrivalOrigin` (R2,R13)
- apps/web/src/lib/sse.ts — señal `reconnect` en el segundo `ready` (R3)
- apps/web/src/App.svelte — `initAudioBoard()` + reenvío de señales al controlador (R1,R3)
- apps/web/src/pages/List.svelte — sección «Avisos audibles» pública (R1,R5,R7,R10,R11)

## Requisitos cubiertos
- R1: test `apps/web/tests/audible-alerts.spec.ts::R1/R12`, commit `e571fb2`
- R2: test register + endpoint `::R2`, commits `9e085fb` (+`seq` en C3 `ebc12b2`)
- R3: test `apps/web/src/lib/arrivals-consumer.test.ts::R3` + e2e hueco, commits `ebc12b2` + `e571fb2`
- R4: test endpoint `::R4` + `announcement.test.ts::R4`, commits `9e085fb` + `ebc12b2`
- R5: test `audio-modes.test.ts::R5`, commit `ebc12b2`
- R6: test `audio-engine.test.ts::R6` + e2e, commits `ca01fb2` + `e571fb2`
- R7: test `audio-engine.test.ts::R7` + e2e, commits `ca01fb2` + `e571fb2`
- R8: test `audio-engine.test.ts::R8`, commit `ca01fb2`
- R9: tests `voice-select.test.ts` + `audio-engine.test.ts::R9` + e2e, commits `ca01fb2` + `e571fb2`
- R10: componentes + e2e `::R10/R11`, commits `34e3a66` + `e571fb2`
- R11: test `audio-log.test.ts::R11` + e2e `::R10/R11`, commits `34e3a66` + `e571fb2`
- R12: suite `apps/web/tests/audible-alerts.spec.ts` (8 tests), commit `e571fb2`
- R13: tests sim dominio+SQL + policy + e2e, commits `fea4aa0` + `34e3a66` + `e571fb2` + fix `960bb4c`
- R14: tests policy + e2e `::R14/R13` y `::R3`, commits `34e3a66` + `e571fb2`

## Decisiones de diseño
- **Ubicación de la regla única**: `apps/api/src/simulation/` (módulo propio, solo dominio + tests). Expresión SQL con `COALESCE(..., 'false')` porque `->` da NULL con clave ausente. La reutilizan #14/#15 tal cual hasta que #4 confirme el campo.
- **Contador en vez de secuencia** para `seq`: la fila se bloquea hasta el commit y no hay huecos visibles; probado con trans Lü concurrentes (una espera a la otra).
- **Mapper del resolvedor en `domain/`**: `application` no puede importar de `infrastructure`; la desviación respecto al design (mapper en infrastructure) se documenta aquí.
- **Etiqueta en `ResolvedAlertCatalog`** (aditivo): R4 la exige del contrato público del resolvedor; #12 sigue verde con expectativas actualizadas.
- **`seq` en los items**: necesario para el corte de intervalo en reconexión; el diseño no lo listaba pero su política de hueco lo requiere.
- **Hueco de intervalo**: entradas informativas «Alta durante desconexión · sin audio» (decisión propia: la R11 solo fija el texto de R14; los huecos usan clase informativa análoga y no cuentan como emitidos).
- **`ready` vs `reconnect`**: el segundo `ready` del SSE delimita el hueco; sin esto la política de intervalo era muerta (detectado al cablear e2e).
- **Sin severidad**: un reintento de lectura y luego informativa «Sin severidad confirmada · sin audio» (los incidentes sin alerta no pueden anunciarse sin inventar valor).
- **Aserción anti-flake**: la ausencia de la simulada se verifica en `sessionStorage` + conteo de entradas, no por texto (un `getByText` dio un falso positivo intermitente ~1/10 sin mutación del DOM; app y política verificadas correctas por decisiones instrumentadas).

## Verificación de la entrega
```
./init.sh → ✅ Tests pasados (142 s) + ✅ Typecheck sin errores (tsc + svelte-check 0/0)
Playwright incluido: audible-alerts.spec.ts 7/7 en la última pasada (flakyLocator corregido con aserción determinista).
```

## Notas para el reviewer
- Verificar `drizzle-dashboard-repository.listArrivals` (origen por primer opened/closed, raw de fase abierta) y el trigger `record_incident_audio_arrival` (variable `assigned_seq` por ambigüedad PL/pgSQL).
- La política prioriza simulación > reintento > modo > api > hueco > anuncio; `gap` nunca trae audio.
- `sessionStorage` borra la bitácora al cerrar la pestaña (requisito); recargar no repite audio (e2e).
- No se tocó `feature_list.json`, `STATUS.md` ni `progress/current.md`; sin push ni merge.
