# review: prototype-extras (#19, TIV-19)
Fecha: 2026-12-08
Rama: `TIV-19-prototype-extras` (HEAD revisado `3ef0828`)
Veredicto: **APROBADO**

## R1–R2 (revisión parcial sobre commit `2adafa0`)
Fecha: 2026-12-08
Estado: **PARCIAL OK**

- **R1 (`GET /api/analytics`)**:
  - `apps/api/src/analytics/domain/analytics-types.ts` y `apps/api/src/analytics/infrastructure/drizzle-analytics-repository.ts` añaden `monitoredDeviceCount`, `devicesWithIncidentsCount` y `devicesWithoutIncidentsCount`.
  - La CTE `"monitored"` une `SELECT "deviceId" FROM "b"` (ya filtrando simulaciones con `simulationSqlPredicate` en `[from, to)`) y `SELECT "device_id" FROM "readings"` en `[from, to)`, calculando `devicesWithIncidentsCount` con `COUNT(DISTINCT "b"."deviceId")` y `devicesWithoutIncidentsCount = monitoredDeviceCount - devicesWithIncidentsCount`, devolviendo ceros en periodo vacío y conservando el acceso público.
  - Verificado con `apps/api/src/analytics/**/!(*.integration).test.ts` (`10/10 pass`, `4 suites`) y `apps/api/src/analytics/**/*.integration.test.ts` (`9/9 pass`, `7 suites`, incluyendo el caso `R1: cuenta dispositivos únicos de lecturas e incidencias en el mismo periodo público`).
- **R2 (`apps/web/src/pages/Analytics.svelte`)**:
  - Muestra «Dispositivos monitoreados», «Con incidencias» y «Sin incidencias» dentro de `.an-kpis` con las tarjetas `.panel.an-kpi` (`.an-kpi-top` + `.mono.an-kpi-valor`), coherentes con `docs/design/maqueta/Analitica.dc.html` y visibles incluso cuando `totalIncidents === 0` (conservando ceros y dispositivos con solo lecturas), sin scroll horizontal a `360 px`.
  - Verificado con `vite build` y `pnpm --filter @tive/web exec playwright test tests/analytics.spec.ts` (`4 passed (15.8s)`).

---

## R3–R9 (revisión final sobre commit `3ef0828`)

### Puntos verificados (a–e)
- **(a) R4–R5 sin robo de foco ni cambios en diálogo/edición/login/otras vistas**: `apps/web/src/lib/arrival-select.ts` (`decideVisualSelect`) ignora simulaciones, duplicados y selecciones manuales posteriores; ante `editing`, `dialogOpen` (incluyendo `session.loginOpen`) o `!hasSelection` solo resalta en cola o muestra la píldora «Nueva incidencia» sin robar foco ni añadir historial (`replaceState`). Desde otras vistas no se navega a Monitoreo. Verificado en `arrival-select.test.ts` y `prototype-extras-console.spec.ts`.
- **(b) R8–R9 sonidos locales por Web Audio**: `apps/web/src/lib/sound-patterns.ts` define patrones locales por familia normalizada (`light`, `temperature`, `shock`, `humidity`, `shipment-stopped`, `shipment-arrive-depart`, `battery` y `default`, sin clasificar por texto traducido ni cargar archivos). `audio-board.svelte.ts` y `audio-engine.ts` respetan silencio, severidad, simulación, conciliación y reconexión; `voice-preview.ts` gestiona «Probar voz» sin bitácora ni cambio de modo.
- **(c) Integridad de `apps/web/tests/audible-alerts.spec.ts`**: `git diff main..HEAD -- apps/web/tests/audible-alerts.spec.ts` únicamente añade `await expect.poll(() => spokenOf(page)..., { timeout: 8000 })` antes de las mismas aserciones `expect(spoken).toHaveLength(1)` / `assertSpoken(...)` y `expect(before).toBeGreaterThan(0)` para esperar la duración de los patrones Web Audio sin relajar ninguna aserción.
- **(d) Higiene de código**: `rg -n "console\.log" apps/web/src apps/api/src` devolvió `0` ocurrencias.
- **(e) Capturas contra `docs/design/maqueta/Main.dc.html`**: `main-franja-oscuro.png`, `main-oscuro.png` y `main-claro.png` muestran la franja `• CRÍTICA dev-a Temperatura alta` limpia sobre la tarjeta de detalle en ambos temas, manteniendo intacta la composición de `Main.dc.html`.

### Observaciones menores
- En `specs/prototype-extras/traceability.md`, la columna de tests está completa para `R1`–`R9` y la columna de commit indica «Sin commit por instrucción del leader» para que el leader registre los hashes (`2adafa0`, `3ef0828`) al cerrar `#19`.

---

## Verificación ejecutada
- `./init.sh`: la comprobación del harness pasó (`✅ Feature 'prototype-extras' supera los gates para in_progress`); `docker compose up` se detuvo porque el puerto `5432` ya está ocupado por `gestor-de-incidencias--tive-postgres-1` (sin ejecutar `docker compose down`).
- Contra el Postgres activo:
  - `apps/web` unitarias: `86/86 pass` (`20 suites`, `0 fail`)
  - Playwright E2E: `120` pasaron en la pasada general (`catalog-severity.spec.ts` dio `EADDRINUSE` en `57218` por ejecución paralela) + `3/3 passed (7.0s)` al reintentar `catalog-severity.spec.ts` (`123/123` E2E en verde)
  - Raíz unitarias: `24/24 pass` (`6 suites`, `0 fail`)
  - `pnpm -r test:integration`: `apps/api` `174/174 pass` (`78 suites`, `0 fail`)
  - `pnpm typecheck` + `pnpm exec tsc --noEmit -p .`: exit `0` (`svelte-check found 0 errors and 0 warnings`)
