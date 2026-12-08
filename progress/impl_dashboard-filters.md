# impl: dashboard-filters
Fecha: 2026-12-08
Rama: TIV-14-dashboard-filters (worktree .worktrees/impl-dashboard-filters)

## Archivos creados
- apps/api/src/dashboard/domain/mexico-time.ts + `mexico-time.test.ts` — medianoche e impresión en `America/Mexico_City` (R2, R4)
- apps/api/src/dashboard/application/parse-incident-filters.ts — validación compartida lista/KPIs/export (R1)
- apps/api/src/dashboard/application/get-dashboard-kpis.use-case.ts — `GetDashboardKpis` con turno parametrizable (R2)
- apps/api/src/dashboard/infrastructure/dashboard-kpis.integration.test.ts —conteos, más antigua vs meta y resueltas en turno (R2)
- apps/api/src/config/dashboard-export-config.test.ts — `loadDashboardExportConfig` defecto 5000 (R5)
- apps/api/src/incidents/domain/spreadsheet-cell.ts + `spreadsheet-cell.test.ts` — sanitizador `'` ante prefijos de fórmula incl. espacios (R5)
- apps/api/src/incidents/domain/incident-export.ts + `incident-export.test.ts` — 13 columnas exactas, etiquetas ES, fechas MX, `IncidentExportReader`/`ExportWorkbookWriter` (R4)
- apps/api/src/incidents/application/export-incidents.use-case.ts — orquesta lector + libro + `audit_log` sin secretos (R4, R5, R6)
- apps/api/src/incidents/infrastructure/excel-export-workbook.ts + `excel-export-workbook.test.ts` — escritor `exceljs@4.4.0` exacta + lector de celdas para tests (R4, R5)
- apps/api/src/incidents/infrastructure/incident-export.routes.ts — `GET /api/incidents/export` con `requireAuth` + `requirePermission('incidents:export')` (R4)
- apps/api/src/incidents/infrastructure/incident-export.integration.test.ts — 401/400/200 con 13 columnas y MX, truncado + cabecera, auditoría sin contenido sensible (R4, R6)
- apps/web/tests/dashboard-filters.spec.ts — chips/URL/KPIs (R3)
- apps/web/tests/dashboard-export.spec.ts — botón solo con sesión + descarga 200 + 401 anónimo (R8)
- apps/web/tests/dashboard-a11y.spec.ts — teclado/foco y 360 px sin scroll horizontal (R9)

## Archivos modificados
- apps/api/package.json + pnpm-lock.yaml — `exceljs: 4.4.0` exacta (R4)
- apps/api/src/config/config.ts — `loadDashboardExportConfig` + `EXPORT_MAX_ROWS` en `CONFIG_ENV_VARS` (R5)
- apps/api/src/app.ts — monta `incidentExport` en `/api/incidents` con stub 503 (R4)
- apps/api/src/main.ts — cablea `incidentExport` (reader/dashboardReader, libro, audit, maxRows, sesiones/usuarios) (R4)
- apps/api/src/dashboard/domain/dashboard-types.ts — `DashboardKpis` + `OldestUnattended` (R2)
- apps/api/src/dashboard/domain/dashboard-ports.ts — `getKpis` en `DashboardReader` (R2)
- apps/api/src/dashboard/application/list-incidents.use-case.ts — reutiliza `parseIncidentFilters` (R1)
- apps/api/src/dashboard/infrastructure/dashboard.routes.ts — `GET /kpis` público con mismos filtros (R2)
- apps/api/src/dashboard/infrastructure/drizzle-dashboard-repository.ts — `filterConditions`/`filteredFromWhere` compartidos (lista/KPIs/export), `getKpis` agregado en SQL, `listExportRows` (más recientes + atendida/resolución/observación + emails) (R1, R2, R4, R7)
- apps/api/src/dashboard/infrastructure/dashboard-read.integration.test.ts + auth-routes.test.ts — fakes con `getKpis` (R2)
- apps/web/src/lib/api.ts — `getKpis`, `downloadExport` con guardias 401/403 (R3, R8)
- apps/web/src/lib/format-mx.ts — `mxDayStartUtc`/`mxDayEndUtc` para el rango MX (R1, R3)
- apps/web/src/App.svelte — prop `search` completa al Histórico (R3)
- apps/web/src/pages/List.svelte — sección «Histórico»: estado clásico + vistas guardadas + `details>Filtros avanzados` + KPIs + «Exportar Excel» solo con sesión + aviso de truncado (R3, R8, R9)
- .env.example + docs/conventions.md — `EXPORT_MAX_ROWS` documentada (R5)
- specs/dashboard-filters/traceability.md — filas R1–R10 sin pendientes (C1–C6 + fix)

## Requisitos cubiertos
- R1: `incident-filters.integration.test.ts::R1` + cursor, C3 `20c45cd` (sesión previa; esta sesión refactorizó a `parseIncidentFilters` compartido)
- R2: `dashboard-kpis.integration.test.ts::R2`, C4 `3350db4`
- R3: `dashboard-filters.spec.ts::R3`, C6 `c03b8ff` + fix `7701b04`
- R4: `incident-export.test.ts::R4` + `incident-export.integration.test.ts::R4`, C5 `d6f1d2f`
- R5: `dashboard-export-config.test.ts::R5` + `spreadsheet-cell.test.ts::R5` + `excel-export-workbook.test.ts::R5`, C5 `d6f1d2f`
- R6: `incident-export.integration.test.ts` (fila `audit_log` con filtros/`rowCount`/`truncated`, sin observaciones), C5 `d6f1d2f`
- R7: `dashboard-indexes.integration.test.ts::R7` + paginación estable, C1 (sesión previa)
- R8: `dashboard-export.spec.ts::R8`, C6 `c03b8ff` + fix `7701b04`
- R9: `dashboard-a11y.spec.ts::R9`, C6 `c03b8ff` + fix `7701b04`
- R10: `permissions.test.ts::R10` + `architecture.test.ts`, C1 (sesión previa; verificado sin regresión)

## Decisiones de diseño
- WHERE único compartido (`filterConditions`/`filteredFromWhere`) para lista, KPIs y export: coherencia R1=R2=R4 por construcción.
- Export fuera de `/api/dashboard/*` (`GET /api/incidents/export`) porque todo lo de dashboard es público y el Excel exige sesión (decisión de diseño).
- `listExportRows` devuelve las más recientes (`ORDER BY opened_at DESC, id DESC LIMIT maxRows+1`); `truncated = hasMore` + cabecera `X-Export-Truncated: true` solo cuando trunca.
- Sanitización en dominio (`toExportCells` + `sanitizeSpreadsheetCell` con `trimStart`): cubre `= + - @ tab CR LF` incluso con espacios iniciales.
- Auditoría después del libro y sin contenido sensible: `detail = { filters, rowCount, truncated }` con fechas en ISO.
- 403 de export inalcanzable con la matriz actual (ambos roles tienen el permiso); lo cubre el middleware compartido `requirePermission` ya testeado en auth.
- Web: filtros avanzados en `<details>` colapsado para no alterar el orden de tab de #11/#13 (r12 exige «Abiertas» en ≤10 tabs y el enlace en ≤20); chip «Todas» renombrado a «Historial completo» porque `getByRole(name:'Todas')` de audible-alerts matchea por subcadena.
- Rango MX en web: el `<input type=date>` se convierte a UTC del día civil MX (`mxDayStartUtc`/`mxDayEndUtc`).

## Verificación de la entrega
```
./init.sh → ✅ Todo verde. Listo para trabajar. (typecheck tsc + svelte-check 0/0)
API unitarios: 386 pass / 0 fail
API integración (dashboard + export): 30 pass / 0 fail
Playwright dirigido: 24 pass (audible 7 + r12 2 + r11 5 + r7 4 + dashboard-filters 2 + dashboard-export 2 + dashboard-a11y 2)
```

## Notas para el reviewer
- Revisar `traceability.md`: ninguna fila pendiente (R1–R10 con test y commit).
- El 403 de export no tiene test de integración propio (matriz actual lo hace inalcanzable); la guardia es el middleware compartido.
- No se tocó `feature_list.json`, `STATUS.md` ni `progress/current.md`; sin push/merge; nunca `docker compose down`.
