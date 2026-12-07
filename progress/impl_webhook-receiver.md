# impl: webhook-receiver
Fecha: 2026-12-07 · Rama: `TIV-3-webhook-receiver` (worktree `.worktrees/impl-webhook-receiver/`)
Spec aprobada: `specs/webhook-receiver/requirements.md` (`status: approved`, casilla humana 2026-12-07).

## Archivos creados
- `apps/api/src/ingestion/domain/` — `received-delivery.ts` (entrega + `SaveOutcome`), `receipt-store.ts` (puerto primario + `PrimaryUnavailableError`), `spool-store.ts` (puerto de respaldo + `SpoolUnavailableError`), `ingestion-log.ts` (lista cerrada de categorías + `IngestionLogger`).
- `apps/api/src/ingestion/application/save-reception.use-case.ts` — orquesta primario (plazo único) → respaldo → `BothDestinationsFailedError`; registra `stored`/`spooled`/`both_failed`.
- `apps/api/src/ingestion/application/recover-pending.use-case.ts` — `recoverPendingOnce`: reescribe `receipt_id`/`received_at`, retira solo tras confirmar o duplicado, conserva ilegibles.
- `apps/api/src/ingestion/infrastructure/tive-signature.ts` (+ `.test.ts`, R1) — verifica `t=...,v1=...`, timestamp estricto, Base64 de 32 B, `timingSafeEqual`.
- `apps/api/src/ingestion/infrastructure/request-body.ts` (+ `.test.ts`, R11/R5) — lectura acotada a 1 MiB sin exigir `Content-Length`, UTF-8 fatal, objeto JSON en raíz.
- `apps/api/src/ingestion/infrastructure/ingestion.routes.ts` (+ `.test.ts`, R2/R3/R5/R9/R11) — `POST /` con orden: secreto → límite → firma → JSON → guardar → 200; 503/401/400/413 vacíos, 500 fijo `{"error":"ingestion_failed"}`.
- `apps/api/src/ingestion/infrastructure/drizzle-receipt-store.ts` (+ `.integration.test.ts`, R4) — `INSERT … ON CONFLICT (receipt_id) DO NOTHING` con payload parametrizado `::jsonb` (sin reserializar), `received_at` explícito, `source='webhook'`; `.returning()` distingue `stored`/`duplicate`.
- `apps/api/src/ingestion/infrastructure/file-spool.ts` (+ `.test.ts`, R6) — JSON `{receipt_id, received_at, body_base64}`, tmp + fsync + rename atómico + fsync de directorio; `list` separa válidos de corruptos sin borrar.
- `apps/api/src/ingestion/infrastructure/recovery-loop.ts` (+ `.test.ts`, R7) — intento al arrancar y tras `intervalMs` desde el fin del ciclo anterior; un ciclo que lanza no detiene el bucle.
- `apps/api/src/ingestion/infrastructure/ingestion-logger.ts` — stdout con solo campos cerrados.
- `apps/api/src/ingestion/infrastructure/recover-pending.integration.test.ts` (R7/R8) — spool+store reales: reinyección idéntica, conservación sin Postgres, commit incierto, `receipt_id` distintos para cuerpos idénticos vía ruta real.
- `apps/api/src/ingestion/infrastructure/ingestion-logging.test.ts` (R9/R10) — marcadores en payload/firma/secreto/errores ausentes de respuestas y logs; logger solo escribe campos cerrados; ambos destinos reales caídos → `BothDestinationsFailedError`.
- `apps/api/src/main.boot.test.ts` (R3) — la API arranca sin secreto y `/webhooks/tive` da 503 sin escribir (hijo con `SIGKILL` en `afterEach`; puerto fijo 18081).

## Archivos modificados
- `apps/api/src/config/config.ts` (+ tests en `config.test.ts`, R3) — sección opcional `ingestion` (`TIVE_WEBHOOK_SECRET`, `INGESTION_SPOOL_DIR` con defecto en `tmpdir`, `INGESTION_DB_TIMEOUT_MS=2000`, `INGESTION_RECOVERY_INTERVAL_MS=5000`); `DATABASE_URL` sigue siendo la única obligatoria; `loadConfig` no imprime valores.
- `apps/api/src/app.ts` — monta `/webhooks/tive`; `AppDependencies.ingestion` requerido (los tests viejos de salud pasan un stub deshabilitado).
- `apps/api/src/app.test.ts` — stub de ingesta deshabilitada en `appWith` (sin cambios de comportamiento en `/health`).
- `apps/api/src/main.ts` — pool propio de ingesta (`connectionTimeoutMillis` + `statement_timeout` = `INGESTION_DB_TIMEOUT_MS`), ciclo de recuperación al arrancar con parada interrumpible, cierre ordenado (ciclo activo → pool ingesta → probe → exit).
- `.env.example` y `docs/conventions.md` — las 4 variables documentadas (AGENTS.md §4).
- `specs/webhook-receiver/traceability.md` — 11/11 filas completas, sin "pendiente".

## Requisitos cubiertos
- R1: test `apps/api/src/ingestion/infrastructure/tive-signature.test.ts::R1: la firma es válida si y solo si …`, commit `9dc3346`
- R2: test `…/ingestion.routes.test.ts::R2: firma inválida o ausente … → 401 sin escribir`, commit `13b39a7`
- R3: tests `config.test.ts::R3: sección opcional de ingesta …` + `main.boot.test.ts::R3: la API arranca sin secreto …`, commit `13b39a7`
- R4: tests `save-reception.use-case.test.ts::R4…` + `ingestion.routes.test.ts::R4…` (commit `13b39a7`) + `drizzle-receipt-store.integration.test.ts::R4…` (commit `f43fecf`)
- R5: tests `ingestion.routes.test.ts::R5…` + parseo en `request-body.test.ts`, commit `13b39a7`
- R6: tests `save-reception.use-case.test.ts::R6…` (commit `13b39a7`) + `file-spool.test.ts::R6…` (commit `f2584fe`)
- R7: tests `recover-pending.use-case.test.ts` + `recovery-loop.test.ts` + `recover-pending.integration.test.ts::R7…`, commit `ab70dba`
- R8: test `recover-pending.integration.test.ts::R8…`, commit `ab70dba`
- R9: tests `ingestion.routes.test.ts::R9…` + `save-reception.use-case.test.ts::R9…` (commit `13b39a7`) + `ingestion-logging.test.ts::R9…` (commit `5422445`)
- R10: test `ingestion-logging.test.ts::R10…`, commit `5422445`
- R11: tests `request-body.test.ts::R11…` (commit `e407491`) + `ingestion.routes.test.ts::R11 (ruta)…` (commit `13b39a7`)

## Decisiones de diseño
- Orden del borde: secreto → límite (antes de leer entero) → firma sobre bytes originales → JSON → guardar → 200. La firma nunca ve JSON reserializado.
- `receivedAt` se toma al inicio del handler y viaja hasta el store/spool; el spool lo persiste en ISO y la recuperación lo reutiliza.
- El timeout del primario vive en el caso de uso (`Promise.race` + `clearTimeout`), no solo en el pool: así el mismo plazo cubre espera de conexión y consulta, y es testeable sin red. El pool además lleva `connectionTimeoutMillis` + `statement_timeout` iguales.
- `duplicate` de `ON CONFLICT` cuenta como éxito en ambos recorridos (idempotencia total ante commit incierto).
- La recuperación corre siempre al arrancar, incluso sin secreto (R3 solo cierra la ruta; no hay requisito que prohíba drenar respaldos viejos). Nota para el reviewer si prefiere desactivarla también.
- El log de logger-stdout serializa solo 3 claves; el tipo `IngestionLogEntry` impide añadir payload/firma/secretos en compilación.
- `DrizzleReceiptStore` y `FileSpoolStore` se implementaron en el commit de cableado (C3) porque `main.ts` los importa; sus tests de integración llegaron en C4/C5. Ningún commit dejó tests en rojo; el desfase es de un commit y queda anotado aquí.
- R10: el 500 usa cuerpo fijo JSON; el resto, cuerpo vacío. Los mensajes de error internos nunca salen (ni siquiera al log).
- Tests de spool en `tmpdir` + `mkdtemp`, nunca en el repo (verificado: sin restos `tive_test_*` en Postgres).
- Sin contradicciones en la spec que bloqueen: C8 (árbol `db/` en `architecture.md`) y C5/C7 de archivos ya los hizo el leader.

## Verificación de la entrega
`./init.sh` en el worktree: exit 0 (10 s).
```
✅ Dependencias instaladas
✅ Feature 'webhook-receiver' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
✅ Tests pasados (10 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```
Suites: apps/api unit 72/72, raíz unit 24/24, apps/api integración 52/52, raíz integración 4/4; `fail 0`, `skipped 0` en todas. Typecheck estricto verde (tras corregir tipos solo-DOM en tests: `BodyInit`/`HeadersInit` → tipos explícitos, `duplex` ya tipado, `app.request()` unión `Response|Promise<Response>`).
`graphify update .` ejecutado (sin `graphify-out/graph.json` previo: no hubo consultas previas; el grafo quedó actualizado e ignorado por git).

## Notas para el reviewer
- Revisar especialmente: `request-body.ts` (límite antes de firma), `drizzle-receipt-store.ts` (`sql`…`::jsonb` preserva `9007199254740993`, cubierto por test), `file-spool.ts` (fsync de archivo y directorio), `main.ts` (orden de cierre y parada del ciclo), y que ningún log/respuesta filtre (test R10 con marcadores).
- La prueba R11-límite-exacto usa cuerpos de exactamente 1 048 576/577 bytes (el helper inicial tenía un off-by-two y se corrigió).
- Puertos fijos de test: 18081 solo en `main.boot.test.ts` (hijo con `SIGKILL` garantizado); verificado que no quedan procesos.
