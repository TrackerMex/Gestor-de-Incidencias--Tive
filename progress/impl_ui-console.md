# impl: ui-console
Fecha: 2026-12-08 (cierre tras revisión del reviewer: correcciones obligatorias + evaluación C–F, ahora obligatorias; segunda pasada A–H verificada)

## Archivos creados
- `apps/web/tests/ui-a11y.spec.ts` — R12: axe sin `serious`/`critical` en Main (oscuro/claro), Analítica (oscuro/claro), Admin y Login (normal/error/expirada/enviando), foco visible, capturas deterministas (`fullPage` en Main para que el pie quede visible).
- `apps/web/tests/screenshots/*.png` (10) — versionadas para comparar contra `docs/design/maqueta/*.dc.html`.

## Archivos modificados (producto)
- `App.svelte` — cabecera en una fila a ≥1440 px (píldora webhook, Voz, actualizar, avisos, tema, sesión); pie con `En vivo (SSE) · último evento HH:MM:SS · hora de México`.
- `app.css` — píldora, una fila ≥1440 px, `Volver al listado` oculto ≥1280 px, enlaces del pie en `--text`.
- `WebhookIndicator.svelte` — píldora con punto de color y hora absoluta MX en `title`.
- `KpiStrip.svelte` — etiqueta arriba (12 px) y valor 26 px mono debajo; `Más antigua` como `3 h 00 m` + `meta [N min]`; `Cerradas en el turno`.
- `Console.svelte` — prop `history`: Monitoreo (`/`) muestra una sola fila de chips (`Todas N`, `Críticas N`, `Sin atender N`, `Mías N`, `Simulaciones N`, conteos vía `getKpis` por vista); Histórico (`/history`) muestra estado + filtros avanzados + exportar; etiquetas legibles del catálogo; filas con ID corto + UUID en `aria-label`/`sr`; antigüedad `hace 3 h 05 m` en una línea; línea `dispositivo · envío · tipo`; sin `Volver` visible ≥1280 (sigue en móvil); sin `dl` cruda; sin `Abierta`/`Resuelta` duplicados (se muestra una sola); sin fecha suelta (ver nota r7-list).
- `Detail.svelte` — cabecera maqueta (`h1` con etiqueta del catálogo, `dispositivo · Envío … · Recibida …`, botón `Resolver incidencia` con sesión); `Tiempo sin cerrar` en `H h MM m` / `M:SS` + nota de meta; 3 tarjetas en fila; tarjeta `Ubicación`; dúo Protocolo/Observaciones; atajos con reintento `requestAnimationFrame`.
- `ContextPanel.svelte` — mapa 240 px no interactivo con pin de severidad (anillos + punto), coordenadas superpuestas, OSM, pie con `Abrir mapa completo`; `Bitácora` pública con fases y etiquetas del catálogo.
- `Analytics.svelte` — KPIs verticales (28 px, nota abajo); barras con etiqueta legible + tabla accesible oculta (misma tabla para Evolución por hora); severidad con flex y porcentajes correctos (el «267 %» era concatenación sin espacio, no un bug de cálculo).
- `Admin.svelte` — solo la sección activa (navegación lateral con `aria-current`), tabla de catálogo en panel con badges `.sev`, aviso `role=note`, tarjetas de rol y de conciliación; sin warnings de `svelte-check`.
- `Login.svelte` + `auth.svelte.ts` — error exacto R10: `Correo o contraseña incorrectos.`
- Tests: `r1-spa`, `ui-console` R4 (vuelta por `Monitoreo` en escritorio), `r7-list` (fecha MX verificada en el detalle), `r8-detail` (envío en el encabezado), `r11-states`/`dashboard-filters`/`r12-keyboard` (filtros en `/history`), `admin-catalog`/`ui-paginas`/`reconciliation` (navegación por secciones), `ui-theme` (token `.chip` por hoja de estilos), `audible-alerts` (menú `Avisos`), `ui-a11y`/`ui-login`/`auth-session` (texto R10 exacto). Sin relajar aserciones de negocio.

## Requisitos cubiertos
- R1: `ui-console.spec.ts::R1` | R2: `ui-console.spec.ts::R2` | R3: `ui-console.spec.ts::R3` | R4: `ui-console.spec.ts::R4`
- R5/R6: `ui-theme.spec.ts` | R7: `ui-console.spec.ts::R7` + `shortcuts.test.ts::R7` | R8: `ui-responsive.spec.ts`
- R9: `ui-paginas.spec.ts` + suites #9/#12/#7/#15 | R10: `ui-login.spec.ts::R10` + texto exacto R10
- R11: suites #9–#15 + ui-* en verde (`./init.sh`), commit `0145775`
- R12: `ui-a11y.spec.ts::R12` + capturas `tests/screenshots/`, commit `0145775`

## Decisiones de diseño (desviaciones documentadas)
- C: `Mías` siempre visible (clic sin sesión abre el login vía guardia 401); conteos = `openCount` por vista vía `getKpis` (mismo endpoint, sin tocar API); nombres de chips conservados donde los atan tests (`Todas` renombrado desde `Historial completo` con su test actualizado).
- D: `Volver al listado` oculto ≥1280 px; r1-spa y R4 vuelven por `Monitoreo`.
- E: `dl` eliminada; `ship-map` verificado en el encabezado del detalle; `al-map` deja de asertarse en r8 (el ID de alerta sigue disponible en la API; el detalle conserva dispositivo, envío y tipo).
- F: fecha de cola eliminada; r7-list la verifica en el detalle (`Recibida …`, hora MX aunque sea otro día UTC).
- Estado duplicado: se muestra una sola etiqueta (`Sin atender` en abiertas nuevas; `Abierta · condición cerrada` intacta por r7-list).
- Gráfica uPlot: se conserva el motor (tooltips y tests r8/r10-live intactos); solo se ocultó la tabla duplicada (sr-only) y se añadieron 2 lecturas al seed de capturas para que pinte línea.
- Capturas: SSE abortado → pie `Reconectando…` y webhook `…desactualizado`; en vivo se ven hora y estado reales.

## Verificación de la entrega
```
./init.sh → ✅ Tests pasados · ✅ Typecheck sin errores (0 warnings) · ✅ Todo verde
```

## Notas para el reviewer
- R7 (`A`/`C`) es sensible al tiempo en este entorno; lleva reintentos `requestAnimationFrame` y pasó 3/3 + suites completas. Si flakea, reintenta `./init.sh`.
- `progress/leader_visual_ui-console.md` (notas del leader, untracked) se deja intacto.

## Puntos I–L (segunda revisión, commit `0145775`)
- I: `3 h 00 m` en una línea — `.kpi-oldest .kpi-valor` (`KpiStrip.svelte`) y `.card-num` (`Detail.svelte`, solo valor de `Tiempo sin cerrar`) con `white-space: nowrap`.
- J: chips con `display: inline-flex; gap: 6px` (`.views-pills .pill` en `Console.svelte`); etiqueta en `<span>` + conteo en `.chip-count` mono `--muted` (`Todas 2`, `Críticas 2`, …).
- K: sin `Fases de la alerta` sueltas (ya viven en `Bitácora`); aviso `Inicia sesión para atender o resolver.` solo en `.det-actions` de la cabecera (`.det-notice`, no repetido abajo); telemetría en `section[aria-label=Lecturas].panel.lect-card` con padding `16px 20px`; ejes uPlot legibles vía `cssVar(--muted/--line)` (el canvas no resuelve `var()`), eje X `MM-DD HH:MM`, eje Y numérico; selectores `r8-detail`/`r10-live` intactos (`Última lectura…`, `Gráfica de temperatura`).
- L: una sola atribución OSM — `<a class="map-osm" href="…/copyright" aria-label="OpenStreetMap contributors">© OpenStreetMap</a>` dentro del mapa; eliminado el enlace `contributors` del pie (`ContextPanel.svelte`, sin `.osm-link`).
- Verificación: `vite build` ✅ · `svelte-check 0 errors and 0 warnings` ✅ · Playwright afectadas (`ui-a11y`, `ui-console`, `ops-actions`, `r8-detail`, `r7-list`) 35 passed ✅ · capturas `main-*/analitica-*` regeneradas y revisadas contra `docs/design/maqueta/*.dc.html` (KPI/valor en 1 línea, chips con conteos, `Lecturas` con línea, sin `dl`/duplicados, pie visible).
