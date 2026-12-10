# impl: ui-dashboard-redesign — fase 2 (Monitoreo, cola y detalle)
Fecha: 2026-12-10

Rama `TIV-25-fase-2`, desde `923785e`. Alcance: `specs/ui-dashboard-redesign/tasks.md` § «Fase 2». Cubre R17–R25 y la
parte de la fase 2 de R32–R37. La fase 3 (R26–R31) no se toca. No hay cambios en la API ni en la lógica (`apps/api`,
`packages/`, `apps/web/src/lib/` sin diff).

Respuestas humanas aplicadas:
- Q3: seis tarjetas de KPI.
- Q4: sin tendencias; las únicas insignias son «Fuera de meta» y «N sin atender».
- Q5: serie por hora de `GET /api/analytics`, con Hoy, 7 días (por defecto) y 30 días, sin filtros de la cola y solo sin incidencia abierta.
- Q6(a): con incidencia abierta, cola compacta a la izquierda y detalle a la derecha.
- Q8(a): filas etiquetadas por debajo del umbral.
- Q12(a): cada fila sigue siendo `a.q-row` y la fila de encabezados es solo visual.

## Commits

| Hash | Mensaje |
|---|---|
| `2d84925` | feat(ui-dashboard-redesign): KPI cards on a 2/3/6 container grid with the Fuera de meta badge (R17) |
| `1b677c3` | test(ui-dashboard-redesign): guard against trend badges on KPI cards (R18) |
| `482f173` | feat(ui-dashboard-redesign): hourly incidents chart in Monitoreo shared with Analítica (R19,R35) |
| `e85e2b9` | feat(ui-dashboard-redesign): queue as a subgrid table with labeled rows below 46rem (R20) |
| `ea35628` | feat(ui-dashboard-redesign): queue tools in two rows with the criterion and Siguiente under the rows (R21) |
| `026f1ba` | test(ui-dashboard-redesign): open-row mark in labeled rows and in the table without shifting content (R22) |
| `727ff1d` | feat(ui-dashboard-redesign): open incident layout by width with reserved loading heights (R23) |
| `052e55d` | feat(ui-dashboard-redesign): detail in catalog cards with primary Atender, late age in --crit and isolated map layers (R24) |
| `c24ee6e` | test(ui-dashboard-redesign): Monitoreo, Histórico and detail load within CLS 0.10 (R34) |
| `6cf31d5` | test(ui-dashboard-redesign): generate the 16 phase 2 matrix states (R37) |
| `566a330` | fix(ui-dashboard-redesign): no strip slot above the detail-only view (R23) |
| `b86883f` | test(web): capturas de la fase 2 (#25, TIV-25) |

Después va un commit `docs(ui-dashboard-redesign)` con la trazabilidad (hashes de las fases 1 y 2) y este reporte.

Cada test `R<n> (#25)` de R17 y R19–R24 se escribió antes que el código y se vio en rojo. Dos son guardas de no regresión:
- R18 nació en verde, porque la app nunca tuvo tendencias. Se comprobó que falla al insertar a mano una insignia «+12.5%» en una tarjeta.
- R22 nació en verde, porque la marca de #21 ya cumplía. Se comprobó que falla si la marca pasa a `border-left`.

La mutación del R24 de `isolation` se cuenta en «Decisiones de diseño».

## Archivos creados
- `apps/web/src/components/HourlyChart.svelte` — gráfica de áreas por hora (uPlot) compartida por Monitoreo y Analítica. Tiene:
  - una serie con trazo `--chart-line` de 2 px y degradado `--chart-fill` → transparente;
  - etiquetas de hora y fecha de México;
  - tabla `.sr` accesible con las horas que tienen incidencias;
  - redibujado al cambiar de tema y al cambiar de ancho.
- `progress/impl_ui-dashboard-redesign-fase-2.md` — este reporte.
- 16 PNG nuevos de la matriz (ver «Capturas para aprobación»).

## Archivos modificados
- `apps/web/src/components/KpiStrip.svelte` — R17:
  - seis tarjetas `.card` en una rejilla de contenedor de 2, 3 o 6 columnas;
  - «Fuera de meta» como insignia y «N sin atender» como contexto;
  - reserva de alto mientras cargan: 8.5rem en ancho, 7.25rem en estrecho.
- `apps/web/src/pages/Console.svelte`:
  - R19: región «Incidencias por hora» con periodo, estados de carga, error y vacío en 260 px, y recarga por SSE coalescida;
  - R20: cola en tabla con `subgrid` y filas etiquetadas por debajo de 46rem;
  - R21: herramientas de la cola en dos filas, con la línea de criterio y «Siguiente» bajo las filas, y «Sin incidencias» en un recuadro discontinuo;
  - R23: rejilla por anchura con selección; sin selección, la cola a todo el ancho y sin regiones Detalle y Contexto;
  - R23/R34: hueco de la franja solo en la presentación completa.
- `apps/web/src/components/ContextPanel.svelte`:
  - R20: sin el estado vacío, que quedó huérfano porque sin selección ya no se pinta;
  - R24: capa del mapa aislada (`isolation: isolate; z-index: 0`).
- `apps/web/src/pages/Detail.svelte`:
  - R23: «Cargando…» reserva la altura de la ventana, y la gráfica de lecturas se redimensiona con su contenedor y lo recorta;
  - R24: tarjetas del catálogo con relleno de 20/24 y etiqueta apagada; «Tiempo sin cerrar» en `--crit` cuando excede la meta; «Atender» como botón primario y el resto como `.btn`. Salen los estilos locales `.attend-btn` y `.resolve-btn`.
- `apps/web/src/pages/Analytics.svelte` — R19: usa `HourlyChart` (216 px) en lugar de su efecto uPlot propio.
- `apps/web/tests/ui-dashboard-redesign.spec.ts` — tests de R17–R24; R6, R34 y R35 ajustados a la fase 2 (ver «Tests que cambiaron»).
- `apps/web/tests/ui-redesign-b.spec.ts` — R37: genera los 16 estados nuevos; sin `pendingUntilPhase2`.
- `apps/web/tests/ui-console.spec.ts` — fila de la tabla «Tests que cambian».
- `apps/web/tests/ui-theme.spec.ts` — solo selector (ver «Tests que cambiaron»).
- `apps/web/tests/screenshots/ui-redesign/*.png` — matriz regenerada (ver «Capturas para aprobación»).
- `specs/ui-dashboard-redesign/traceability.md` — filas R17–R25 y la parte de la fase 2 de R32–R35 y R37, con hashes.

## Requisitos cubiertos

| R | Test(s) |
|---|---|
| R17 | `R17 (#25): seis tarjetas de KPI con su contexto y filas sin huérfanas a 390, 1024, 1440 y 1920 px` |
| R18 | `R18 (#25): sin tendencias en las tarjetas de KPI de Monitoreo, Histórico, Analítica y Modo muro` |
| R19 | `R19 (#25): «Incidencias por hora» entre los KPIs y la cola, con periodo, tabla, tema y ancho`; `R19 (#25): estados de la gráfica en el mismo alto, con «Volver a cargar la gráfica»`; `R19 (#25): la gráfica descarta respuestas obsoletas y vuelve a pedir la serie con cada señal SSE` |
| R20 | `R20 (#25): la cola en tabla a 1440 px, alineada con sus encabezados, con sus datos y una parada por fila`; `R20 (#25): filas etiquetadas sin desbordes a 390 px (Histórico de Guardia) y a 1440 px con selección` |
| R21 | `R21 (#25): herramientas de la cola en la tarjeta, en orden, con la línea de criterio y «Siguiente» bajo las filas`; `R21 (#25): «Sin incidencias» en un recuadro de borde discontinuo` |
| R22 | `R22 (#25): la fila abierta se marca en filas etiquetadas y en la tabla sin desplazar el contenido` |
| R23 | `R23 (#25): con una incidencia abierta, detalle a todo el ancho por debajo de 1280 px, cola a su izquierda desde 1280 y tres columnas a 1920`. Incluye 390 px: nada por encima de «Volver al listado». También `ui-console.spec.ts` «R1: KPIs, gráfica y cola en escritorio» y `ui-responsive.spec.ts` |
| R24 | `R24 (#25): detalle en tarjetas, acciones del catálogo, «Tiempo sin cerrar» en --crit, sensores separados y atribución sobre el mapa` |
| R25 | Las suites de design.md § «Tests que siguen igual» pasan sin tocar expectativas ni selectores. Ningún archivo de esa lista tiene diff en la rama |
| R32 (fase 2) | `R32 (#25)` sobre la cola, la gráfica y el detalle nuevos; axe en los 16 estados nuevos de la matriz |
| R33 (fase 2) | `R33 (#25)` a 320 px; `R5 (#25)` (letra de 20 px sin desplazamiento horizontal en el detalle); desbordes en los 16 estados nuevos |
| R34 (fase 2) | `R34 (#25): CLS ≤ 0,10 en la carga a 390 y 1440 px, salvo 2 pantallas de Analítica acotadas hasta R26` |
| R35 (fase 2) | `R35 (#25): Monitoreo pide las mismas rutas de la API que en #20, más /api/analytics`. `/api/analytics` se exige en `/` y no se pide en el detalle |
| R37 (fase 2) | `R37 (#25): la carpeta de capturas coincide con la matriz` (152 rutas); `R37 (#25): parte B, Monitoreo sin incidencia abierta, detalle a 1280 y panel «Vistas» {dark,light}` |

## Línea base
Medida en `923785e` antes de tocar nada, con `./init.sh` completo (exit 0, 8 min 13 s):
- API unit 479/479; web unit 95/95; tooling 54/54;
- Playwright 209 pasaron (7,0 min);
- integración: API 204/204 y tooling 4/4;
- lint correcto; typecheck 0 errores en 401 archivos.

## Tests que cambiaron
Contrastados con design.md § «Tests que cambian»:

| Archivo · test | Cambio | Fila de la tabla |
|---|---|---|
| `ui-console.spec.ts` · «R1: franja de 6 KPIs y 3 columnas» → «R1: KPIs, gráfica y cola en escritorio» | Sin selección: «Incidencias por hora» y la cola visibles; Detalle y Contexto con `toHaveCount(0)`; fuera el texto «Selecciona una incidencia…». `kpi-valor` sigue en 28 px | Sí (R17, R19, R23) |
| `ui-theme.spec.ts` · tokens | Solo selector: `panelRadius` lee `.card` en vez de `.panel`. Con R20, `/` ya no tiene `.panel`. La fila de la tabla ya pide «tarjeta 12 px», y la expectativa (12 px) no cambia | Sí (R6, «tarjeta 12 px») |
| PNG de `screenshots/ui-redesign/` | Aspecto de la fase 2, más los 16 estados nuevos | Sí (R37) |

Tests de #25 de la fase 1 ajustados en `ui-dashboard-redesign.spec.ts`:
- R6: el radio de tarjeta se lee de la región «Incidencias por hora» y no del primer `.panel`, por la misma razón que en `ui-theme`. Sigue en 12 px.
- R34: salen de `CLS_PENDING` las cotas de 390 `/history`, 1440 `/`, 1440 detalle y 1440 `/history`. El título cambia a «salvo 2 pantallas de Analítica acotadas hasta R26».
- R35: `/api/analytics` deja de filtrarse. Ahora se exige en `/` y se exige que no se pida en el detalle.

Ningún otro test existente cambió.

## CLS
R34 con `--repeat-each=20` sobre el build de la fase 2. El test carga 3 veces cada pantalla, así que hay 60 cargas por pantalla. Valores medidos:

| Pantalla | Peor de 60 | Cota |
|---|---|---|
| 390 `/` | 0,056 | 0,10 |
| 390 detalle | 0,001 | 0,10 |
| 390 `/history` | 0,033 | 0,10 (antes 0,26 + ruido) |
| 390 `/analytics` | 0,142 | 0,142 + ruido (sin cambio, R26) |
| 1440 `/` | 0,013 | 0,10 (antes 0,168 + ruido) |
| 1440 detalle | 0,016 | 0,10 (antes 0,141 + ruido) |
| 1440 `/history` | 0,034 | 0,10 (antes 0,169 + ruido) |
| 1440 `/analytics` | 0,055 | 0,147 + ruido (sin cambio, R26) |

Ninguna cota se subió. Con el layout de R23, el detalle a 1440 px llegó a 0,377. PerformanceObserver mostró tres causas:
1. El contexto, bajo el detalle, quedaba fuera de pantalla al cargar el detalle.
2. La franja de la incidencia seleccionada aparecía tarde y empujaba 58 px.
3. La reserva de los KPI se quedaba 12 px corta.

Se corrigió con estas reservas:
- «Cargando…» del detalle reserva `100dvh`;
- un hueco de una línea (2.625rem) para la franja mientras llega la cola;
- `.kpi-wait` reserva 8.5rem, el alto medido de la tarjeta a 1440 px.

## Capturas para aprobación
Commit `b86883f`. Clock fijo y datos anonimizados de la fixture. Todas en `apps/web/tests/screenshots/ui-redesign/`.

**Nuevas (16):**
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-1280x720-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-1280x720-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-1280x720-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-1280x720-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-1440x900-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-1440x900-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-1920x1080-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-1920x1080-light.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-768x1024-dark.png`
- `apps/web/tests/screenshots/ui-redesign/monitoreo-resumen-768x1024-light.png`
- `apps/web/tests/screenshots/ui-redesign/vistas-abierto-1024x768-dark.png`
- `apps/web/tests/screenshots/ui-redesign/vistas-abierto-1024x768-light.png`
- `apps/web/tests/screenshots/ui-redesign/vistas-abierto-390x844-dark.png`
- `apps/web/tests/screenshots/ui-redesign/vistas-abierto-390x844-light.png`

**Cambiadas por la fase 2:**
- `analitica-*` (12): la gráfica por hora pasa a `HourlyChart` (R19).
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
- `cierre-guiado-*` (6): el detalle de fondo, en tarjetas y con la nueva rejilla (R23, R24).
  - `apps/web/tests/screenshots/ui-redesign/cierre-guiado-1440-dark.png`
  - `apps/web/tests/screenshots/ui-redesign/cierre-guiado-1440-light.png`
  - `apps/web/tests/screenshots/ui-redesign/cierre-guiado-390-dark.png`
  - `apps/web/tests/screenshots/ui-redesign/cierre-guiado-390-light.png`
  - `apps/web/tests/screenshots/ui-redesign/cierre-guiado-768-dark.png`
  - `apps/web/tests/screenshots/ui-redesign/cierre-guiado-768-light.png`
- `detalle-sin-ubicacion-*` (4): detalle en tarjetas, con «Atender» primario (R24).
  - `apps/web/tests/screenshots/ui-redesign/detalle-sin-ubicacion-360x844-dark.png`
  - `apps/web/tests/screenshots/ui-redesign/detalle-sin-ubicacion-360x844-light.png`
  - `apps/web/tests/screenshots/ui-redesign/detalle-sin-ubicacion-390x844-dark.png`
  - `apps/web/tests/screenshots/ui-redesign/detalle-sin-ubicacion-390x844-light.png`
- `guardia-historico-*` (4): cola en filas etiquetadas y herramientas en dos filas (R20, R21), KPI en tarjetas (R17).
  - `apps/web/tests/screenshots/ui-redesign/guardia-historico-360x844-dark.png`
  - `apps/web/tests/screenshots/ui-redesign/guardia-historico-360x844-light.png`
  - `apps/web/tests/screenshots/ui-redesign/guardia-historico-390x844-dark.png`
  - `apps/web/tests/screenshots/ui-redesign/guardia-historico-390x844-light.png`
- `historico-*` (12): KPI en tarjetas (R17), cola en tabla o en filas etiquetadas (R20) y herramientas en dos filas (R21).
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
- `monitoreo-detalle-*` (12): rejilla por anchura con incidencia abierta (R23), cola compacta (R20–R22) y detalle en tarjetas (R24).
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
- Sueltos de `apps/web/tests/screenshots/` (10), reescritos como efecto lateral (fila «PNG sueltos» de la tabla «Tests que cambian»):
  - `apps/web/tests/screenshots/analitica-claro.png`
  - `apps/web/tests/screenshots/analitica-oscuro.png`
  - `apps/web/tests/screenshots/cierre-guiado-claro.png`
  - `apps/web/tests/screenshots/cierre-guiado-oscuro.png`
  - `apps/web/tests/screenshots/detalle-tive-live.png`
  - `apps/web/tests/screenshots/main-claro.png`
  - `apps/web/tests/screenshots/main-franja-oscuro.png`
  - `apps/web/tests/screenshots/main-oscuro.png`
  - `apps/web/tests/screenshots/main-sesion-claro.png`
  - `apps/web/tests/screenshots/main-sesion-oscuro.png`

**Ruido restaurado (no entra en el commit):**
- `muro-1024x768-dark`, `muro-390x844-light` y `muro-768x1024-dark`;
- `guardia-mapa-390x844-dark` y `guardia-mapa-390x844-light`;
- los sueltos `muro-oscuro` y `admin-auditoria-oscuro`.

Todos con `compare -metric AE` de 0 a 4 040 píxeles y sin cambio de tamaño. El muro y el mapa no son deterministas byte a byte, igual que en la fase 1. Los otros 86 PNG de la matriz (admin, login, muro, guardia-alertas/mapa/turno y similares) no cambian.

## Diferencias con la referencia
Revisadas en ambos temas a 360/390, 768, 1280, 1440 y 1920 px, comparando con
`specs/ui-dashboard-redesign/reference/referencia-humano.png`. Capturas abiertas:
- `monitoreo-resumen`: 1440 claro, 768 oscuro, 1280 claro y oscuro, 1920 oscuro;
- `monitoreo-detalle`: 1280 oscuro, 1440 claro, 768 claro, 360 oscuro y claro;
- `historico`: 1440 oscuro, 360 claro, 768 claro;
- `vistas-abierto-1024x768-light`.

**Coincide con la referencia:**
- tarjetas de KPI sueltas de radio 12: etiqueta apagada arriba, cifra grande debajo y una línea de contexto;
- tarjeta «Incidencias por hora» con título, subtítulo con el periodo y selector de periodo a la derecha;
- área monocroma con degradado hacia el fondo, trazo claro en oscuro y oscuro en claro;
- grafito neutro y la misma jerarquía de texto.

**Diferencias intencionadas (spec y respuestas humanas):**
- Seis KPI, no cuatro (Q3). Van en 3 × 2 de 1024 a 1440 px, en una fila de 6 a 1920 px y en 2 × 3 por debajo.
- Sin tendencias ni flechas (Q4). Solo «Fuera de meta» (insignia `--crit`) y «N sin atender».
- Una sola serie, «todas las incidencias», en vez de dos (Q5). El subtítulo dice que la gráfica no aplica los filtros de la cola.
- Periodos «Hoy · 7 días · 30 días» con 7 días por defecto. Usan el grupo segmentado del catálogo (R16), con botones separados, en lugar de los botones unidos con borde de la referencia.
- La gráfica solo aparece sin incidencia abierta (Q5). Con incidencia abierta, la cola compacta va a la izquierda del detalle (Q6(a)).
- Debajo va la «Cola de atención» en tabla, que la referencia no muestra.

**Diferencias de dibujo que quedan:**
- La referencia suaviza la curva (spline); aquí los segmentos son rectos. Con conteos enteros por hora, un spline inventaría valores entre horas.
- La referencia solo tiene rejilla horizontal y no muestra el eje Y. Aquí hay eje Y con conteos y también rejilla vertical, las dos en `--line` de 1 px.
- La referencia rotula fechas («Apr 2») y aquí se rotulan horas («04:00»). A 1920 px se ven medias horas («04:30»): son los ticks de uPlot sobre el rango de la serie.
- La gráfica no tiene tooltip; uPlot solo muestra el cursor. La referencia no muestra tooltip en la captura.

**Otros detalles observados en la fase 2:**
- En la tabla, de 1024 a 1440 px, los identificadores largos de «Rastreador» y «Envío» se parten por el guion en dos líneas (`TIVE-PRUEBA-` / `OMNISOURCE-0142`). No desbordan, y a 1920 px van en una línea. Si se prefiere una sola línea con puntos suspensivos, haría falta decidir qué se recorta.
- A 768 px, la cola de Monitoreo e Histórico mide menos de 46rem y va en filas etiquetadas. La tabla aparece desde 1024 px.

**Otros detalles observados (no son de la fase 2):**
- En la gráfica de «Lecturas» del detalle sigue la leyenda de uPlot «Time: -- · Temperatura (°C): --». Es la de #20, sin cambios; R25 pide no tocar su comportamiento.
- En las capturas de página completa de Guardia (`historico-360x800`, `guardia-historico-*`), la barra inferior fija sale a media página. Es un efecto de la captura de página completa, igual que en la fase 1.
- La captura `monitoreo-detalle-360x800` de la primera regeneración mostraba un hueco de 58 px sobre «Volver al listado». Lo corrige `566a330`, con la comprobación a 390 px en el test R23, y la captura comprometida ya no lo tiene.

## Decisiones de diseño
- **Gráfica compartida (R19).** `HourlyChart` la usan Monitoreo (alto por defecto, en `.chart-body` de 260 px) y Analítica (216 px). Analítica pierde su efecto uPlot propio y sus imports de uPlot, `MX_LABEL` y tema, que quedaron huérfanos. Los colores salen de `themeColor`; el degradado normaliza el color a través de `ctx.fillStyle`, sin literales de color.
- **Datos de la gráfica.** La pide un `LatestRequest` propio, así que las respuestas obsoletas se descartan. Una señal SSE con una petición en curso deja la recarga en cola (`chartQueued`) y no muestra «Cargando gráfica…»: el área no parpadea con cada alta. Solo un cambio de periodo o «Volver a cargar la gráfica» muestran el estado de carga.
- **Cola en tabla (R20).** Las columnas tienen mínimos proporcionales: `minmax(min(14rem,24%),2fr)` y similares. Así la misma rejilla cabe desde 46rem sin desbordar, y el encabezado y las filas comparten columnas con `subgrid`. El encabezado es `aria-hidden` y cada fila sigue siendo un único `a.q-row`, con una parada de tabulación (Q12(a)). Por debajo de 46rem de contenedor, las filas van etiquetadas (Q8(a)). Sale la meta «Tipo»: el título de la fila ya es el tipo.
- **Sin selección no se pintan Detalle ni Contexto (R23 y Q6).** El estado «Selecciona una incidencia…» de `ContextPanel` y su rama se borraron por huérfanos.
- **Rejilla con selección (R23).** `@media` solo en 1280 y 1920 px, que son anchos de ventana del spec:
  - por debajo de 1280 px, el detalle va solo;
  - de 1280 a 1919 px, la cola (320–380 px) va a la izquierda y el detalle y el contexto a la derecha;
  - desde 1920 px, tres columnas.

  Las consultas de 768, 1024 y 1440 px de #20 se retiraron. Dentro de cada región mandan las consultas de contenedor.
- **R22 en la tabla.** Con R23, la tabla nunca aparece con una incidencia abierta: la cola junto al detalle mide como mucho 380 px, menos de 46rem. El test marca a mano la primera fila (`aria-current`) a 1440 px para medir la misma regla en la rejilla, sola y combinada con el anillo de alta. El CSS de la marca de #21 no cambia.
- **Reservas de carga (R23/R34).** Ver «CLS». El hueco de la franja se limita a la presentación completa (`566a330`): en la vista de solo detalle (Guardia, ≤ 480 px) la cola no se carga y el hueco se quedaba para siempre.
- **Lecturas del detalle.** Un `ResizeObserver` llama a `setSize` y `.lect-chart` lleva `min-width: 0; overflow: hidden`. Sin esto, a 1440 px con letra de 20 px el lienzo de uPlot no encogía con la nueva rejilla, y `R5 (#25)` medía 14 px de desplazamiento horizontal.
- **Mapa (R24).** `isolation: isolate; z-index: 0` en `.map-leaf`. La comprobación con `elementFromPoint` pasaba también sin aislar, porque el `transform` del panel de Leaflet ya crea su propio contexto de apilamiento. Por eso el test exige además `isolation === 'isolate'`; sin la regla, ese punto falla.
- **Acciones del detalle (R24).** Usan las clases del catálogo de R16: «Atender» es `btn btn-primary` y «Consultar en Tive» y «Resolver» son `btn`. Se borraron los estilos locales `.resolve-btn` y `.attend-btn`. Solo queda `.attend-btn kbd { color: inherit }`, para que la tecla «A» herede el color del botón primario.

## Verificación de la entrega
```
./init.sh (completo, tras b86883f, con la trazabilidad y este reporte sin commitear) → exit 0 (8 min 42 s)
✅ Dependencias instaladas · ✅ Archivos del harness presentes · ✅ feature_list.json válido
⚠️  Feature en progreso: ui-dashboard-redesign
✅ Tests pasados (515 s):
   apps/api test               479/479
   apps/web test (node:test)    95/95
   apps/web test (playwright)  223 passed (7.6m)
   tooling                      54/54
   apps/web test:integration     0/0
   apps/api test:integration   204/204
   tooling (integración)         4/4
✅ Lint sin errores · ✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.  Features: 22/25 completadas | 0 pendientes
```

Ejecución anterior de `./init.sh` (tras `566a330`, exit 1): los unitarios, la integración, el lint y el typecheck pasaron. En Playwright, 220 tests pasaron, 2 fallaron y 1 no corrió. Los 2 fallos fueron `EADDRINUSE` en `beforeAll`, a los 0 ms:
- `ops-readonly.spec.ts` «read_only muestra «Solo lectura»…», en el puerto 47242;
- `r10-live.spec.ts` «una incidencia nueva aparece en la lista sin navegar», en el puerto 47216.

Repetidos solos esos dos specs: 3/3. La ejecución completa siguiente es la de arriba, con exit 0.

Otras comprobaciones:
- Playwright pasa de 209 tests en la línea base a 223: son los 14 tests nuevos de R17–R24 y R37.
- `svelte-check`: 402 archivos, 0 errores y 0 avisos (uno más que en la línea base: `HourlyChart.svelte`).
- `graphify update .` lo lanza el hook de cada commit.

## Notas para el reviewer
- **`ui-theme.spec.ts` en rojo entre `e85e2b9` y `727ff1d`.** R20 quitó el último `.panel` de `/`, y el test de tokens lo leía. El cambio de selector (`.panel` → `.card`, misma expectativa de 12 px) entró en el commit de R23. Ningún otro commit intermedio deja tests en rojo.
- **`EADDRINUSE`.** En la ejecución completa del e2e tras R24 (221 tests), `ui-a11y.spec.ts` «Main oscuro» falló en `beforeAll` con `EADDRINUSE` (puerto 47238): 215 pasaron, 1 falló y 5 no corrieron. Repetido solo `ui-a11y.spec.ts`: 6/6.
- **R37, primera ejecución.** Con los 16 estados nuevos sin generar, el test de la carpeta falló (`Expected -16`) antes de que corrieran los generadores, que van después en el mismo archivo. Tras generarlos (40 pasaron, 1 falló), repetido solo ese test: 1/1.
- **Ruido de capturas.** Entre dos ejecuciones sin cambios de código se reescriben estos PNG:
  - `muro-*` y `guardia-mapa-390x844-*`;
  - los sueltos `main-*`, `analitica-*`, `detalle-tive-live` y `admin-auditoria-oscuro`;
  - una vez, `vistas-abierto-1024x768-light`, con 0,02 píxeles de AE.

  Casi todos difieren en menos de 300 píxeles de AE. El caso grande es `main-sesion-claro` (46 078), donde la tesela de prueba del mapa llega o no antes de la captura. Comparados con `compare -metric AE` contra `HEAD` y restaurados con `git checkout --`. Tras la última ejecución de `./init.sh`, el árbol de capturas es el de `b86883f`.
- **Analítica en las capturas.** Sus 12 PNG cambian porque ya usa `HourlyChart` (R19): tiene el mismo eje, la misma rejilla y el mismo degradado que Monitoreo. El resto de Analítica es de la fase 3 (R26).
- **Sin cambios en la API ni en la lógica.** Están vacíos:
  - `git diff --stat 923785e..HEAD -- apps/api packages apps/web/src/lib`;
  - `git diff --name-only 923785e..HEAD -- feature_list.json STATUS.md progress/current.md`.
- **R25.** Ningún archivo de «Tests que siguen igual» tiene diff en la rama. Sus suites pasan dentro del e2e completo de `./init.sh`. *(Tras la revisión, `audit-tive-live.spec.ts` sí cambia: ver H13 en «Correcciones tras la revisión».)*

## Correcciones tras la revisión

Revisión: `progress/review_ui-dashboard-redesign-fase-2.md` (`b59dde3`, `changes_requested`). Todo se corrige en la fase 2,
en la misma rama. Cada commit lleva su fila de `traceability.md` al día.

| H | Commit | Test |
|---|---|---|
| H1 | `39c3988` fix(ui-dashboard-redesign): queue table keeps age and severity whole from 46rem at 16 and 20 px (R20) | `R20 (#25): la antigüedad y los demás datos de la tabla se leen enteros desde 46rem, con letra de 16 y de 20 px y edades de horas` |
| H2 (y H11) | `9b590c5` fix(ui-dashboard-redesign): KPI placeholders mirror the loaded cards and the badge position no longer depends on the font (R17,R34) | `R34 (#25): la reserva de los KPI mide lo mismo que los KPI cargados de 390 a 1920 px, con letra de 16 y de 20 px` |
| H3 | `0563b1d` fix(ui-dashboard-redesign): J/K scroll the open queue row into view beside the detail (R23) | `R23 (#25): J y K mantienen a la vista la fila abierta de la cola junto al detalle, a 1280 × 720 px` |
| H4 | `61132b4` fix(ui-dashboard-redesign): readings chart takes the card width at 320 px, without a 280 px minimum (R33) | `R33 (#25): la gráfica de lecturas del detalle cabe en su tarjeta a 320 px y no recorta las lecturas más recientes` |
| H5, H8 y H14 | `aeee9ab` fix(ui-dashboard-redesign): hourly chart titles its y axis and ticks whole hours, without the unused hour formatter (R19) | `R19 (#25): el eje y se titula «Incidencias» y el eje x marca horas enteras, en Monitoreo y en Analítica de 1024 a 1920 px` |
| H6 | Sin commit: documentado abajo | — |
| H7 | `fb4e3fd` style(ui-dashboard-redesign): drop the orphaned .resolve-btn selector from the reduced-motion block (R24) | — (selector sin marcado) |
| H9 | Este reporte (RD5 del reviewer, abajo) | — |
| H10 | Nada que hacer: ya estaba declarado | — |
| H11 | `9b590c5` (fila R34 de `traceability.md`) | — |
| H12 | `f7fd8a9` fix(ui-dashboard-redesign): queue card clips with a 4 px margin so the row focus ring shows whole (R32); `b0f58cd` test(ui-dashboard-redesign): focus ring clip check type-checks under tsc (R32) | `R32 (#25): el contorno de foco de las filas de la cola se ve entero, sin recortes de la tarjeta, a 390, 1280 y 1440 px` |
| H13 | `d617a37` test(ui-dashboard-redesign): detalle-tive-live waits for the local map tiles before its capture (R37) | `audit-tive-live.spec.ts::R13: axe en auditoría y detalle, capturas admin-auditoria y detalle-tive-live` (esperas nuevas, mismas expectativas) |
| Capturas | `33c774a` test(web): capturas de la fase 2 corregidas (#25, TIV-25) | — |

Todos los tests nuevos se vieron en rojo antes del arreglo:
- **H1:** a 820 px con 16 px, «hace 32 h 18 m» perdía 45 px y «Relevante», 8 px.
- **H2:** reserva → cargado, en px:
  - 16 px: 390 364 → 366; 768, 1024 y 1280 288 → 316; 1920 136 → 164;
  - 20 px: 390 451 → 427; 768 451 → 402; 1024, 1280 y 1440 356 → 358; 1920 170 → 212,5.
- **H3:** tras J, la fila marcada quedaba fuera de la ventana. Con `scrollIntoView` anulado, ocupa de y 793 a 913 en una ventana de 720 px. Con el arreglo, la página baja 193 px y la fila queda en 600–720.
- **H4:** «gráfica 280 px en una tarjeta de 246 px».
- **H5 y H14:** en Monitoreo a 1920 px, marcas 04:30…11:30; sin título del eje y en Monitoreo y Analítica a 1024, 1440 y 1920 px.
- **H12:** `.col-queue (hidden)` recortaba los lados izquierdo y derecho del contorno, a 1440, 390 y 1280 px.

### H1 — Tabla de la cola
R20 fija «46rem» como umbral normativo, así que no lo subí: reequilibré las columnas.
- Los mínimos de design.md suman 58rem.
- Severidad y Antigüedad toman el ancho de su contenido (`max-content`), y Estado el de su píldora más ancha (`minmax(min-content, 1.5fr)`).
- Incidencia, Rastreador y Envío reparten el resto 2:1:1 (`minmax(0, fr)`).
- Los identificadores largos se ajustan en varias líneas, como permite R33 («TIVE-PRUEBA-OMNISOURCE-0142» ocupa 2 o 3 líneas). No hay desplazamiento horizontal.

El test recorre de 820 a 1440 px con 16 px y de 1024 a 1920 px con 20 px. Usa edades de 32 h 18 m y 47 h 59 m: el texto más largo posible es «hace 47 h 59 m».

**Para el leader:** design.md:237 dice que entre 768 y 1023 px «el contenedor mide < 46rem». Sin barra lateral, el contenedor llega a 46rem hacia los 805 px, y desde ahí sale la tabla, como manda R20. No toqué design.md.

### H2 — Reserva de los KPI
Mientras cargan, la tira pinta las mismas seis tarjetas que al cargar:
- la cifra es «…» en `--muted`, sin `data-testid="kpi-valor"`, para que los tests sigan esperando a los datos reales;
- las líneas de contexto («N sin atender», «Fuera de meta», «meta [X min]») ocupan su sitio con `visibility: hidden`;
- «Cargando KPIs…» sigue visible en la primera tarjeta y en un texto solo para lectores de pantalla, y la rejilla de espera va con `aria-hidden`.

Así la reserva mide lo mismo que la carga en cualquier ancho y tamaño de letra. La tarjeta «Más antigua sin atender» también reserva la insignia y la meta cuando no aplican (sin meta, `null` o `overTarget` falso). El alto de la tira ya no depende de los datos: tampoco se mueve la cola cuando una señal SSE cambia la más antigua. El coste es un hueco de una línea (26 px) en esa tarjeta cuando la API no da meta: `main-sesion-*` y `detalle-tive-live` crecen 26 px.

Con la reserva ya copiada, el CLS mostró una segunda causa. A 1280 px, «Fuera de meta» iba junto a la cifra o debajo según el `flex-wrap`, y eso cambiaba cuando Inter sustituía a la fuente de reserva. La tira pasaba de 288 a 316 px y la cola bajaba 28 px: CLS de 0,106 a 0,107 en 9 de 10 cargas de `/history`. El reviewer había medido 0,103 en 1 de 10 con el código anterior a H2. Ahora la insignia va arriba a la derecha solo si la tarjeta mide 18rem o más: es una consulta de contenedor en rem, que no depende de las métricas de la fuente. Los contenedores tienen nombre (`kpis`, `kpi-card`) para que la tarjeta no responda a las consultas de la tira.

CLS con mi sonda (fixture, tema oscuro, movimiento reducido; peor carga). La primera columna es la reserva copiada con la insignia aún en `flex-wrap`, con 10 cargas; la segunda, el commit `9b590c5`, con 8:

| Pantalla | Reserva copiada, insignia con `flex-wrap` | `9b590c5` |
|---|---|---|
| 1280 `/history` | 0,107 | 0,038 |
| 1280 `/` | 0,125 | 0,015 |
| 1920 `/history` | 0,020 | 0,020 |
| 1440 `/history` | — | 0,033 |
| 1024 `/history` | — | 0,053 |
| 768 `/history` | — | 0,060 |
| 390 `/history` | — | 0,032 |

A 768 y 1024 px lo que queda es el pie de la cola (`.q-foot`) al llegar las filas y la barra de herramientas de la cabecera, no los KPI.

### H3 — J/K con la cola junto al detalle
El mensaje de `0563b1d` dice que la fila «terminaba» en y = 793: en realidad ese es su borde superior (ver la medición de arriba). `onKeydown` anota la fila que abre J o K. Cuando el detalle la marca (`aria-current="page"`), un `$effect` llama a `scrollIntoView({ block: 'nearest', inline: 'nearest' })`, con `behavior: 'instant'` si hay movimiento reducido y `'smooth'` si no. La lógica de los atajos no cambia.

### H4 — Gráfica de lecturas a 320 px
La gráfica toma el ancho de su tarjeta. Solo usa 280 px mientras la tarjeta aún no tiene ancho (`clientWidth` 0). El `ResizeObserver` la sigue ajustando.

### H5, H8 y H14 — `HourlyChart`
- El eje y lleva el título «Incidencias», con la fuente de 12 px de los ejes (`labelSize: 20`), en Analítica y en Monitoreo. La leyenda sigue fuera, como dice design.md.
- El eje x solo usa pasos de horas enteras y días: 1, 2, 3, 4, 6 y 12 h, y 1, 2, 3, 7 y 14 d. Con 30 días sigue habiendo marcas a cualquier ancho.
- La gráfica deja en `data-x-ticks` las etiquetas que dibujó, como ya dejaba `data-drawn-theme`, para que el test las lea.
- Se quitó el formateador `value` de la serie de horas y su import de `formatMxDateTime`.

### H6 — Franja de la incidencia fuera de la cola (documentado, sin cambio)
La franja «Incidencia seleccionada» es la de #19 R3 (`prototype-extras-console.spec.ts`). Se construye con la fila de la cola (`selectedItem()`). Mientras la cola carga no se sabe si la incidencia abierta estará en ella, y el hueco de 2.625rem apuesta a que sí, que es el caso normal. Si no está (simulación con otra vista, cerrada o enlace directo), el hueco se retira y el detalle sube 58 px.

Las dos salidas no son baratas:
- **Mantener el hueco siempre que no haya franja:** deja una banda vacía permanente sobre el detalle.
- **Alimentar la franja con los datos del detalle:** es un flujo nuevo de Detail a Console y cambia el comportamiento de #19 R3 para incidencias fuera de la cola.

El reviewer midió CLS 0,059 a 1440 px: por debajo de 0,10, y no es una de las pantallas que mide R34. Lo dejo como está.

### H9 — RD5, medición del reviewer
Copiada de `progress/review_ui-dashboard-redesign-fase-2.md` (§ R35, «RD5, medición del reviewer»). No hice peticiones a la API del humano. El reviewer hizo 5 `GET` de cada periodo a la API local (puerto 3000, público, sin sesión, solo lectura):
- `period=30d`: de 8,2 a 10,0 ms y 56 KB;
- `period=7d`: de 6,3 a 14,5 ms y 16 KB.

### H12 — Contorno de foco de la fila
`.col-queue` pasa de `overflow: hidden` a `overflow: clip` con `overflow-clip-margin: 4px`: 2 px de separación más 2 px de contorno. Sigue recortando su contenido, y el contorno se ve entero aunque sobresalga 3 px del borde de la tarjeta. Las filas van a sangre, así que un contorno interior habría cambiado el `outline-offset: 2px` que comprueba `console-triage-fixes.spec.ts` (R16). El pie cierra siempre la tarjeta, así que ninguna fila llega a sus esquinas redondeadas. `clip` no crea contenedor de desplazamiento, y en `Console.svelte` no hay `position: sticky` que dependa de él.

### H13 — `detalle-tive-live.png`
`audit-tive-live.spec.ts` está en «Tests que siguen igual». El cambio:
- vuelve a instalar las teselas locales tras `unrouteAll`, que también quitaba las de `stable()`; sin ellas los mapas pedían `tile.openstreetmap.org`, una petición externa;
- antes de la captura, espera a que desaparezca «Cargando mapa…», a una tesela cargada con opacidad 1 en cada mapa y a que no quede ninguna cargando.

Ninguna expectativa cambia. En dos ejecuciones seguidas, las capturas solo difieren en 69 píxeles: las horas de reloj real de la incidencia que siembra la base de prueba.

### Capturas
`33c774a` cambia 35 PNG. El mensaje del commit dice 34 por error: Analítica son 14, no 12.
- **Analítica (12 de la matriz y los 2 sueltos) y Monitoreo resumen (10):** título del eje y y marcas de horas enteras.
- **Monitoreo resumen, Histórico a 1024, 1440 y 1920 px (6) y «Vistas» abierto a 1024 px (2):** tabla reequilibrada. Los identificadores largos se ajustan en 2 o 3 líneas, y la tabla crece de 8 a 19 px.
- **`main-sesion-*` (2) y `detalle-tive-live`:** la línea de meta reservada (+26 px). `detalle-tive-live` también sale con el mapa pintado.

Restauré con `git checkout --` el ruido de mapa y de reloj, sin relación con el código:
- `muro-*` y `guardia-mapa-*`;
- `main-claro`, `main-oscuro` y `main-franja-oscuro`;
- `admin-auditoria-oscuro`.

Solo los di por ruido después de ver dónde estaban sus píxeles: pulso del pin, teselas y segundos del reloj.

### `./init.sh`
**Ejecución 1 (tras `33c774a`, exit 1).**
- Tests: api 479, web unitarios 95, Playwright 229 pasaron (7,6 min), tooling 54, integración api 204, integración tooling 4. Todos en 511 s.
- Lint: sin errores.
- Typecheck: falló `tsc --noEmit -p .` en `apps/web/tests/ui-dashboard-redesign.spec.ts:1941`, el test de H12. Un `concat` entre dos tuplas `as const` de literales distintos daba «No overload matches this call». Mi `svelte-check` no cubre `tests/`, por eso no lo vi antes.
- Sin `EADDRINUSE` ni fallos de `postgres-reconciliation-lock`.

Lo corregí en `b0f58cd` y comprobé `tsc --noEmit -p .` (exit 0) y el test (1/1).

**Ejecución 2 (tras `b0f58cd`, exit 0):**

```
apps/api test: ℹ tests 479 · fail 0
apps/web test: ℹ tests 95 · fail 0
apps/web test:   229 passed (7.7m)
tooling: ℹ tests 54 · fail 0
apps/api test:integration: ℹ tests 204 · fail 0
tooling integración: ℹ tests 4 · fail 0
✅ Tests pasados (521 s)
✅ Lint sin errores · ✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.  Features: 22/25 completadas | 0 pendientes
```

No hubo intermitencias en ninguna de las dos ejecuciones. Playwright pasa de 223 a 229 tests: son los 6 tests nuevos de esta corrección (R20, R34, R23, R33, R19 y R32).

Las dos ejecuciones reescribieron capturas. Las comparé con `compare -metric AE` contra `HEAD` y vi dónde estaban sus píxeles antes de restaurarlas:
- **Reloj real:** `analitica-*`, `main-claro`, `main-franja-oscuro`, `detalle-tive-live` (93 y 244 px, solo dígitos de hora) y `admin-auditoria-oscuro`.
- **Mapa:** `muro-*`, `guardia-mapa-*` y `main-oscuro`. En la ejecución 2, también `main-sesion-oscuro`: 46 548 px en el bloque del mapa, el mismo caso grande que `main-sesion-claro` en la fase 2.

Tras restaurarlas, el árbol de capturas es el de `33c774a`.

Otras comprobaciones:
- `svelte-check`: 402 archivos, 0 errores y 0 avisos.
- La rama sigue sin cambios en `apps/api`, `packages/` y `apps/web/src/lib`, ni en `feature_list.json`, `STATUS.md` o `progress/current.md`.
- No hice peticiones a Tive, a la API del humano ni a servicios externos. Mis sondas usan el `dist` y la fixture en el puerto 57399.
- `graphify update .` lo lanza el hook de cada commit.
