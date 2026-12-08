# review (parcial backend): audit-and-tive-live (#18, TIV-18)
Fecha: 2026-12-08
Rama: `TIV-18-audit-and-tive-live` (commit revisado `c7e3127`)
Veredicto: APROBADO

> Revisión parcial de backend (`R1`–`R4`, `R6`–`R11`) + utilidades/componentes web autónomos (`audit-and-tive-live.test.ts`). El montaje en pantalla (`R5`, `R12` y `R13` E2E/visual) queda fuera de esta revisión hasta integrar `#16`.

## Checklist de arquitectura y alcance
- [x] `specs/audit-and-tive-live/requirements.md` con `status: approved` y `- [x] Aprobado por humano (fecha: 2026-12-08)`
- [x] `apps/api/src/architecture.test.ts` verde (`domain` y `application` sin imports prohibidos)
- [x] Migración `apps/api/drizzle/0013_audit-read-index.sql` añade únicamente el índice `audit_log_occurred_id_idx` sobre `audit_log (occurred_at, id)`
- [x] `TIVE_LIVE_LOOKUP_TIMEOUT_MS=8000` documentado en `apps/api/src/config/config.ts`, `.env.example` y `docs/conventions.md`

## Tabla R-id → evidencia

| R-id | Evidencia verificada | Estado |
|---|---|---|
| R1 | `apps/api/src/auth/domain/auth-types.ts` (`audit:read` exclusivo en `ROLE_PERMISSIONS.admin`); `apps/api/src/auth/infrastructure/audit-log.routes.ts` (`requireAuth`, `requirePermission('audit:read')`); `audit-and-tive-live.integration.test.ts` | Aprobado |
| R2 | `apps/api/src/auth/infrastructure/drizzle-audit-log-reader.ts` (join con `users` para correo actual del actor, búsqueda literal con `strpos(lower(...), q) > 0` sobre correo, acción/etiqueta e IDs de incidencia, sin buscar en `detail` crudo) | Aprobado |
| R3 | `apps/api/src/auth/application/list-audit-log.use-case.ts` + `drizzle-audit-log-reader.ts` (cursor `base64url` v1 vinculado a `q` con precisión de microsegundos `occurred_at` + `bigint` `id`; orden `occurred_at DESC, id DESC`; `400 invalid_request` / `503 audit_unavailable`) | Aprobado |
| R4 | `list-audit-log.use-case.ts` (`project` con lista blanca por tipo de acción, etiqueta genérica `Acción no reconocida` y `detail: null` para desconocidas, sin JSON crudo ni secretos) | Aprobado |
| R6 | `apps/api/src/incidents/infrastructure/tive-live.routes.ts` (`requireAuth`, `requirePermission('tive:read')`, validación UUID y rechazo de query params con `400 invalid_request`) | Aprobado |
| R7 | `apps/api/src/incidents/application/get-tive-live.use-case.ts` (`409 tive_link_missing` si falta `shipmentId` sin llamar a Tive; resolución de IDs remotos en servidor) | Aprobado |
| R8 | `get-tive-live.use-case.ts` (`getShipmentStatus` + `getShipmentAlerts`, coincidencia exacta de `alertId` y `shipmentId`, `resolutionStatus: null` sin contrato GET verificado) | Aprobado |
| R9 | `audit-log.routes.ts` y `tive-live.routes.ts` establecen `Cache-Control: no-store`; `GetTiveLive` y `ListAuditLog` son de solo lectura sin persistir payloads ni filas | Aprobado |
| R10 | `get-tive-live.use-case.ts` (ventana de `6` consultas/`60_000 ms` por `userId`, `1` simultánea por operador, máximo `4` activas por proceso, `TIVE_LIVE_LOOKUP_TIMEOUT_MS` por defecto `8000` ms, `429 tive_rate_limited` con cabecera `Retry-After`) | Aprobado |
| R11 | `tive-live.routes.ts` y `get-tive-live.use-case.ts` (prioridad de errores `tive_access_unavailable`, `tive_rate_limited`, `tive_timeout`, `tive_unavailable`, resultados parciales en `issues` sin reenviar cuerpos/credenciales remotas) | Aprobado |
| R5, R12, R13 (parcial) | `apps/web/src/lib/audit-and-tive-live.test.ts` (4/4 pass dentro de las 46 unitarias web); montaje en `Admin.svelte`/`Detail.svelte` y E2E Playwright pendientes tras `#16` | Fuera de alcance parcial |

## Verificación ejecutada
- `pnpm --filter api test`: exit `0`, `401/401 pass`, `0 fail`
- `pnpm --filter api test:integration`: exit `0`, `170/170 pass` (`78 suites`, `0 fail`, `0 skipped`)
- `node --test 'apps/web/src/**/*.test.ts'`: exit `0`, `46/46 pass` (`12 suites`, `0 fail`)
- `pnpm typecheck`: exit `0` (sin errores ni warnings)
