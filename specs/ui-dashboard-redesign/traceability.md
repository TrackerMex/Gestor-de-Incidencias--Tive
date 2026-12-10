---
feature: "ui-dashboard-redesign"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[ui-dashboard-redesign]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R1 (#25): tokens del tema oscuro y sin colores literales`; `ops-readonly.spec.ts` (`--muted` nuevo) | `9a62ac1` feat(ui-dashboard-redesign): graphite dark and light tokens with measured contrast (R1,R2,R3) |
| R2 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R2 (#25): tokens del tema claro y respuesta al puntero` | `9a62ac1` feat(ui-dashboard-redesign): graphite dark and light tokens with measured contrast (R1,R2,R3) |
| R3 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R3 (#25): contraste de los pares de token en ambos temas`; `apps/web/tests/ui-dashboard-redesign.spec.ts::R3 (#25): la gráfica de lecturas sigue al tema con contraste de 3:1 frente a la tarjeta` | `9a62ac1` feat(ui-dashboard-redesign): graphite dark and light tokens with measured contrast (R1,R2,R3); feat(ui-dashboard-redesign): readings chart redraws with the theme tokens (R3) (H1 de la revisión) |
| R4 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R4 (#25): severidad y atención con nombre visible y aspecto único` | `2d5bdad` feat(ui-dashboard-redesign): one severity label and attention pills with icons (R4) |
| R5 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R5 (#25): familias locales, escala tipográfica y tamaño de letra del usuario`; `ui-theme.spec.ts` (fuentes y KPI 28 px) | `62bb556` build(ui-dashboard-redesign): add @fontsource/inter 5.3.1 to the web app (R5); `1f2231c` feat(ui-dashboard-redesign): Inter and Plex Mono with a rem type scale (R5); feat(ui-dashboard-redesign): wall figures step down the type scale where 56 px does not fit (R5,R33) (H2 de la revisión) |
| R6 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R6 (#25): radios por tipo, radios admitidos, movimiento reducido y objetivos de 44 px`; `ui-theme.spec.ts` (radios 7/12/7) | `aa07526` feat(ui-dashboard-redesign): radius, spacing and motion tokens without geometry animation (R6) |
| R7 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R7 (#25): barra lateral a 1280, 1440 y 1920 px`; `apps/web/tests/ui-dashboard-redesign.spec.ts::R7 (#25): la marca cabe en la barra lateral sin tocar su borde` | `276a7a8` feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7,…,R15); feat(ui-dashboard-redesign): brand title fits the 232 px sidebar (R7) (H10 de la revisión) |
| R8 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R8 (#25): una sola navegación «Vistas» por rol, con iconos, vista activa y destinos`; `ui-paginas.spec.ts` (enlace en el `banner`, pie sin enlaces) | `276a7a8` feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7,…,R15) |
| R9 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R9 (#25): bloque de sesión según el ancho y el estado` | `276a7a8` feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7,…,R15) |
| R10 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R10 (#25): cabecera de sección con un solo h1 y las herramientas en orden` | `276a7a8` feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7,…,R15) |
| R11 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R11 (#25): panel «Vistas» por debajo de 1280 px` | `276a7a8` feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7,…,R15) |
| R12 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R12 (#25): barra superior y cabecera de sección en 168 px como mucho` | `276a7a8` feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7,…,R15) |
| R13 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R13 (#25): panel principal y márgenes iguales del contenido` | `276a7a8` feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7,…,R15); style(ui-dashboard-redesign): drop the empty media block left in Console (R13) (H7 de la revisión) |
| R14 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R14 (#25): pie sin navegación, con el estado y los atajos`; `ui-paginas.spec.ts` (enlace en el `banner`, pie sin enlaces) | `276a7a8` feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7,…,R15) |
| R15 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R15 (#25): Login sin barra lateral ni cabecera de sección` | `276a7a8` feat(ui-dashboard-redesign): sidebar shell, one Vistas nav, section header and login without shell (R7,…,R15) |
| R16 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R16 (#25): seleccionado común, foco visible, grupos separados y webhook sin caja` | `49c1667` feat(ui-dashboard-redesign): shared control catalog with one selected state (R16) |
| R17 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R17 (#25): seis tarjetas de KPI con su contexto y filas sin huérfanas a 390, 1024, 1440 y 1920 px`; `ui-console.spec.ts` (R1, 28 px); `console-triage-fixes.spec.ts` (R3, `.kpi-valor` y `.kpi-meta`) | feat(ui-dashboard-redesign): KPI cards on a 2/3/6 container grid with the Fuera de meta badge (R17) |
| R18 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R18 (#25): sin tendencias en las tarjetas de KPI de Monitoreo, Histórico, Analítica y Modo muro` (falla al insertar «+12.5%» a mano en una tarjeta) | test(ui-dashboard-redesign): guard against trend badges on KPI cards (R18) |
| R19 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R19 (#25): «Incidencias por hora» entre los KPIs y la cola, con periodo, tabla, tema y ancho`; `apps/web/tests/ui-dashboard-redesign.spec.ts::R19 (#25): estados de la gráfica en el mismo alto, con «Volver a cargar la gráfica»`; `apps/web/tests/ui-dashboard-redesign.spec.ts::R19 (#25): la gráfica descarta respuestas obsoletas y vuelve a pedir la serie con cada señal SSE`; `analytics.spec.ts` sin cambios | feat(ui-dashboard-redesign): hourly incidents chart in Monitoreo shared with Analítica (R19,R35) |
| R20 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R20 (#25): la cola en tabla a 1440 px, alineada con sus encabezados, con sus datos y una parada por fila`; `apps/web/tests/ui-dashboard-redesign.spec.ts::R20 (#25): filas etiquetadas sin desbordes a 390 px (Histórico de Guardia) y a 1440 px con selección`; `ui-console.spec.ts` («R1: KPIs, gráfica y cola en escritorio», según «Tests que cambian»); `r7-list.spec.ts`, `r12-keyboard.spec.ts` y `dashboard-filters.spec.ts` sin cambios | feat(ui-dashboard-redesign): queue as a subgrid table with labeled rows below 46rem (R20) |
| R21 | pendiente (fase 2) | pendiente (fase 2) |
| R22 | pendiente (fase 2) | pendiente (fase 2) |
| R23 | pendiente (fase 2) | pendiente (fase 2) |
| R24 | pendiente (fase 2) | pendiente (fase 2) |
| R25 | pendiente (fase 2) | pendiente (fase 2) |
| R26 | pendiente (fase 3) | pendiente (fase 3) |
| R27 | pendiente (fase 3) | pendiente (fase 3) |
| R28 | pendiente (fase 3) | pendiente (fase 3) |
| R29 | pendiente (fase 3) | pendiente (fase 3) |
| R30 | pendiente (fase 3) | pendiente (fase 3) |
| R31 | pendiente (fase 3) | pendiente (fase 3) |
| R32 | Fase 1: `apps/web/tests/ui-dashboard-redesign.spec.ts::R32 (#25): landmarks únicos y orden de tabulación igual al visual a 1440 y 390 px`; axe en cada estado de `ui-redesign-a.spec.ts` y `ui-redesign-b.spec.ts`. Fases 2 y 3: pendiente | Fase 1: `694ef43` feat(ui-dashboard-redesign): landmarks, 320 px reflow, load stability and API guard (R32,R33,R34,R35). Fases 2 y 3: pendiente |
| R33 | Fase 1: `apps/web/tests/ui-dashboard-redesign.spec.ts::R33 (#25): sin desplazamiento horizontal a 320 px en Monitoreo e Histórico`; `apps/web/tests/ui-dashboard-redesign.spec.ts::R33 (#25): la cifra del muro no se parte ni se recorta a 360, 390 y 768 px, va en la escala y mide 56 px a 1920`; `apps/web/tests/ui-dashboard-redesign.spec.ts::R33 (#25): el catálogo de Administración no parte «Editar» ni los tipos de alerta a 1440 y 1024 px`; desbordes en cada estado de la matriz. Fases 2 y 3: pendiente | Fase 1: `694ef43` feat(ui-dashboard-redesign): landmarks, 320 px reflow, load stability and API guard (R32,R33,R34,R35); feat(ui-dashboard-redesign): wall figures stay whole, 56 px where they fit (R33) (H2 de la revisión); feat(ui-dashboard-redesign): admin catalog keeps alert types and Editar whole (R33) (H3 de la revisión); feat(ui-dashboard-redesign): wall figures step down the type scale where 56 px does not fit (R5,R33) (H2 de la revisión). Fases 2 y 3: pendiente |
| R34 | Fase 1: `apps/web/tests/ui-dashboard-redesign.spec.ts::R34 (#25): CLS ≤ 0,10 en la carga a 390 y 1440 px, salvo 6 pantallas acotadas hasta R17, R21 y R26` (cota: peor valor medido en la fase 1 + 0,03). Fases 2 y 3: pendiente | Fase 1: `694ef43` feat(ui-dashboard-redesign): landmarks, 320 px reflow, load stability and API guard (R32,R33,R34,R35); test(ui-dashboard-redesign): CLS bounds from the phase 1 worst plus noise (R34) (H4 de la revisión); test(ui-dashboard-redesign): six CLS bounds from the phase 1 worst without the font gate (R34) (H4 de la revisión). Fases 2 y 3: pendiente |
| R35 | Fase 1: `apps/web/tests/ui-dashboard-redesign.spec.ts::R35 (#25): Monitoreo pide las mismas rutas de la API que en #20, más /api/analytics`; `git diff --name-only main...HEAD -- apps/api` vacío. Fase 2: el mismo test exige `/api/analytics` en Monitoreo y su ausencia en el detalle. Fase 3: pendiente | Fase 1: `694ef43` feat(ui-dashboard-redesign): landmarks, 320 px reflow, load stability and API guard (R32,R33,R34,R35). Fase 2: feat(ui-dashboard-redesign): hourly incidents chart in Monitoreo shared with Analítica (R19,R35). Fase 3: pendiente |
| R36 | `apps/web/tests/ui-dashboard-redesign.spec.ts::R36 (#25): ningún test lee el CSSOM`; `ui-theme.spec.ts` (tokens con estilos computados) | `601bdd8` test(ui-dashboard-redesign): ui-theme token test without CSSOM (R36) |
| R37 | Fase 1: `apps/web/tests/ui-redesign-b.spec.ts::R37 (#25): la carpeta de capturas coincide con la matriz` (16 estados nuevos pendientes hasta la fase 2); generadores `ui-redesign-a.spec.ts` y `ui-redesign-b.spec.ts`. Fases 2 y 3: pendiente | Fase 1: `0c829a6` test(ui-dashboard-redesign): versioned part B generator and #20 baseline (R37); `0067b4d` test(web): capturas de la fase 1 (#25, TIV-25). Fases 2 y 3: pendiente |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(ui-dashboard-redesign): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).

La feature se entrega en tres fases (ver [[design]]). Las filas de R32–R37 se completan en cada fase
y quedan cerradas en la fase 3. La aprobación humana de las capturas de cada fase se registra en
`progress/impl_ui-dashboard-redesign.md`, no en esta tabla.
