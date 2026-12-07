# fix: observaciones del reviewer a webhook-receiver (rechazo 2026-12-07)
Rama: `TIV-3-webhook-receiver` (worktree `.worktrees/impl-webhook-receiver/`).
Los 4 hallazgos se corrigieron con TDD (test rojo primero, luego arreglo).
No se tocaron `feature_list.json`, `STATUS.md` ni `progress/current.md`. Sin push ni merge.

## 1. R6/R7 — Permisos del respaldo (director 0700, archivos 0600, sin depender del umask)
- **Causa.** `FileSpoolStore.save` creaba el directorio con `mkdir` y el temporal con `open` sin modo: el umask del proceso decidía los permisos (0775/0664 con umask 002). Además los tests precreaban el directorio con `mkdtemp`, así que nunca se verificaba lo que crea el propio adaptador.
- **Arreglo.** `mkdir(dir, { recursive: true, mode: 0o700 })` + `chmod(dir, 0o700)` explícito (cubre directorios preexistentes con permisos laxos) y `open(tmp, 'w', 0o600)` + `fchmod(handle, 0o600)`. El modo de creación es solo un respaldo: la privacidad la garantizan `chmod`/`fchmod`, inmunes al umask.
- **Decisión sobre el defecto de `config.ts:56`.** La spec no exige `INGESTION_SPOOL_DIR` obligatorio: la revisión cruzada aprobada dice que `DATABASE_URL` es la única variable obligatoria y la sección de ingesta es opcional. Se mantiene el defecto bajo `tmpdir()`, pero se documenta en `config.ts` que es un valor de desarrollo (no persistente entre reinicios) y que producción debe fijar un volumen persistente (ver `.env.example`). La privacidad del valor por defecto queda garantizada por el 0700 forzado. Opción elegida: la más segura compatible con la spec (privada 0700, sin endurecer el arranque).
- **Tests.** `file-spool.test.ts::R6/R7: el adaptador crea el directorio privado sin depender del umask` (directorio creado por el adaptador con umask 022 → 0700/0600; preexistente en 0755 → 0700; sin temporales publicados). Rojos antes, verdes después.
- **Commits.** `78e5dd1` fix(ingestion): private spool dir and files regardless of umask (R6,R7).

## 2. R1/R2 — Igualdad exacta con el Base64 canónico
- **Causa.** El verificador decodificaba el `v1` y comparaba los 32 bytes con `timingSafeEqual`, aceptando representaciones no canónicas (p. ej. bits de relleno no nulos: `...EVx=` decodifica a los mismos bytes que `...EVw=`). R1 exige igualdad con el resultado de `Base64(HMAC-SHA256(...))`.
- **Arreglo.** Tras validar longitud, se exige `Buffer.from(provided, 'base64').toString('base64') === provided` antes del `timingSafeEqual`.
- **Tests.** `tive-signature.test.ts`: caso no canónico con los mismos 32 bytes → `false`. Rojo antes (devolvía `true`), verde después; el vector canónico y el resto de casos siguen pasando.
- **Commits.** `b984d1f` fix(ingestion): require canonical Base64 in signature check (R1).

## 3. R10 — Clave literal `receipt_id` en logs
- **Causa.** `IngestionLogEntry` definía `receiptId` (camelCase) y el logger lo serializaba tal cual, mientras la lista cerrada de R10 especifica `receipt_id`. El test usaba la misma clave que el código y no lo detectaba.
- **Arreglo.** Campo renombrado a `receipt_id` en el tipo y en todos los emisores (casos de uso, logger); el test ahora comprueba la clave literal en el JSON de stdout (`{"receipt_id":"r-1",...}`).
- **Tests.** `ingestion-logging.test.ts` con `ALLOWED_KEYS = ['receipt_id', ...]` y `deepEqual` del JSON literal. Rojos antes, verdes después. No se tocó `delivery.receiptId` (identidad interna, fuera de la lista cerrada).
- **Commits.** `aca5e74` fix(ingestion): log field named receipt_id per closed list (R10).

## 4. R8 — Dos solicitudes idénticas con la misma firma
- **Causa.** El test titulado «idénticas» enviaba cuerpos distintos (el segundo con `EntryTimeEpoch` añadido y firma recalculada). Cobertura, no comportamiento: la ruta genera `randomUUID()` por solicitud.
- **Arreglo.** El test envía ahora el mismo cuerpo con la misma cabecera dos veces y exige dos filas con `receipt_id` distintos (marcador `identical-probe` para aislarlo de otras filas).
- **Tests.** `recover-pending.integration.test.ts::R8` reescrito. Verde a la primera (el comportamiento ya era correcto); la fase roja no aplica porque el fallo era ausencia de cobertura, no un defecto. Se deja constancia explícita.
- **Commits.** `0353ff3` fix(ingestion): identical requests accepted with distinct receipt_ids (R8).

## Trazabilidad
Actualizada en el mismo cierre: R1, R6, R8 y R10 referencian los tests nuevos y los hashes `78e5dd1`, `b984d1f`, `aca5e74`, `0353ff3`. 11/11 filas completas.

## Verificación
`./init.sh` sin argumentos en el worktree: exit 0 (21 s; `Tests pasados (19 s)`, 211 ✔).
```
✅ Tests pasados (19 s)
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```
Suites en verde con `fail 0` y `skipped 0` (unitarias e integración de `apps/api` y raíz, incluido `GET /health` de #1 y el gate de arquitectura). Sin `tive_test_*` restantes en Postgres.

## Re-revisión: INGESTION_SPOOL_DIR obligatorio con ingesta habilitada (R6)
- **Causa.** La re-revisión (checklist C3 de `review_webhook-receiver-fix.md`) rechaza que `config.ts` usara `tmpdir()/tive-ingestion-spool` por defecto: la decisión 7 de la spec exige un directorio privado en un volumen persistente, y `tmpdir()` no garantiza ni privacidad ni persistencia.
- **Arreglo decidido por el leader.** Si `TIVE_WEBHOOK_SECRET` está configurado (ingesta habilitada) e `INGESTION_SPOOL_DIR` falta o está vacío, `loadConfig` lanza `ConfigError` nombrando `INGESTION_SPOOL_DIR` sin imprimir valores; no hay ningún valor por defecto bajo `tmpdir()`. Sin secreto no se exige y R3 (503) se mantiene. `loadConfig` y `/health` no cambian en lo demás.
- **Implementación.** `spoolDir: string | undefined` en `IngestionConfig`; `main.ts` solo arranca la recuperación con directorio configurado (sin él no hay nada que drenar) y usa un spool que rechaza escrituras (inaccesible con la ruta deshabilitada). `.env.example` y `docs/conventions.md` indican que es obligatoria con ingesta habilitada, en volumen persistente y privado.
- **Tests (rojo primero).** `config.test.ts`: con secreto y sin directorio (ausente/vacío/espacios) → `ConfigError` con el nombre y sin el secreto; sin secreto → `spoolDir undefined`. `main.boot.test.ts`: con secreto y sin directorio la API no arranca (exit ≠ 0, nombra la variable, sin valores). Rojos antes (los deepEqual con defecto tmpdir y el arranque indebido), verdes después.
- **Commits.** `7f210ed` fix(ingestion): require INGESTION_SPOOL_DIR when ingestion is enabled (R6).
- **Trazabilidad.** Fila R6 ampliada con los nuevos tests.
