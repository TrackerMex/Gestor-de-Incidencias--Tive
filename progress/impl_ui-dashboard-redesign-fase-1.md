# impl: ui-dashboard-redesign — fase 1 (tokens y estructura)
Fecha: 2026-12-10

Rama `TIV-25-fase-1`. Alcance: `specs/ui-dashboard-redesign/tasks.md` § «Fase 1 — Tokens y estructura (PR 1)».
Incluye R37 (preparación), R36, R1–R16 y la parte de fase 1 de R32–R37. Las fases 2 (R17–R25) y 3 (R26–R31)
no se tocan salvo lo indicado en «Cambios mínimos fuera de la fase 1».

## Commits

| Hash | Mensaje |
|---|---|
| `0c829a6` | test(ui-dashboard-redesign): versioned part B generator and #20 baseline (R37) |
| `601bdd8` | test(ui-dashboard-redesign): ui-theme token test without CSSOM (R36) |
| `9a62ac1` | feat(ui-dashboard-redesign): graphite dark and light tokens with measured contrast (R1,R2,R3) |
| `2d5bdad` | feat(ui-dashboard-redesign): one severity label and attention pills with icons (R4) |
| `62bb556` | build(ui-dashboard-redesign): add @fontsource/inter 5.3.1 to the web app (R5) |
| `1f2231c` | feat(ui-dashboard-redesign): Inter and Plex Mono with a rem type scale (R5) |
| `aa07526` | feat(ui-dashboard-redesign): radius, spacing and motion tokens without geometry animation (R6) |
| `276a7a8` | feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7–R15) |
| `49c1667` | feat(ui-dashboard-redesign): shared control catalog with one selected state (R16) |
| `694ef43` | feat(ui-dashboard-redesign): landmarks, 320 px reflow, load stability and API guard (R32,R33,R34,R35) |
| `0067b4d` | test(web): capturas de la fase 1 (#25, TIV-25) |

Cada test de R1–R16 y R32/R34 se escribió antes que el código y se vio en rojo. R33 y R35 son guardas de no regresión:
R35 compara con las rutas medidas en #20, que son idénticas, y R33 con la ausencia de desbordes a 320 px.

## Archivos creados
- `apps/web/tests/helpers/visual/fixture.ts` — fixture común de capturas: reloj fijo, datos anonimizados, SSE simulado, teselas locales, `GET /api/analytics` simulado y `verify()` (desbordes, axe y captura de página completa).
- `apps/web/tests/ui-redesign-b.spec.ts` — generador versionado de los 50 estados de la parte B y test R37 de la carpeta (152 entradas; 16 pendientes hasta la fase 2).
- `apps/web/tests/ui-dashboard-redesign.spec.ts` — tests R1–R16, R32–R36 de #25.
- `apps/web/tests/helpers/contrast.ts` — razón de contraste WCAG (R3; la reutilizará R29).
- `apps/web/src/lib/theme-colors.ts` — `themeColor()` y `onThemeChange()`: lectura de tokens para gráfica y pines (módulo nuevo de presentación, permitido por R35).

## Archivos modificados
- `apps/web/src/app.css` — tokens oscuro/claro y nuevos (`--content`, `--outline`, `--subtle`, `--count-bg`, `--chart-*`, `--pin-halo`, `--backdrop`, `--focus`); escala tipográfica en `rem`; tokens de radio, espacio y movimiento; `.sev`, `.tag`, `.tag-status`, `.count`; catálogo `.btn`, `.btn-primary`, `.btn-icon`, `.field`, `.segmented`, `.nav-item`, `.card`; shell nuevo (`.app`, `.app-sidebar`, `.vistas-*`, `.session-block`, `.app-panel`, `.section-header`, `.page`, `.app-footer`); se retiran `.app-header`, `.shell-bar`, `#site-menu`, la barra inferior, `.chip` y `.ghost`.
- `apps/web/src/App.svelte` — shell nuevo (barra lateral ≥ 1280 px, barra superior con botón «Vistas» y panel por debajo), una sola navegación con iconos, bloque de sesión, cabecera de sección con el único `h1`, aviso «Permisos insuficientes» al principio de `main`, pie de una línea sin enlaces; Login y Muro sin shell.
- `apps/web/src/main.ts` — Inter 400/500/600 y Plex Mono 400/600; fuera Plex Sans y Plex Mono 500. Tras la revisión, monta la app cuando esas fuentes están listas, 1 s como mucho (R34, H4).
- `apps/web/src/pages/Login.svelte` — `main` propio, marca con «Vista pública · solo lectura», selector de tema, tarjeta centrada; envío con `.btn-primary`.
- `apps/web/src/pages/Console.svelte` — severidad `.sev`, píldoras `.tag-status`, contadores `.count`; «Filtrar por estado» y «Vistas guardadas» como `.segmented`; sin márgenes ni ancho propios; `.field` local → `.meta-field` (choque con el `.field` global).
- `apps/web/src/pages/Detail.svelte` — colores por `themeColor`; `.sev`; título del evento `h1` → `h2`; sensor `.segmented`; tarjetas `.card`; tamaños en `rem`.
- `apps/web/src/pages/Analytics.svelte` — `themeColor`/`onThemeChange`; «Periodo» `.segmented`; sin `h1` propio ni ancho propio; línea del rango reservada (R34).
- `apps/web/src/pages/Admin.svelte` — `.sev` en el catálogo; sin `h1` propio ni ancho propio; `.ghost` → `.btn`.
- `apps/web/src/pages/GuardMobile.svelte` — `.sev`/`.tag-status`; sin cabecera ni `h1` (el título va a la cabecera de sección); pestaña activa en `--selected`; `.meta-field`.
- `apps/web/src/pages/Wall.svelte`, `components/OpenAlertsMap.svelte`, `components/ContextPanel.svelte`, `components/GuidedCloseDialog.svelte`, `components/KpiStrip.svelte`, `components/AudioNotice.svelte`, `components/AudioLogView.svelte`, `components/AuditLogView.svelte`, `components/TiveLivePanel.svelte`, `components/WebhookIndicator.svelte` — tokens, `rem`, radios y movimiento; webhook sin caja; leyenda del mapa con `.sev`; latido del pin solo de opacidad.
- `apps/web/package.json`, `pnpm-lock.yaml` — `@fontsource/inter` 5.3.1 (OFL-1.1), versión exacta.
- Tests existentes: ver «Tests que cambiaron».
- `specs/ui-dashboard-redesign/traceability.md` — filas de la fase 1; el resto «pendiente (fase 2/3)».

## Requisitos cubiertos
Archivo de tests: `apps/web/tests/ui-dashboard-redesign.spec.ts` salvo indicación.
- R1: `R1 (#25): tokens del tema oscuro y sin colores literales`, commit `9a62ac1`
- R2: `R2 (#25): tokens del tema claro y respuesta al puntero`, commit `9a62ac1`
- R3: `R3 (#25): contraste de los pares de token en ambos temas`, commit `9a62ac1`
- R4: `R4 (#25): severidad y atención con nombre visible y aspecto único`, commit `2d5bdad`
- R5: `R5 (#25): familias locales, escala tipográfica y tamaño de letra del usuario`, commits `62bb556`, `1f2231c`
- R6: `R6 (#25): radios por tipo, radios admitidos, movimiento reducido y objetivos de 44 px`, commit `aa07526`
- R7–R15: `R7 (#25)` … `R15 (#25)`, commit `276a7a8`
- R16: `R16 (#25): seleccionado común, foco visible, grupos separados y webhook sin caja`, commit `49c1667`
- R32–R35 (parte de fase 1): `R32 (#25)` … `R35 (#25)`, commit `694ef43`
- R36: `R36 (#25): ningún test lee el CSSOM`, commit `601bdd8`
- R37 (parte de fase 1): `ui-redesign-b.spec.ts::R37 (#25): la carpeta de capturas coincide con la matriz`, commits `0c829a6` y `0067b4d`

## Línea base
Medida en `65e4a2b` antes de tocar nada:
- API unit 479/479; web unit 95/95; integración 204/204 + 4/4 de tooling.
- e2e: 152 pasaron, 2 fallaron con `EADDRINUSE` en `beforeAll` (puertos 47222 y 47226) y 7 no corrieron; repetidos solo esos specs: 9/9.
- typecheck 0 errores (399 archivos); `fmt` limpio; unos 6 min 11 s en total.
- Parte B regenerada con el aspecto de #20 en `0c829a6` (línea de base de capturas para comparar antes y después).
- Fuentes en `dist`: antes 1,1 MB en 42 archivos; después 424 KB en 15.
- CLS de #20 (build de `65e4a2b` con la misma fixture, mayor de 3 cargas): 390 `/` 0,233 · 390 detalle 0,878 · 390 `/history` 0,233 · 390 `/analytics` 0,879 · 1440 `/` 0,563 · 1440 detalle 0,291 · 1440 `/history` 0,563 · 1440 `/analytics` 0,118. Con 12 cargas: 390 `/history` 0,233–0,428; 1440 detalle 0,108–0,339; 1440 `/analytics` 0,048–0,136.
- Rutas `/api/**` de Monitoreo en #20 (igual con y sin admin en la lista): `alert-catalog`, `auth/me`, `dashboard/incident-arrivals`, `dashboard/incidents`, `dashboard/kpis`, `dashboard/webhook-status`; al abrir una incidencia, además `dashboard/incidents/:id` y `…/telemetry`, y con admin `incidents/:id/operations`. Idénticas tras la fase 1.

## Mediciones de la fase 1
- R12, borde inferior de la cabecera de sección: 143 px en los 16 casos (360 y 390 px; sin sesión y monitorista; Guardia, detalle, Analítica y Administración; admin en `/admin`). Antes, unos 237 px.
- R34, CLS (mayor de 3 cargas): 390 `/` 0,0004 · 390 detalle 0,0008 · 390 `/history` 0,20–0,26 · 390 `/analytics` 0,142 · 1440 `/` 0,164 · 1440 detalle 0,07–0,14 · 1440 `/history` 0,164 · 1440 `/analytics` 0,05. Todas mejoran o igualan #20. Cinco pantallas siguen por encima de 0,10 por su contenido (ver «Notas para el reviewer»). *Sustituido tras la revisión: ver «Correcciones tras la revisión», H4.*
- R33: sin desplazamiento horizontal a 320 px en Guardia, detalle e Histórico, con y sin sesión.
- R32: como mucho un `banner`, un `main` y un `h1` en `/`, detalle, `/history`, `/analytics`, `/admin`, `/login` y `/muro` a 1440 y 390 px; orden de tabulación salto → «Vistas» → sesión → herramientas → contenido.
- Reglas locales con selector `button` en los componentes: 35 antes de R16, 30 después (más las de clase `.attend-btn`, `.resolve-btn`, `.back-btn`, `.export-btn`). Su migración es la tabla de R17 (fase 2).

## Tests que cambiaron
Contrastados con design.md § «Tests que cambian»:

| Archivo · test | Cambio | Fila de la tabla |
|---|---|---|
| `ui-theme.spec.ts` · tokens | Estilos computados, sin CSSOM: `body` 14 px; botón del grupo segmentado «Modalidad de avisos» 7 px; `.panel` 12 px; `.sev` 7 px; `kpi-valor` 28 px Inter | Sí (R5, R6, R36) |
| `ui-theme.spec.ts` · fuentes | Inter 400/500/600 y Plex Mono 400/600 | Sí (R5) |
| `ui-console.spec.ts` · «R1: franja de 6 KPIs y 3 columnas» | Solo `kpi-valor` 26 → 28 px. El resto de esa fila (sin selección, título del test) es de R17/R19/R23, fase 2 | Sí (parcial, R5) |
| `ui-paginas.spec.ts` ~L54 | Enlace «Monitoreo» en la navegación del `banner`; el `footer` no tiene enlaces | Sí (R8, R14) |
| `ops-readonly.spec.ts` ~L110 | `rgb(161, 161, 170)` con su comentario | Sí (R1) |
| `ui-redesign-a.spec.ts` | Usa la fixture extraída; mismas expectativas | Solo refactor (tasks.md R37 (3)) |
| PNG de `screenshots/ui-redesign/` y sueltos de `screenshots/` | Aspecto de #25 | Sí (R37 y efecto lateral de `ui-a11y.spec.ts`) |

Ningún otro test existente cambió.

## Capturas para aprobación
Commit `0067b4d`. Antes: parte B de #20 en `0c829a6` y parte A en `65e4a2b`. Las 136 rutas de la matriz (los 16 estados nuevos llegan en la fase 2):

- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-360x800-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-360x800-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-auditoria-768x1024-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-360x800-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-360x800-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-catalogo-768x1024-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-360x800-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-360x800-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-conciliacion-768x1024-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-360x800-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-360x800-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/admin-usuarios-768x1024-light.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-360x800-dark.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-360x800-light.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/analitica-768x1024-light.png`
- `apps/web/tests/screenshots/ui-redesign/cierre-guiado-1440-dark.png`
- `apps/web/tests/screenshots/ui-redesign/cierre-guiado-1440-light.png`
- `apps/web/tests/screenshots/ui-redesign/cierre-guiado-390-dark.png`
- `apps/web/tests/screenshots/ui-redesign/cierre-guiado-390-light.png`
- `apps/web/tests/screenshots/ui-redesign/cierre-guiado-768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/cierre-guiado-768-light.png`
- `apps/web/tests/screenshots/ui-redesign/detalle-sin-ubicacion-360x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/detalle-sin-ubicacion-360x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/detalle-sin-ubicacion-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/detalle-sin-ubicacion-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-alertas-360x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-alertas-360x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-alertas-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-alertas-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-historico-360x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-historico-360x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-historico-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-historico-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-mapa-360x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-mapa-360x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-mapa-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-mapa-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-turno-360x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-turno-360x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-turno-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/guardia-turno-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/historico-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/historico-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/historico-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/historico-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/historico-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/historico-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/historico-360x800-dark.png`
- `apps/web/tests/screenshots/ui-redesign/historico-360x800-light.png`
- `apps/web/tests/screenshots/ui-redesign/historico-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/historico-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/historico-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/historico-768x1024-light.png`
- `apps/web/tests/screenshots/ui-redesign/login-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/login-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/login-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/login-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/login-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/login-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/login-360x800-dark.png`
- `apps/web/tests/screenshots/ui-redesign/login-360x800-light.png`
- `apps/web/tests/screenshots/ui-redesign/login-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/login-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/login-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/login-768x1024-light.png`
- `apps/web/tests/screenshots/ui-redesign/login-dialogo-expirado-320x440-light.png`
- `apps/web/tests/screenshots/ui-redesign/login-invalido-expirado-390x440-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-360x800-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-360x800-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-768x1024-light.png`
- `apps/web/tests/screenshots/ui-redesign/muro-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/muro-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/muro-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/muro-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/muro-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/muro-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/muro-360x800-dark.png`
- `apps/web/tests/screenshots/ui-redesign/muro-360x800-light.png`
- `apps/web/tests/screenshots/ui-redesign/muro-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/muro-390x844-light.png`
- `apps/web/tests/screenshots/ui-redesign/muro-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/muro-768x1024-light.png`

PNG sueltos regenerados por `ui-a11y.spec.ts` y otros specs (no forman parte de la matriz): 22 archivos en `apps/web/tests/screenshots/`: `admin-auditoria-claro.png`, `admin-auditoria-oscuro.png`, `admin-claro.png`, `admin-oscuro.png`, `analitica-claro.png`, `analitica-oscuro.png`, `cierre-guiado-claro.png`, `cierre-guiado-oscuro.png`, `detalle-tive-live.png`, `guardia-claro.png`, `guardia-oscuro.png`, `login-enviando.png`, `login-error.png`, `login-expirada.png`, `login-normal.png`, `main-claro.png`, `main-franja-oscuro.png`, `main-oscuro.png`, `main-sesion-claro.png`, `main-sesion-oscuro.png`, `muro-claro.png`, `muro-oscuro.png`.

Sin datos reales: la fixture usa `TIVE-PRUEBA-OMNISOURCE-0142`, `GPS-DE-PRUEBA-02`, `ENV-DE-PRUEBA-0142`, UUID de prueba y `guardia-admin@example.test`.

## Diferencias con la referencia
Revisadas abriendo las capturas en ambos temas a 360, 768, 1280 y 1440 px y comparándolas con `specs/ui-dashboard-redesign/reference/referencia-humano.png`.

Capturas abiertas: `monitoreo-detalle-1440x900-dark`, `historico-1440x900-light`, `analitica-1440x900-light`, `historico-768x1024-light`, `monitoreo-detalle-768x1024-dark`, `guardia-alertas-360x844-dark`, `login-390x844-light` y `main-sesion-claro`. Como la matriz no tiene 1280 px en la fase 1 (`monitoreo-detalle-1280x720` es de la fase 2), el detalle y el Histórico a 1280 × 800 se capturaron en ambos temas con una prueba temporal que no queda en el repositorio.

**Coincide con la referencia:**
- barra lateral sobre el fondo de la página, con la marca arriba, la navegación con iconos de línea y el elemento activo en `--selected`;
- panel de contenido encajado a 8 px, con radio de 14, borde de 1 px y fondo `--content`;
- cabecera de sección de una línea con el título a la izquierda y las herramientas a la derecha;
- grafito neutro sin tinte, Inter, tarjetas de radio 12 y grupos segmentados con el elegido en `--selected`.

**Diferencias intencionadas (spec):**
- sin «Quick Create» ni grupos de documentos: la navegación es la de la app, con «Administración» solo para admin;
- al pie de la barra lateral va el bloque de sesión;
- la cabecera lleva webhook, Voz (≥ 1280 px), «Actualizar ahora», «Avisos» y tema, en vez del botón de plegar y el enlace;
- los botones de los grupos segmentados van separados 4 px, no unidos;
- hay tema claro, que la referencia no muestra;
- por debajo de 1280 px hay barra superior con «Vistas», y por debajo de 768 px el panel ocupa todo el ancho.

**Diferencias que quedan para fases posteriores:**
- los KPI siguen en una franja con divisores, no en tarjetas sueltas (R17, R18);
- Monitoreo no tiene aún la gráfica de área (R19);
- la cola sigue en tarjetas y sus grupos segmentados se parten en varias filas en la columna estrecha (R20, R21);
- en el detalle a 768 px la columna de la cola queda vacía a la izquierda, igual que en la línea de base de #20 (R23);
- las acciones del detalle aún mezclan estilos locales (R17, tabla de migración de botones);
- Analítica conserva su maquetación de #20 (R26).

**Otros detalles observados:**
- el selector «Voz» a 1440 px pesa más que en la referencia porque usa `.field` (44 px y borde `--line2`);
- en la barra lateral, «correo · rol» se recorta con puntos suspensivos a 232 px.

## Cambios mínimos fuera de la fase 1
- Los `h1` de Analítica, Administración y Guardia se retiran y el del detalle pasa a `h2`: lo exige R10 (un solo `h1`, en la cabecera de sección).
- Márgenes y anchos propios de Console, Analítica, Administración y Login fuera: los pone el panel (R13).
- «Filtrar por estado», «Vistas guardadas», «Periodo» y «Elegir sensor» pasan a `.segmented`: lo pide R16 (un seleccionado común y sensores separados). Su rediseño completo es de R21, R24 y R26.
- `.field` local de las filas de la cola y de Guardia → `.meta-field`, para no heredar el `.field` global del catálogo.
- Las tarjetas del detalle pasan de `panel card` a `.card` (mismo aspecto); el relleno 20/24 queda para R24.

## Decisiones de diseño
- Panel «Vistas» con botón y `aria-expanded`/`aria-controls`, no `<details>`; el ancho compacto (≤ 767,98 px) se lee con `matchMedia` para colocar el aviso público dentro del panel sin duplicarlo en el DOM (las pruebas de Playwright exigen que ese texto exista una vez).
- El texto «Vistas» es nodo directo del botón para que `getByText('Vistas', { exact: true })` de `ui-redesign-a.spec.ts` siga llegando a un elemento enfocable.
- Las reglas genéricas de formulario (`.an-controls`, `.admin-main`, `.login-page`, `.session-dialog`) excluyen el catálogo con `:where(:not(.btn, .btn-icon, .segmented > *))`, sin subir su especificidad.
- `.page` mide al menos la ventana: el pie arranca fuera de ella y no salta al llegar los datos (R34). La fila del webhook se reserva por debajo de 768 px y Analítica reserva la línea del rango.
- R34 acota con su valor de #20 las cinco pantallas que siguen por encima de 0,10 por su contenido, igual que R37 deja pendientes los 16 estados de la fase 2; la fase que rehace cada pantalla borra su entrada de `CLS_PENDING`. *Sustituido tras la revisión: las cotas son ahora el peor valor de la fase 1 más 0,03, en seis pantallas (H4).*
- Parte B: solo se desactiva la regla axe `label-content-name-mismatch` (A-01, fuera de alcance), en una constante con su motivo.

## Verificación de la entrega
```
./init.sh (completo, tras el commit 0067b4d) → exit 0
✅ Dependencias instaladas · ✅ Archivos del harness presentes · ✅ feature_list.json válido
✅ Tests pasados (460 s):
   apps/api test               479/479
   apps/web test (node:test)    95/95
   apps/web test (playwright)  205 passed (6.8m)
   tooling                      54/54
   apps/web test:integration     0/0
   apps/api test:integration   204/204
   tooling (integración)         4/4
✅ Lint sin errores (oxfmt --check: 446 archivos)
✅ Typecheck sin errores (svelte-check: 401 archivos, 0 errores; tsc --noEmit en api y web)
✅ Todo verde. Listo para trabajar.  Features: 22/25 completadas | 0 pendientes
```

## Notas para el reviewer
- **CLS (R34):** cinco pantallas siguen por encima de 0,10 por su contenido, no por el shell: llegan tarde los KPI (que empujan la cola), los conteos de las vistas guardadas y el pie de Analítica. Son 390 `/history`, 390 `/analytics`, 1440 `/`, 1440 detalle y 1440 `/history`. Todas quedan por debajo de su valor en #20 y se acotan con él en `CLS_PENDING`. Las rehacen la fase 2 (R17, R20, R21) y la fase 3 (R26). *Sustituido tras la revisión (H4).*
- **R37:** los 16 estados nuevos (`monitoreo-resumen-*`, `monitoreo-detalle-1280x720-*`, `vistas-abierto-*`) se generan desde la fase 2 (`pendingUntilPhase2` en `ui-redesign-b.spec.ts`), como indica tasks.md.
- **Parte B frente a los PNG de #20:** los de #20 eran del tamaño de la ventana; el generador versionado captura la página completa (p. ej. `cierre-guiado-390` pasa de 844 a 2320 px de alto, `detalle-sin-ubicacion-390x844` de 844 a 1249) y usa los datos anonimizados de la fixture en lugar de los del script original.
- **Muro:** los tokens de KPI y reloj quedan en 56 y 48 px (escala de R5).
- **Mapa:** los puntos de la leyenda pasan a etiquetas `.sev`; el latido del pin es solo de opacidad.
- **Specs con `EADDRINUSE`:** ninguno en las ejecuciones de la fase 1. En la línea de base, 2 specs fallaron con `EADDRINUSE` en `beforeAll` (puertos 47222 y 47226) y se repitieron solos: 9/9.
- **Primera ejecución de `./init.sh` (exit 1):** fallaron 2 tests de integración de la API, `postgres-reconciliation-lock.integration.test.ts` («solo un candado adquiere a la vez…» y «liberar sin haber adquirido…»). Usan el `pg_try_advisory_lock` de la reconciliación en la base local de `.env`, la misma de la API del humano en el puerto 3000, cuyo bucle de reconciliación toma ese candado en cada ronda. Comprobado:
  - justo después, `pg_locks` (solo lectura) no tenía candados de aviso;
  - `pnpm test:integration` repetido dio 204/204;
  - la segunda ejecución completa de `./init.sh` terminó con exit 0.

  `apps/api` no se tocó. Es una carrera con el proceso del humano, no una regresión.
- **Ruido de capturas:** entre dos ejecuciones sin cambios de código se reescriben 12 PNG:
  - 6 de la matriz: `muro-*` ×5 y `guardia-mapa-360x844-dark`;
  - 6 sueltos: `main-*` y `detalle-tive-live`.

  Se restauraron con `git checkout --`. El muro y el mapa no son del todo deterministas byte a byte; R37 compara la lista de archivos, no los píxeles.
- Ni `apps/api` ni `feature_list.json`, `STATUS.md` o `progress/current.md` se tocaron: `git diff --name-only main...HEAD -- apps/api` y `git diff --name-only 65e4a2b..HEAD -- feature_list.json STATUS.md progress/current.md` están vacíos. Esos tres solo cambian en `65e4a2b`, el commit del leader que abre la rama.
- La aprobación humana de las capturas de la fase 1 se registra en `progress/impl_ui-dashboard-redesign.md` (R37), no aquí.
- `specs/ui-dashboard-redesign/traceability.md` y este reporte van en un commit `docs(ui-dashboard-redesign)` aparte, siguiendo los commits `docs(trazabilidad, progreso)` anteriores del repo.
- Medición de CLS y rutas de #20: se hizo con un build de `65e4a2b` extraído con `git archive` al scratchpad y specs temporales ya borrados. No hubo cambio de rama.

## Correcciones tras la revisión
Revisión `changes_requested` en `progress/review_ui-dashboard-redesign-fase-1.md` (`06a4cf2`). Se corrigió todo en esta rama, sin merge, rebase, amend ni push. Cada commit de código lleva su fila de `traceability.md` al día (H5). H6 y H8 son observaciones y no se tocaron.

| H | Commit | Test (rojo antes del cambio) | Resultado |
|---|---|---|---|
| H1 | `1a8785b` feat(ui-dashboard-redesign): readings chart redraws with the theme tokens (R3) | `R3 (#25): la gráfica de lecturas sigue al tema con contraste de 3:1 frente a la tarjeta`. Rojo: en claro, 0 píxeles de la serie en `--chart-line` | `Detail.svelte` lee `--chart-line`, `--line` y `--muted` con funciones `stroke` y llama a `chart.redraw()` desde `onThemeChange`, como Analítica. El observador se libera con la gráfica. El test alterna oscuro → claro → oscuro con el detalle abierto. En cada tema cuenta los píxeles de la serie, la rejilla y los ejes en el color del token activo y comprueba que la serie tiene ≥ 3:1 frente a `--panel` |
| H2 | `6078a7b` feat(ui-dashboard-redesign): wall figures stay whole, 56 px where they fit (R33); `4a2ed78` feat(ui-dashboard-redesign): wall figures step down the type scale where 56 px does not fit (R5,R33) | `R33 (#25): la cifra del muro no se parte ni se recorta a 360, 390 y 768 px, va en la escala y mide 56 px a 1920`. Rojo: «18:42» en 2 líneas a 360 px (antes de `6078a7b`) y luego 45,97 px fuera de la escala (antes de `4a2ed78`) | Cada `.kpi` es un contenedor (`container-type: inline-size`) y la cifra va con `white-space: nowrap`, sin `overflow-wrap: anywhere`. `6078a7b` usaba un tamaño fluido: dejaba «18:42» a 46, 49,5, 38,3 y 54,8 px, fuera de la escala de R5. `4a2ed78` lo cambia por escalones de la escala, 56 → 48 → 28 px, con consultas de contenedor. Los umbrales son el ancho de la cifra más larga de su grupo (3, 5 o 7 caracteres de Plex Mono a 0,6 em) más 4 px. Medido: «18:42» va a 28 px a 320, 360 y 768; a 48 px a 390 y 1024; a 56 px desde 1280. Las cifras cortas, a 56 px en todos los anchos. Ninguna se parte ni se recorta (`scrollWidth` ≤ `clientWidth`). A 1920 × 1080, las cinco miden 56 px |
| H3 | `89b8c41` feat(ui-dashboard-redesign): admin catalog keeps alert types and Editar whole (R33) | `R33 (#25): el catálogo de Administración no parte «Editar» ni los tipos de alerta a 1440 y 1024 px`. Rojo a 1440: «Editar» ×3 y «ShipmentArriveDepart» en 2 líneas | En modo tabla (contenedor > 37rem), el código del tipo de Tive y los botones de la fila llevan `white-space: nowrap` y `overflow-wrap: normal`. La columna «Protocolo sugerido» absorbe el ancho. El modo tarjeta no cambia. `verify()` de la matriz sigue sin desbordes a 768, 1024, 1440 y 1920 |
| H4 | `9a75608` (retirado en `564acb9`), `39f9300` (sustituido), `e1ad203` test(ui-dashboard-redesign): six CLS bounds from the phase 1 worst without the font gate (R34) | `R34 (#25): CLS ≤ 0,10 en la carga a 390 y 1440 px, salvo 6 pantallas acotadas hasta R17, R21 y R26` | Ver «H4 en detalle» |
| H7 | `2d41bee` style(ui-dashboard-redesign): drop the empty media block left in Console (R13) | — (estilo). Un barrido de `@media`/`@container` vacíos en `src/**/*.svelte` y `app.css` no encuentra ninguno más | Fuera el `@media (max-width: 767.98px) {}` vacío de `Console.svelte` |
| H9 | commit `docs` de este reporte | — | «Archivos modificados» añade `components/AudioLogView.svelte` y `components/TiveLivePanel.svelte`, tocados en `1f2231c` (tamaños en `rem`, R5). Los dos archivos existen: `AudioLogView.svelte` no es una errata de `AuditLogView.svelte`, que ya figuraba. `git diff --name-only 65e4a2b..HEAD -- apps/web/src` ya no tiene archivos fuera de la lista |
| H10 | `ff1475f` feat(ui-dashboard-redesign): brand title fits the 232 px sidebar (R7) | `R7 (#25): la marca cabe en la barra lateral sin tocar su borde`. Rojo a 1280: el texto salía 17 px de su caja | Desde 1280 px, «Gestor de Incidencias» va a 16 px (en la escala), con `letter-spacing: -0.01em` y relleno horizontal de 4 px en la marca. A 1280, 1440 y 1920: barra de 232 px, 0 px de desborde y 17 px hasta el borde. El test exige ≥ 12 px y anota la medida |

Capturas en dos commits `test(web): capturas de la fase 1 corregidas (#25, TIV-25)`:

`9b70cb2`, con 56 PNG.
- **Matriz:** 42 de `screenshots/ui-redesign/`.
  - Todas las de ≥ 1280 px con barra lateral: `admin-*`, `analitica-1440/1920`, `cierre-guiado-1440`, `historico-1440/1920` y `monitoreo-detalle-1440/1920`.
  - `admin-catalogo-768/1024`.
  - `muro-360/390/768/1024`.
- **Sueltas:** 14 de `screenshots/`, todas a 1280 o 1440 px con barra lateral: `admin-*`, `admin-auditoria-*`, `analitica-*`, `cierre-guiado-*`, `main-*` y `detalle-tive-live`.

El mensaje del commit dice «41 … y 15»: la cuenta buena es 42 y 14. No se corrigió por la regla de no hacer amend.

`42baaa0` añade 8 PNG más: `muro-360/390/768/1024` en ambos temas, con la cifra en la escala tras `4a2ed78`. Los de 1280, 1440 y 1920 no cambian.

Se restauraron `muro-oscuro.png` (1920 px), `guardia-mapa-360x844-light` y `guardia-mapa-390x844-dark`, que solo cambiaron por ruido. `detalle-tive-live.png` se regeneró con su test hasta que el mapa pintó las teselas locales, como en la versión anterior. Revisadas a ojo:
- marca dentro de la barra en `detalle-tive-live` y `main-franja-oscuro`;
- «18:42» entero a 360 px en `muro-360x800-dark`;
- tipos y «Editar» enteros en `admin-catalogo-768x1024-dark`, `admin-catalogo-1024x768-dark` y `admin-claro`.

### H4 en detalle
1. **Primer intento: puerta de fuentes (`9a75608`).** Con la depuración sistemática, el pico de Analítica a 1440 px (0,13–0,15 en 1 de cada 15–20 cargas) resultó ser una etiqueta que cambia de línea al llegar Inter (`an-grid` baja 18 px). `main.ts` pasó a montar la app con las fuentes cargadas, 1 s como mucho, con su test R34 de «primer pintado».
2. **Retirada (`564acb9`).** El e2e completo falló en `audit-tive-live.spec.ts` «R5: admin ve Auditoría como cuarta sección…». Ese test lee la navegación de Administración justo después de `goto`, y con la puerta la app se montaba después del evento `load`:
   - con la puerta: 20/20 rojos aislados;
   - sin ella: 5/5 verdes.

   No se cambió ese test: `main.ts` vuelve a ser el de antes de la revisión (igual que en `2d41bee`) y el test de la puerta se borra. `39f9300` había acotado cuatro pantallas con la puerta puesta; `e1ad203` lo sustituye.
3. **Cotas finales (`e1ad203`).** Build final, 60 cargas por pantalla en tres tandas de 20, con el mismo procedimiento que el test (`settled` + `networkidle`). Cota = peor valor + `CLS_NOISE` (0,03). El peor de cada tanda coincide con el de las otras con una diferencia de 0,004 como mucho. El margen cubre además algún orden de llegada de las respuestas que no haya salido.

| Pantalla | Fase 1, peor de 60 | Cota | #20 (mayor de 3) | Origen del salto | Hasta |
|---|---|---|---|---|---|
| 390 `/history` | 0,260 | 0,290 | 0,428 | «Resumen del turno» baja `console-cols` 262 px; la cola crece | R17, R21 |
| 390 `/analytics` | 0,142 | 0,172 | 0,879 | El pie `an-foot` se recoloca | R26 |
| 1440 `/` | 0,168 | 0,198 | 0,563 | «Resumen del turno» baja `console-cols` 78 px; la cola crece | R17, R21 |
| 1440 detalle | 0,141 | 0,171 | 0,291 (0,339 en 12) | Igual, y la sección del detalle crece | R17, R21 |
| 1440 `/history` | 0,169 | 0,199 | 0,563 | Igual que 1440 `/` | R17, R21 |
| 1440 `/analytics` | 0,147 (5 de 60 > 0,10) | 0,177 | 0,118 (0,136 en 12) | Etiqueta que cambia de línea al llegar Inter | R26 |

Las demás pantallas quedan en 390 `/` ≤ 0,056 y 390 detalle ≤ 0,001.

`1440 /analytics` entra en la lista, que pasa de cinco a seis pantallas: 3 cargas por test con un 8 % de picos lo habrían vuelto intermitente. Su peor valor (0,147) supera en 0,011 al de #20 en 12 cargas (0,136). El salto por cambio de fuente ya existía en #20 con Plex Sans.

El título del test dice «hasta R17, R21 y R26», como pidió el leader: el detalle salta por las mismas causas que Monitoreo.

### Verificación tras las correcciones
- **e2e completo antes de las capturas:** 209 passed, exit 0 (6,9 min).
- **Repeticiones:** `ui-dashboard-redesign.spec.ts` (25 tests) en verde. Los tests nuevos y el de CLS de R34, con `--repeat-each` 3, también; `ui-extensions.spec.ts` y `ui-redesign-a.spec.ts` (muro), 22/22 tras `4a2ed78`.
- **typecheck y fmt:** typecheck 0 errores (401 archivos) y `pnpm fmt` antes de cada commit.
- **graphify:** `graphify update .` ejecutado.

### `./init.sh` tras las correcciones
Tres ejecuciones completas sobre la rama:
1. Tras `9b70cb2`, antes de `4a2ed78`: exit 0 en 474 s, con todas las suites en verde.
2. Tras `42baaa0`: exit 1 en 1048 s.
   - `ui-redesign-a.spec.ts` falló en `beforeAll` con `listen EADDRINUSE: address already in use 127.0.0.1:57306` y 15 tests no corrieron.
   - Justo después, `ss -ltn` no mostraba nada en 5730x.
   - El spec, repetido solo, dio 16/16. Es la intermitencia conocida de `EADDRINUSE`; no hubo cambio de código.
3. Final, sobre el último commit de código (`42baaa0`):

```
./init.sh (completo) → exit 0 en 498 s
✅ Dependencias instaladas · ✅ Archivos del harness presentes · ✅ feature_list.json válido
✅ Tests pasados (491 s):
   apps/api test               479/479
   apps/web test (node:test)    95/95
   apps/web test (playwright)  209 passed (7,1 min)
   tooling                      54/54
   apps/web test:integration     0/0
   apps/api test:integration   204/204
   tooling (integración)         4/4
✅ Lint sin errores (oxfmt --check: 446 archivos)
✅ Typecheck sin errores (svelte-check: 401 archivos, 0 errores; tsc --noEmit en api y web)
✅ Todo verde. Listo para trabajar.  Features: 22/25 completadas | 0 pendientes
```

El candado de reconciliación no falló en ninguna de las tres. Tras cada ejecución se restauraron con `git checkout --` los PNG reescritos solo por la hora. `apps/api`, `feature_list.json`, `STATUS.md` y `progress/current.md` siguen sin tocar.
