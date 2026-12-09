# Informe — Implementer #20 ui-redesign, PARTE B (TIV-20)

- Fecha: 2026-12-09. Worktree `TIV-20-ui-redesign`. Sin commits (orden).
- Alcance: R3 (Monitoreo: cola, detalle, franja, mapa, bitácoras, voz y operativa), R4 (Histórico) y R9 (Guardia móvil). R10–R13 solo en lo que toca a estas pantallas.
- Archivos tocados (11, solo los míos): `Console.svelte`, `Detail.svelte`, `GuardMobile.svelte`, `GuidedCloseDialog.svelte`, `KpiStrip.svelte`, `ContextPanel.svelte`, `OpenAlertsMap.svelte`, `TiveLivePanel.svelte`, `AudioLogView.svelte`, `AudioNotice.svelte`, `WebhookIndicator.svelte`.
- No tocados: `app.css` ni `App.svelte` (Codex, parte A; su commit `6158349` no pisa mis archivos).

## Tokens (regla cumplida)

- `progress/tokens-ready.txt` existe: usé los nombres vigentes (`--bg`, `--panel`, `--panel2`, `--text`, `--muted`, `--line`, `--line2`, `--accent`, `--crit*`, `--rel*`, `--ord*`, `--ok*`, mapa) más los nuevos `--on-accent` (texto sobre acción; corrige contraste en oscuro) y `--selected` (píldoras/sensores activos), siempre con repliegue `var(--x, <anterior>)`.
- No inventé ningún token nuevo ni estilo global. Los pines del mapa leen `--crit/--rel/--ord/--muted` por `getComputedStyle` con repliegue al valor anterior.

## Cambios por archivo

- `Console.svelte`: retícula por ancho (1 col base; 768 dos regiones; 1024 cola 300 px + detalle fluido + contexto debajo; 1440 tres col. 320/resto/320; 1920 hasta 380 px; máximo 1840), franja «Incidencia seleccionada» con severidad + dispositivo + evento + estado, línea de criterio activo («N en lista · vista · con búsqueda · estado», sin repetir literales para no romper `getByText`), etiquetas visibles por dato (Rastreador/Envío/Tipo), chips/buscador/exportar con 44 px, transiciones solo color (120 ms hover) y `prefers-reduced-motion`.
- `Detail.svelte`: encabezado con severidad/dispositivo/evento/estado antes de protocolo/bitácoras/telemetría; tarjetas con base `220px` para apilarse a 360 px (antes se apretaban en una fila); botones Atender/Resolver/enviar con 44 px y `color: var(--on-accent, …)`; sensor activo con `--selected`.
- `GuardMobile.svelte`: aviso de críticas antes de las tarjetas; tarjetas con etiquetas Rastreador/Envío y etiqueta de catálogo (nuevo: resuelve `getCatalog`, con repliegue al código crudo); nav inferior con pestaña activa y área segura; 44 px y movimiento reducido.
- `GuidedCloseDialog.svelte`: botón primario con `--on-accent` (era el fallo axe en oscuro), pasos/resultados/notas sin cambios de flujo, una columna a ≤480 px, foco y Escape intactos.
- `KpiStrip.svelte`: misma jerarquía y textos (incluido `26px` que exige el e2e), etiquetas a 13 px, sin overflow.
- `ContextPanel.svelte` / `OpenAlertsMap.svelte`: mapa como región propia con atribución OSM y «Abrir mapa completo», bitácora apertura/cierre con tipo y hora MX, leyenda con nombre + color, pines con tokens, `pin-pulse` desactivado con movimiento reducido, enlaces con 44 px.
- `TiveLivePanel.svelte` / `AudioLogView.svelte` / `AudioNotice.svelte` / `WebhookIndicator.svelte`: condición/resolución/fecha antes que mediciones; bitácora y aviso con franja, fecha MX y 44 px; sin cambios de textos ni rutas.

## Tabla R-id → test / captura

| R-id | Specs (verdes) | Capturas `apps/web/tests/screenshots/ui-redesign/` |
|---|---|---|
| R3 Monitoreo+detalle+cierre | `ui-console` 12/12 · `r8-detail` 6/6 · `ops-actions` 7/7 · `ui-extensions` cierre 2/2 · `prototype-extras-console` · `r10-live` · `r7-list` · `r11-states` | `monitoreo-detalle-{360x800,390x844,768x1024,1024x768,1440x900,1920x1080}-{dark,light}` (12) · `detalle-sin-ubicacion-{360,390}x844-{dark,light}` (4) · `cierre-guiado-{390,768,1440}-{dark,light}` (6) |
| R4 Histórico | `dashboard-filters` 2/2 · `dashboard-export` · `r7-list` | `historico-{360x800,390x844,768x1024,1024x768,1440x900,1920x1080}-{dark,light}` (12; a 360/390 vía pestaña Guardia) |
| R9 Guardia móvil | `ui-extensions` Guardia 2/2 · `ui-responsive` · `ui-theme` | `guardia-{alertas,mapa,historico,turno}-{360,390}x844-{dark,light}` (16) |
| R10 reflujo/ancho | `r12-keyboard` («sin desplazamiento horizontal») · `ui-responsive` · revisión 360–1920 | matriz anterior (50 PNG íntegros, sin overflow) |
| R11 AA | axe serio/crítico = 0 en `ui-extensions` (cierre+guardia ×2 temas), `audit-tive-live` R13, `ui-a11y` (Main), `dashboard-a11y` | — |
| R12 movimiento | parcial: transiciones color/opacidad 90–150 ms, `prefers-reduced-motion` en pines/botones/nav, regiones con altura reservada; sin medición CLS numérica formal | — |
| R13 matriz/regresión | suites anteriores verdes; capturas deterministas (reloj fijo, SSE y voces simuladas, teselas SVG, fixtures anonimizados Omnisource: `ShipmentStopped`, `ShipmentArriveDepart`, `Light`, texto largo y nulos) | 50 PNG nuevos + `main-*`, `guardia-*`, `cierre-guiado-*`, `detalle-tive-live` refrescados al correr la suite |

## Resultados y hallazgos

- `svelte-check`: 0 errores, 0 avisos. `vite build`: verde.
- Todo lo corrido de mi alcance está verde. Excepción ajena a mi parte: `ops-readonly.spec.ts:59` espera el RGB del `--muted` antiguo (`#9aa4b2`); con los tokens aprobados de design.md (oscuro `#B1C0BF`) el valor cambió. Mi código sigue usando `var(--muted)`; no toqué el test porque solo se permiten cambios de selectores (sería un cambio de expectativa, alcance de tokens/Codex o decisión del reviewer).
- Efecto lateral: correr las suites reescribió PNGs raíz (`main-*`, `muro-*`, `admin-*`, `analitica-*`, `login-*`, …). Los de mis pantallas quedan como evidencia; los de la parte A los revalida Codex.
- `specs/ui-redesign/traceability.md` no se editó (archivo compartido con la parte A en curso); el reviewer/leader consolida R3/R4/R9 con esta tabla.
- Revisión visual manual (muestra 390 oscuro + 1440 claro de monitoreo, guardia-alertas 390, cierre 390, histórico 390): bordes alineados, ningún dato recortado, lo urgente primero, contraste y foco correctos.
