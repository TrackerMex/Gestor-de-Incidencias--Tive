# impl: ui-console
Fecha: 2026-12-08 (cierre tras segunda revisión del leader, puntos A–H)

## Archivos creados
- `apps/web/tests/ui-a11y.spec.ts` — tests R12: axe sin violaciones `serious`/`critical` en Main (oscuro/claro), Analítica (oscuro/claro), Admin y Login (normal/error/expirada/enviando), foco visible con teclado, y capturas deterministas (SSE abortado, teselas stub, animaciones desactivadas, fuentes con `document.fonts.ready`).
- `apps/web/tests/screenshots/*.png` (10) — `main-oscuro/claro`, `analitica-oscuro/claro`, `admin-oscuro/claro`, `login-normal/error/expirada/enviando`, versionadas para comparar contra `docs/design/maqueta/*.dc.html`.
- `apps/web/src/components/WebhookIndicator.svelte` (ya existía; restyle) — píldora con borde `--line`, punto de color por tono, hora absoluta MX en `title`, una sola línea con elipsis de respaldo.

## Archivos modificados
- `apps/web/src/App.svelte` — cabecera en una sola fila a ≥1280 px (`nowrap`, gaps y paddings reducidos, textos con `nowrap`); pie con `En vivo (SSE) · último evento HH:MM:SS · hora de México` (del webhook; se omite la hora si aún no hay evento) + Voz + atajos; menú `Avisos` junto al selector de voz con modalidad, activación por gesto, aviso y bitácora.
- `apps/web/src/app.css` — píldora del webhook, header una fila en escritorio (reglas al final para imponerse a las base), enlaces del pie en `--text` (contraste axe), sesión a la derecha, etiqueta `Voz` visible solo ≥1600 px (icono + `aria-label`/`title` por debajo), chips de periodo en píldora (Analítica).
- `apps/web/src/components/KpiStrip.svelte` — etiqueta arriba (12 px) y valor debajo (26 px mono) manteniendo el texto `Abiertas: N`; `Más antigua sin atender` solo con duración (`3 h 00 m` / `mm:00`) + `meta [N min]` en `--crit` si excede (vía `overTarget`); `Cerradas en el turno`.
- `apps/web/src/pages/Console.svelte` — etiquetas legibles del catálogo (`getCatalog`, fallback al `alertType` crudo); filas con ID corto (8) + `aria-label`/`sr`/​`title` con UUID completo; antigüedad en una línea con icono de reloj (`hace 3 h 05 m`, regex de R2 intacta); línea `dispositivo · envío · tipo`; fecha MX tenue al final (la exige `r7-list`); sin párrafo `Apertura en…`; fila única de chips (estado + vistas); se quitó el bloque de audio (vive en la cabecera).
- `apps/web/src/pages/Detail.svelte` — cabecera maqueta (badge `.sev`, `ID …`, estado, `h1` con etiqueta del catálogo, `dispositivo · Envío … · Recibida …`, botón `Resolver incidencia` con sesión); sin duplicados; `Tiempo sin cerrar` en `H h MM m`/`M:SS` + nota `Excede/Dentro de la meta`; 3 tarjetas en una fila; tarjeta `Ubicación`; dúo `Protocolo · <tipo>` (contador, barra 4 px, checklist) + `Observaciones del operador`; atajos `A`/`C` con reintento en `requestAnimationFrame` ante recargas SSE; `dl` con etiquetas legibles (`Abierta`, no `open`).
- `apps/web/src/components/ContextPanel.svelte` — mapa 240 px no interactivo con pin pulsante de severidad (anillos r26/r14 + punto r7), coordenadas en etiqueta inferior izquierda, `© OpenStreetMap` abajo derecha, pie `Mapa del envío · Abrir mapa completo` (enlace OSM); tarjeta `Bitácora` con la línea de tiempo pública (fases con etiqueta del catálogo).
- `apps/web/src/pages/Analytics.svelte` — chips de periodo en píldora 999 px; pie con el formato de la maqueta.
- `apps/web/src/pages/Login.svelte` — enlace de la nota en `--text` (contraste axe).
- `apps/web/tests/audible-alerts.spec.ts` — `gotoBoard` abre el menú `Avisos`; tras recargar se reabre; mismas aserciones.
- `apps/web/tests/ops-actions.spec.ts` — el formulario de observaciones se consulta en su tarjeta (`Observaciones del operador`); mismas aserciones.

## Requisitos cubiertos
- R1: `ui-console.spec.ts::R1`, commit `7c3198f`
- R2: `ui-console.spec.ts::R2`, commit `7c3198f`
- R3: `ui-console.spec.ts::R3`, commit `7c3198f`
- R4: `ui-console.spec.ts::R4`, commit `7c3198f`
- R5: `ui-theme.spec.ts::R5`, commit `392510c`
- R6: `ui-theme.spec.ts::R6`, commit `392510c`
- R7: `ui-console.spec.ts::R7` + `shortcuts.test.ts::R7`, commit `8175d76`
- R8: `ui-responsive.spec.ts::R8`, commit `f429c1a`
- R9: `ui-paginas.spec.ts::R9` + suites #9/#12/#7/#15 en verde, commit `528fa79`
- R10: `ui-login.spec.ts::R10`, commit `6fffbdf`
- R11: suites #9–#15 + ui-* en verde (`./init.sh`), commit `a108cdd`
- R12: `ui-a11y.spec.ts::R12` + capturas `tests/screenshots/`, commit `a108cdd`

## Decisiones de diseño
- A (una fila a 1440): `nowrap` + gaps/paddings reducidos + etiqueta `Voz` oculta <1600 px (icono + `aria-label`/`title` la sustituyen). Sin solape verificado en 1440 (público y admin) y toggles clicables a 1280.
- B (audio fuera de la cola): controles en un menú `Avisos` junto al selector de voz; `gotoBoard` lo abre. `#13` intacto (gesto + bitácora + aviso).
- C (una fila de chips): estado + vistas conviven en una fila compacta; sin conteos (no hay endpoint con totales por vista y los nombres están ligados por `dashboard-filters`, `dashboard-a11y`, `r12-keyboard`, `r11-states`, `ui-console`); filtros de estado/avanzados se quedan en la consola porque `dashboard-filters` y `r11-states` los ejercen en `/`.
- D (`Volver al listado` en escritorio): se conserva visible porque lo exigen `ui-console` R4, `r1-spa`, `ui-responsive` y `r12-keyboard` a ≥1280; quitarlo relajaría aserciones.
- E (`dl` cruda): se estiló (etiquetas muted, valores con `overflow-wrap`) y `Estado` usa `statusLabel` (`Abierta`, no `open`); se conserva porque `r8-detail` exige el `dd` exacto `ship-map`.
- F (fila): se quitó el `Abierta` redundante (se conserva `Abierta · condición cerrada` que exige `r7-list`); la fecha MX tenue se conserva porque `r7-list` exige `2026-11-30` visible (conversión MX aunque sea otro día UTC).
- G (bitácora con etiqueta): fases con etiqueta del catálogo vía prop desde la consola.
- H (duraciones): `3 h 00 m` / `5:00` en detalle y KPI; la cola mantiene `hace …` (regex de R2).
- Capturas: SSE abortado → pie `Reconectando…` y webhook `no disponible · desactualizado`; en vivo se ven hora y estado reales.
- `progress/leader_visual_ui-console.md` (notas del leader, untracked) se deja intacto.

## Verificación de la entrega
```
./init.sh → ✅ Tests pasados · ✅ Typecheck sin errores · ✅ Todo verde
Features: 14/18 completadas | 2 pendientes · solo cambió apps/web (+ specs/progress)
```

## Notas para el reviewer
- `ui-console` R7 es sensible al tiempo en este entorno (falló también sobre la base sin mis cambios); los reintentos `requestAnimationFrame` lo estabilizaron (3/3 y suites completas en verde). Si flakea, reintenta `./init.sh`.
- El R7 `C` enfoca `#resolver-outcome`; el botón superior `Resolver incidencia` llama al mismo manejador (no duplica `Atender` para no romper el `getByRole('button',{name:'Atender'})` de R7).
