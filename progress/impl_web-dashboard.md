# impl: web-dashboard
Fecha: 2026-12-07 · Rama: `TIV-10-web-dashboard` (worktree `.worktrees/impl-web-dashboard/`)
Spec aprobada: `specs/web-dashboard/requirements.md` (`status: approved`, casilla humana 2026-12-07, con sección `Enmienda 2026-12-07`).

## Archivos creados
- `apps/api/src/dashboard/domain/` — `dashboard-types.ts` (Summary/Detail/Telemetry/Location/códigos), `dashboard-ports.ts` (`DashboardReader`, `ChangeFeed`), `dashboard-errors.ts` (errores sin detalles).
- `apps/api/src/dashboard/application/` — `dashboard-cursor.ts` (cursor opaco sobre `(openedAt DESC, id DESC)` con filtro efectivo), `telemetry-window.ts` (ventana por defecto 24 h y validación de rango), `dashboard-labels.ts` («Abierta · condición cerrada»), `list/get-detail/get-telemetry.use-case.ts` (+ tests `dashboard-cursor`, `telemetry-window`, `dashboard-labels`: R3, R5, R7).
- `apps/api/src/dashboard/infrastructure/` — `drizzle-dashboard-repository.ts` (paginación `limit+1`, `alertType` con preferencia de apertura, telemetría con regla de envío y ubicación válida más reciente, `to_char` con microsegundos para el cursor), `dashboard.routes.ts` (lista/detalle/telemetría/SSE, `Cache-Control: no-store`, `{code}` sin detalles), `pg-change-feed.ts` (`PgChangeFeed` con LISTEN + reconexión y `createAlwaysUnavailableFeed`), tests `dashboard-read` (R2–R6), `dashboard-events` (R9), `dashboard-boot` (R1 de #9).
- `apps/api/drizzle/0006_dashboard-notify.sql` (+ snapshot/journal) — migración personalizada con `dashboard_notify()` y 6 triggers `FOR EACH STATEMENT` con tablas de transición (sin filas ⇒ sin señal) sobre `incidents` y `readings` (R9).
- `apps/web/` — paquete Svelte 5 + Vite 6 + TS 5.8 + Tailwind v4 + Leaflet + uPlot: `src/lib/{api,types,format-mx,auth.svelte, sse}.ts`, `src/pages/{List,Detail}.svelte`, `src/App.svelte` (router por URL completa, cabecera con sesión, login modal, sonda admin, aviso 403, pie «Hora de México»), `svelte.config.js` (vitePreprocess + runes), `vite.config.ts` (proxy `/api`), `playwright.config.ts` (+ `.env`), `tests/helpers/{servers,tiles}.ts`, specs `r1-spa`, `r7-list`, `r8-detail`, `r10-live`, `r11-states`, `r12-keyboard`, `auth-session` y unit `format-mx.test.ts`.
- `apps/web/svelte.config.js`, `apps/web/index.html`, `tsconfig.json`, `playwright.config.ts`.

## Archivos modificados
- `apps/api/src/app.ts` — monta `/api/dashboard` (stub 503 `{code: unavailable}` sin lector) junto a health/ingesta/auth.
- `apps/api/src/main.ts` — pool propio del tablero + `PgChangeFeed` en segundo plano + cierre en `shutdown`.
- `apps/api/src/auth/infrastructure/auth-routes.test.ts` — el test R1 de #9 compone un lector dashboard falso (la ruta montada devuelve 404 a lo inexistente; intención intacta: sin puerta global).
- `apps/web/package.json` — scripts `node --test` para unit/integration (puente a Playwright) + `pg`/`@types/pg`/`@types/leaflet` de pruebas; TS 5.8 local y Vite 6 por peers de svelte-check/plugin-svelte.
- `pnpm-lock.yaml`, `init.config.sh` (instala Chromium antes de la suite), `.gitignore` (test-results de Playwright).
- `specs/web-dashboard/traceability.md` — 12/12 sin pendiente. `specs/auth-roles/traceability.md` — R1 (+ boot E2E) y R11 (+ guards Playwright).

## Requisitos cubiertos
- R1: test `apps/web/tests/r1-spa.spec.ts::R1` (carga directa del detalle y regreso), commit `57ff23c`.
- R2: test `dashboard-read.integration.test.ts::R2` (misma proyección sin/con sesión, sin Tive), commit `0b9312e`.
- R3: tests `dashboard-cursor.test.ts::R3` + `dashboard-read::R3` (orden, cursor, páginas, una fila por alerta), commit `0b9312e`.
- R4: test `dashboard-read::R4` (contrato público, fases apertura-antes, condición cerrada en open, sin alerta → []), commit `0b9312e`.
- R5: tests `telemetry-window.test.ts::R5` + `dashboard-read::R5` (cruce de envío, `(from,to]`, defecto 24 h, 1000/truncado, nulos/ceros, precisión y dirección, ubicación fuera de los puntos), commit `0b9312e`.
- R6: test `dashboard-read::R6` (400/404/503 con solo `{code}`, cursor de otro filtro, fallo → 503 sin secretos), commit `0b9312e`.
- R7: tests `format-mx.test.ts::R7/R8` + `r7-list.spec.ts::R7` (condición cerrada en abiertas, URL/historial, respuesta tardía, IDs sin sesión, fecha MX día anterior), commits `48265e9` + `e875633`.
- R8: tests `format-mx.test.ts::R7/R8` + `r8-detail.spec.ts::R8` (OSM offline con atribución y marcador exacto, uPlot con selector/nulos/ceros/tooltip MX, sin ubicación, fallo de teselas, otra zona horaria), commits `48265e9` + `e875633`.
- R9: test `dashboard-events.integration.test.ts::R9` (migración, ready/invalidate `{}`, commit/rollback/lote/DO NOTHING, 503 sin canal, liberación), commit `8566cd0`.
- R10: test `r10-live.spec.ts::R10` (alta y lectura nueva sin navegar, Reconectando + snapshot tras caída), commit `9d4b57c`.
- R11: test `r11-states.spec.ts::R11` (los cinco textos + Reintentar + desactualizado), commit `e875633`.
- R12: test `r12-keyboard.spec.ts::R12` (solo teclado a 360 px sin scroll horizontal, texto alternativo), commit `e875633`.
- Deuda #9 R1: test `dashboard-boot.integration.test.ts::R1 de #9` (las 4 rutas 200 sin/con cookie ausente/inválida/caducada + `no-store` + misma proyección), commit `1acc998`.
- Deuda #9 R11: test `apps/web/tests/auth-session.spec.ts::R11 de #9` (login/indicador/logout, credenciales inválidas, 401→login y 403→aviso), commit `1acc998`.

## Decisiones de diseño
- Cursor con microsegundos de la base (`to_char … US`) para no saltar filas submilisegundo; los DTO siguen en ISO UTC con `Z` y la presentación es MX en el cliente.
- Triggers por sentencia con tablas de transición: `ON CONFLICT DO NOTHING` sin filas no notifica; el rollback no entrega; el payload es siempre `{}` y el tablero relee (sin `Last-Event-ID`).
- SSE con `ReadableStream` manual (hono `writeSSE` no admite comentarios de mantenimiento); el proxy de pruebas cierra el stream si cae el upstream para forzar la reconexión.
- `getMe` tolerante (cualquier no-OK → `null`): sin `AUTH_SESSION_SECRET` el tablero público no abre el login solo.
- Router por URL completa (el query `?status=` también dispara render); `requestId` descarta respuestas tardías.
- svelte-check exige `svelte.config.js` con `vitePreprocess()` + `runes: true`; las variables `$state` no se llaman `state` (capricho de svelte2tsx que el compilador real acepta).
- H5: teselas locales/simuladas en pruebas, sin red externa; H4: misma proyección con/sin sesión; H1: «Abierta · condición cerrada» en abiertas.

## Verificación de la entrega
`./init.sh` en el worktree: exit 0.
```
✅ Tests pasados (83 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
✅ Typecheck sin errores (api tsc + web svelte-check 0 + tsc, raíz tsc)
✅ Todo verde. Listo para trabajar. (6/15, siguiente [#4] webhook-live-test)
```
- API unit 234 ✔ (incl. dashboard + auth adaptado), API integración ✔ (dashboard-read/events/boot + resto), web unit (format-mx) ✔, Playwright 7 specs ✔ en Chromium headless-shell, tooling raíz ✔.
- La suite web corre vía `pnpm -r test` (`pretest` compila `dist`); `init.config.sh` instala Chromium antes.

## Notas para el reviewer
- La enmienda dice quedar «en borrador para nueva aprobación humana» pero su contenido ya está integrado en requirements/decisiones y la cabecera marca `approved 2026-12-07`; implementé el texto fusionado más las decisiones vinculantes del encargo (sin contradicción bloqueante).
- Revisar especialmente: `drizzle-dashboard-repository.ts` (cursor µs, regla de envío, ubicación), `0006_dashboard-notify.sql` (`TG_NARGS`, transición por operación), `dashboard.routes.ts` (SSE manual), `App.svelte` (router por href), el proxy de `tests/helpers/servers.ts` (cierre ante caída) y que `getMe` no abra el login en anónimo.
- No se tocó `feature_list.json`, `STATUS.md` ni `progress/current.md`; sin push ni merge (rama `TIV-10-web-dashboard`).
