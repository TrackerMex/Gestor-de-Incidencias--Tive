# Review: #14 dashboard-filters (TIV-14)

- **Feature**: `#14 dashboard-filters` (`TIV-14`)
- **Rama**: `TIV-14-dashboard-filters` (worktree `.worktrees/impl-dashboard-filters/`)
- **Commits revisados (`main..HEAD`)**: `75dbfc3`, `0867d86`, `20c45cd`, `3350db4`, `d6f1d2f`, `c03b8ff`, `7701b04`, `98d518d`
- **Veredicto**: **APROBADO**

## Verificación independiente

### 1. Spec, diseño y trazabilidad
- `specs/dashboard-filters/requirements.md`: `status: approved`, marcado `[x] Aprobado por humano (fecha: 2026-12-07)`, requisitos `R1`–`R10`, «Decisiones tomadas» y «Respuestas del humano».
- `specs/dashboard-filters/traceability.md`: 10/10 filas completas (`R1`–`R10`), sin filas `pendiente`.

### 2. Seguridad, consultas y dominio
- **Consultas parametrizadas y sin XSS**: `apps/api/src/dashboard/infrastructure/drizzle-dashboard-repository.ts` reutiliza `simulationSqlPredicate` (`apps/api/src/simulation/domain/simulation.ts`) y `severitySqlPredicate` (`apps/api/src/alert-catalog/domain/alert-catalog-severity-sql.ts`); `rg -n "\{@html" apps/web/src` no devolvió ocurrencias (`0` resultados).
- **Índices SQL**: `apps/api/drizzle/0012_dashboard-filters-indexes.sql` define con `CREATE INDEX IF NOT EXISTS` los índices `incidents_opened_at_idx`, `incidents_status_opened_at_idx` e `incidents_device_opened_at_idx`.
- **Hora de México (`America/Mexico_City`)**: `apps/api/src/dashboard/domain/mexico-time.ts` implementa `mexicoMidnightUtc` (`00:00` en `America/Mexico_City` para el inicio del turno) y `formatMxDateTime` en `America/Mexico_City`.
- **Exportación Excel (`/api/incidents/export`)**:
  - `apps/api/package.json` fija `"exceljs": "4.4.0"`.
  - `apps/api/src/incidents/infrastructure/incident-export.routes.ts` monta `/export` fuera de `/api/dashboard/*` (en `/api/incidents`), exige `requireAuth` y `requirePermission('incidents:export')`, establece `X-Export-Truncated: true` cuando hay truncado y contempla códigos `400`/`401`/`503`.
  - `apps/api/src/incidents/domain/spreadsheet-cell.ts` (`sanitizeSpreadsheetCell`) neutraliza fórmulas que comienzan por `=`, `+`, `-`, `@`, `\t`, `\r`, `\n` (incluso tras `trimStart()`).

### 3. Checkpoints (C2–C7)
- **C2 (Spec y trazabilidad)**: Spec aprobada y `traceability.md` completa (`R1`–`R10`).
- **C3 (Arquitectura y convenciones)**: Reutilización de predicados de dominio (`simulationSqlPredicate`, `severitySqlPredicate`), rutas y middleware de auth/permisos consistentes.
- **C4 (Calidad y seguridad)**: Sin `{@html` en `apps/web/src`, sanitización de celdas Excel y dependencia `exceljs` fijada (`4.4.0`).
- **C5 (Tests y typecheck)**: Ejecución completa de `./init.sh` sin argumentos con código de salida `0`.
- **C6 (Integración)**: Pruebas de integración y E2E Playwright verdes en `./init.sh`.
- **C7 (Estado del worktree)**: Worktree limpio previo a escribir este reporte, sin archivos modificados ni commits añadidos durante la revisión.

## Resultado de `./init.sh`
- **Comando**: `./init.sh` (sin argumentos, en `.worktrees/impl-dashboard-filters/`)
- **Código de salida**: `0`
- **Tests**: `✅ Tests pasados (189 s)`
  - `apps/api` integration: `156/156 pass` (`suites 71`, `fail 0`, `skipped 0`)
  - `root` integration: `4/4 pass` (`suites 2`, `fail 0`, `skipped 0`)
  - Playwright E2E: `62 passed (2.4m)`
- **Typecheck**: `✅ Typecheck sin errores` (`tsc --noEmit` + `svelte-check found 0 errors and 0 warnings`)
