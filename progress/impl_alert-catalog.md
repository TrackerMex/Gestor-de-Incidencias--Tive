# impl: alert-catalog
Fecha: 2026-12-07 · Rama: `TIV-12-alert-catalog` (worktree `.worktrees/impl-alert-catalog/`)
Spec aprobada: `specs/alert-catalog/requirements.md` (`status: approved`, casilla humana 2026-12-07).

## Archivos creados
- `apps/api/src/alert-catalog/domain/` — `alert-catalog-types.ts` (`AlertSeverity`, `AlertCatalogEntry`, `ResolvedAlertCatalog`, `DEFAULT_CATALOG_ENTRY` Relevante/10 min), `-errors.ts` (`InvalidCatalogEntryError`, `DuplicateCatalogEntryError`), `-ports.ts` (`AlertCatalogRepository` incl. `ensureDefaultPending`, `SeverityOverrideReader`), `alert-catalog-initial.ts` (las 10 entradas de la maqueta: Crítica 5 min temperatura/impacto-shock/luz; Relevante 10 min geocerca/humedad/presión/retraso; Ordinaria 30 min batería/conectividad/parada; `alertTypeId` null por confirmar en #4).
- `apps/api/src/alert-catalog/application/` — `ListAlertCatalog`, `ResolveAlertCatalogEntry` (materializa desconocidos como pendientes; override válido sustituye solo severidad), `UpsertAlertCatalogEntry` (valida, `is_default_pending = false`, audita create/update con resumen anterior/nuevo) + tests unitarios con puertos falsos.
- `apps/api/src/alert-catalog/infrastructure/` — `drizzle-alert-catalog-repository.ts` (UNIQUE→409, resto genérico; `ensureDefaultPending` con `ON CONFLICT DO NOTHING`; lectura con seed perezoso), `raw-custom-field-severity-reader.ts` (`severity`/`customSeverity`, case-insensitive), `seed-catalog.ts` (`seedAlertCatalog`), `alert-catalog.routes.ts` (`GET /api/alert-catalog` público; `POST → 201/CRUD` con pre-chequeo 409; `PUT → 200` upsert; 400/401/403/503; cuerpos `{error}` sin secretos), tests HTTP con fakes + integración (schema, seed idempotente, materialización, auditoría, lectura pública, matriz).
- `apps/api/src/dashboard/infrastructure/dashboard-catalog.integration.test.ts` — R5: conocido/desconocido (pendiente + materializado)/sin alerta, misma proyección anónima.
- `apps/api/drizzle/0007_alert-catalog.sql` (+ snapshot/journal) — tabla con UNIQUE, CHECKs de severidad/meta y FK `updated_by_user_id → users(id) RESTRICT`.
- `apps/web/src/lib/types.ts` — `severity`, `protocolSteps`, `responseTargetMinutes`, `catalogPending` en incidencias; `AlertCatalogEntry`; `SEVERITY_LABELS` + `severityLabel`.
- `apps/web/src/lib/api.ts` — `getCatalog`, `updateCatalogEntry`.
- `apps/web/src/pages/{List,Detail}.svelte` — distintivo `Severidad: X` (+ `· Pendiente de revisión`), protocolo como checklist local sin persistir, meta en minutos.
- `apps/web/src/pages/Admin.svelte` — vista «Administración → Catálogo» solo admin: usuarios, entradas con pendiente destacada, editor (severidad/pasos/meta), confirmación `Catálogo actualizado`, aviso 401/403; anónimo/monitorista ven `Permisos insuficientes`.
- `apps/web/tests/{catalog-severity,admin-catalog}.spec.ts` — Playwright R8/R9 (badges, checklist sin persistencia, edición con persistencia, ocultamiento y bloqueo, 401→login, 403→aviso).

## Archivos modificados
- `apps/api/src/db/schema.ts` — tabla `alertCatalog`.
- `apps/api/src/auth/domain/auth-types.ts` — permiso `'catalog:manage'` solo en `admin` (decisión 10); `permissions.test.ts` y `auth-module.test.ts` actualizados (matriz con el quinto permiso).
- `apps/api/src/dashboard/{domain/dashboard-types.ts,infrastructure/drizzle-dashboard-repository.ts}` — 4 campos resueltos por incidencia vía `ResolveAlertCatalogEntry` (+ `raw` de la fase de apertura); `dashboard-read.integration.test.ts` (claves esperadas ampliadas).
- `apps/api/src/auth/infrastructure/auth-routes.test.ts` — el test R1 de #9 compone un lector dashboard falso (la ruta montada devuelve 404 a lo inexistente; intención intacta).
- `apps/api/src/app.ts` + `main.ts` — montaje de `/api/alert-catalog` con pool propio; el seed es perezoso en el repositorio para no bloquear el arranque sin base (ver `main.boot.test.ts`).
- `apps/web/src/App.svelte` — ruta `/admin`, botón Administración por rol con re-fetch si ya está en `/admin`.
- `specs/alert-catalog/traceability.md` — 10/10 sin pendiente (hashes reales).

## Requisitos cubiertos
- R1: test `alert-catalog-schema.integration.test.ts::R1`, commit `c6c464c`.
- R2: tests `list-alert-catalog.use-case.test.ts::R2` + `seed-catalog.integration.test.ts::R2`, commits `c86d42a` (+ `dcef7d6` resto infra).
- R3: tests `resolve-alert-catalog.use-case.test.ts::R3` + `drizzle-alert-catalog-repository.integration.test.ts::R3`, commits `c86d42a`, `7272c42` + `dcef7d6`.
- R4: test `resolve-alert-catalog.use-case.test.ts::R4`, commit `c86d42a`.
- R5: tests `list-alert-catalog.use-case.test.ts::R5` + `alert-catalog-routes.test.ts::R5` + `dashboard-catalog.integration.test.ts::R5`, commits `c86d42a`, `7272c42` + `dcef7d6`.
- R6: tests `upsert-alert-catalog.use-case.test.ts::R6` + `alert-catalog-routes.test.ts::R6`, commits `c86d42a`, `7272c42` + `dcef7d6`.
- R7: tests `upsert-alert-catalog.use-case.test.ts::R7` + `alert-catalog-audit.integration.test.ts::R7`, commits `c86d42a`, `7272c42` + `dcef7d6`.
- R8: test `catalog-severity.spec.ts::R8`, commit `4a73b00`.
- R9: test `admin-catalog.spec.ts::R9`, commit `4a73b00`.
- R10: test `alert-catalog-module.test.ts::R10` (dominio, matriz, infra, arquitectura, sin `password_hash`), commits `c6c464c`, `7272c42` + `dcef7d6`.

## Decisiones de diseño
- `POST` crea (409 si existe, con pre-chequeo + backstop 23505 ante carrera); `PUT` hace upsert con 200 (edita pendientes creadas al vuelo y admite tipos nuevos).
- El seed es perezoso por instancia de repositorio (`ON CONFLICT DO NOTHING`): el arranque nunca depende de la base y la primera lectura deja el catálogo completo con los valores de la maqueta.
- El tablero resuelve por `alertType` con el `raw` de la fase de apertura (override R4); `alertType` nulo → todo nulo sin materializar; desconocido → pendiente + fila persistida.
- Sin `AUTH_SESSION_SECRET` la lectura del catálogo sigue pública; solo la escritura responde 503.
- PUT inexistente valida UUID/formatos con 400; errores siempre `{error}` sin secretos (patrón de #9).
- Checklist del protocolo local sin persistir (#10 guarda los pasos al resolver); `Meta de atención: N min` y «Hora de México» conservados del detalle.

## Verificación de la entrega
`./init.sh` en el worktree: exit 0.
```
✅ Tests pasados (90 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
✅ Typecheck sin errores (api tsc + web svelte-check 0 + tsc, raíz tsc)
✅ Todo verde. Listo para trabajar. (7/15, siguiente [#4] webhook-live-test)
```
- API unit 261/261; API integración con scratch DBs (catálogo, dashboard, auth, boot) sin fallos; web unit + Playwright (r1, r7, r8, r10, r11, r12, catalog-severity, admin-catalog, auth-session) en Chromium; tooling de raíz en verde.
- TDD con rojos reales: esquema ausente, módulos ausentes, validación, duplicado por carrera, `TG_NARGS`-style no aplicable aquí; dos rojos de integración (seed perezoso vs boot sin base → diseño cambiado a lazy; stub 503 de dashboard vs test R1 de #9 → composición con lector falso).

## Notas para el reviewer
- Revisar especialmente: `resolve` + materialización en lecturas del tablero (un GET puede insertar la fila pendiente), el `PUT` upsert, y que `ensureSeeded` no oculta fallos de base (propaga → 503).
- La matriz de #9 cambió por decisión vinculante 10 (quinto permiso solo admin); sus tests se actualizaron en el mismo cierre.
- No se tocó `feature_list.json`, `STATUS.md` ni `progress/current.md`; sin push ni merge (rama `TIV-12-alert-catalog`).
