---
feature: "ui-dashboard-redesign"
status: approved     # draft | approved
tags: [harness, spec]
---

# Requisitos — [[ui-dashboard-redesign]]

> Feature #25 · TIV-25 · prioridad P1. Rediseño de toda la app web con la estructura del dashboard de referencia: barra lateral, cabecera de sección, tarjetas de indicadores, gráfica y tabla. Las referencias están en [reference/](reference/): la captura del humano (`referencia-humano.png`) y el diseño ya hecho (`dashboard-design.dc.html`, publicado en https://claude.ai/artifact/AnfAzrY4DDw4cJhzyuVAt4).
> **Sustituye el aspecto aprobado en [#20](../ui-redesign/design.md).** Las specs anteriores (#9–#24) siguen siendo el contrato funcional. No cambia la API ni la lógica.
> Notación EARS. Cada requisito tiene un id único R<n>, inmutable una vez aprobado. Ver [[design]] para los tokens, la estructura, el mapeo por pantalla, las fases y los riesgos, y [[../../docs/architecture|architecture]] para las reglas de capas.
> Los tests nombran el R-id con el número de la feature: `R1 (#25): …`.
> Los valores de color, tamaño y radio de los requisitos se dan con la raíz a 16 px, el tamaño de letra predeterminado del navegador.

## Decisiones del humano (2026-12-09), vinculantes

1. **Alcance:** toda la app. Monitoreo (con el detalle), Histórico, Analítica, Guardia móvil, Modo muro, Administración y Login.
2. **Color:** base grafito del diseño. Se conservan los colores de severidad y de estado de #20, con su contraste.
3. **Temas:** oscuro según el diseño y una variante clara equivalente. Se mantiene el selector de tema actual.
4. **Orden:** se implementa después de cerrar #24 `tive-location-mapping` y antes de #22 `design-system`. La fase 0 de #22 tomará sus referencias sobre el aspecto de #25; su spec necesitará un ajuste aprobado por el humano ([Ajustes que necesitará la spec de #22](design.md#ajustes-que-necesitará-la-spec-de-22)).

## Correspondencia con los criterios de aceptación

| Criterio (`feature_list.json`) | Requisitos |
|---|---|
| Todas las pantallas usan la nueva estructura: barra lateral con las secciones, cabecera con el título de la sección y sus acciones, y contenido en tarjetas | R7–R15, R26–R31 |
| Monitoreo muestra los KPIs en tarjetas, una gráfica y la cola en tabla, sin perder ninguna función (filtros, detalle, atajos, tiempo real, sonido) | R17–R25 |
| Base grafito con colores de severidad y estado que se distinguen también por texto o icono y cumplen el contraste de #20 | R1, R3, R4, R29 |
| Tema oscuro y claro con el selector actual | R1, R2 |
| Se mantienen la accesibilidad y el responsive de #20 (teclado, foco, objetivos táctiles, tamaño de letra del usuario, movimiento reducido, móvil) | R5, R6, R11–R13, R16, R32–R34 |
| Sin cambios en la API ni en la lógica; e2e, unitarios, lint y typecheck en verde | R25, R35, R36 |
| Capturas nuevas de cada pantalla aprobadas por el humano | R37 |

## Precondiciones

- **#24 `tive-location-mapping` cerrada (`done`) y fusionada en `main`.** #24 cambia la tarjeta «Ubicación» del detalle (R16 de #24) y la búsqueda por dirección. #25 parte de ese código y lo conserva (R24, R25).
- **#21 `console-triage-fixes` y #23 `alias-and-format` en `done`.** Ya lo están. #25 conserva la marca de selección de #21 (R22) y usa el alias `@/` y Oxfmt de #23 (R35).
- **#22 `design-system` sin empezar.** Sigue en `spec_ready` y no pasa a `in_progress` hasta que #25 esté en `done` y el humano apruebe el ajuste de su spec.
- **Spec aprobada y preguntas respondidas.** Con la pregunta 1 en la opción recomendada, el humano autoriza también la dependencia nueva `@fontsource/inter` (licencia OFL-1.1).
- **Una sola feature en progreso.** La rama es `TIV-25-ui-dashboard-redesign`, creada desde `main` después de fusionar #24.
- **Entrega por fases** (fase 1 → 2 → 3). Cada fase es un PR con su revisión y con la aprobación humana de sus capturas (R37). La feature sigue `in_progress` hasta cerrar la fase 3.

## Términos

- **Pantalla con shell:** todas las rutas salvo Modo muro (`/muro`, `/wall`) y Login (`/login`).
- **Barra lateral:** la cabecera global de la app (landmark `banner`): marca, navegación «Vistas» y bloque de sesión. Se presenta en vertical a ≥ 1280 px y como barra superior con panel desplegable a < 1280 px.
- **Cabecera de sección:** la franja superior del área principal, con el `h1` de la sección y las herramientas globales.
- **Contenedor de la cola:** el ancho disponible para la región «Lista de incidencias». Decide si la cola es tabla o filas etiquetadas (R20).
- **Filas etiquetadas:** cada fila de una tabla presentada como bloque, con la etiqueta visible de cada dato. Es el patrón `.adaptive-table` de #20.
- **Matriz de capturas:** los estados, anchos y temas de [Matriz de capturas](design.md#matriz-de-capturas).
- **Tabla de contraste:** los pares de token de [Contraste medido](design.md#contraste-medido).
- **Ancho de referencia:** 360, 390, 768, 1024, 1280, 1440 y 1920 px.

## Requisitos funcionales

### Fase 1 — Tokens y estructura

#### Tokens y temas

- **R1**: WHEN se presenta cualquier pantalla con el tema oscuro, THE SYSTEM SHALL resolver cada token de color al valor oscuro de [Tokens de color](design.md#tokens-de-color), definido una sola vez en `apps/web/src/app.css`.
  - **Nombres:**
    - se conservan todos los actuales, con su papel: `--bg`, `--panel`, `--panel2`, `--hover`, `--line`, `--line2`, `--text`, `--muted`, `--accent`, `--on-accent`, `--selected`, `--focus`, `--crit`, `--crit-bg`, `--rel`, `--rel-bg`, `--ord`, `--ord-bg`, `--ok`, `--ok-bg`, `--invalid-border`, `--map`, `--road` y `--road2`;
    - se añaden los de [[design]]: `--content`, `--outline`, `--subtle`, `--count-bg`, `--chart-line`, `--chart-fill`, `--pin-halo` y `--backdrop`.
  - **Severidad, estado e inválido:** conservan los valores de #20 (decisión 2).
  - **Gráficas, pines y fondo de los diálogos:** leen sus colores de estos tokens. No llevan literales de color en `.svelte` ni en `.ts`.
  - **Verificación:** e2e `R1 (#25)`.
    - Lee cada token con `getComputedStyle(document.documentElement)` en tema oscuro y lo compara con la tabla de [[design]].
    - En `apps/web/src/**/*.{svelte,ts}`, sin tests, no queda ningún color literal fuera del repliegue de un `var()`. Hoy hay 8.
- **R2**: WHEN el usuario alterna el tema con el botón actual («Cambiar a tema claro» / «Cambiar a tema oscuro»), THE SYSTEM SHALL aplicar la variante clara de [Tokens de color](design.md#tokens-de-color) a los mismos tokens, y persistir la elección como hoy (`data-theme` en `html` y `tive.theme` en `localStorage`).
  - **Respuesta al puntero:** en ambos temas, `--hover` difiere de `--panel` y de `--panel2`, y `--selected` difiere de `--hover` (A-12).
  - **Verificación:**
    - e2e `R2 (#25)`, igual que R1 en tema claro, más las desigualdades anteriores;
    - el test `R6` de `ui-theme.spec.ts` (alternar y persistir) sigue en verde sin cambios.
- **R3**: WHILE se usa cualquiera de los dos temas, THE SYSTEM SHALL alcanzar en cada par de la [tabla de contraste](design.md#contraste-medido):
  - **texto, ≥ 4,5:1:** `--text`, `--muted`, `--subtle`, `--accent` y los colores de severidad y estado sobre cada superficie donde aparecen como texto, incluida `--selected`;
  - **elementos gráficos, ≥ 3:1:**
    - borde de campos, selectores, áreas de texto y casillas (`--line2`) frente a su fondo y al de la tarjeta;
    - anillo de foco (`--focus`) frente a la superficie;
    - barra de selección (`--accent`) frente a `--selected` y `--panel`;
    - puntos, barras y pines de severidad frente a su entorno (R29);
    - línea de las gráficas (`--chart-line`) frente a la tarjeta.
  - **Verificación:**
    - e2e `R3 (#25)`. Resuelve los tokens en ambos temas y calcula la razón WCAG de cada par de la tabla;
    - axe sin hallazgos `color-contrast` en la matriz (R32).
- **R4**: WHEN se muestra una severidad, un estado de atención (Sin atender, En progreso, Resuelta), la condición cerrada, la simulación, la sincronización o el estado del webhook, THE SYSTEM SHALL acompañar el color con su nombre visible. En las marcas gráficas (pines, puntos de leyenda y barras) lo acompaña una leyenda o una alternativa textual.
  - **Una sola apariencia de severidad** (A-13, C-22, D-08):
    - etiqueta con fondo `--*-bg`, texto del color de severidad, punto y nombre (Crítica, Relevante u Ordinaria);
    - lleva `data-severity` en minúsculas;
    - es la misma en Monitoreo, Histórico, Detalle, Guardia, Modo muro (lista de críticas), Analítica (leyenda) y Administración · Catálogo.
  - **Atención:** «Sin atender», «En progreso» y «Resuelta» van en píldora, cada una con su icono. «Sin atender» tiene el mismo tamaño y peso que «En progreso» (C-04).
  - **Verificación:** e2e `R4 (#25)`. En cada vista comprueba el texto y `data-severity` de cada etiqueta, y que las tres píldoras de atención tienen icono, texto, tamaño y peso iguales.
- **R5**: THE SYSTEM SHALL usar las familias y la escala tipográfica de [Tipografía](design.md#tipografía) (pregunta 1).
  - **Familias:**
    - Inter (400, 500 y 600) para la interfaz;
    - IBM Plex Mono (400 y 600) para identificadores, fechas, coordenadas, lecturas y códigos;
    - ambas desde paquetes locales, sin peticiones a otros dominios.
  - **Cifras:** las de KPIs, tablas y gráficas usan `font-variant-numeric: tabular-nums`.
  - **Tamaños:**
    - `body` a 14 px (`0.875rem`);
    - todo tamaño de letra en `rem` y dentro de la escala;
    - ningún texto por debajo de 12 px (A-15).
  - **Tamaño de letra del usuario:** WHEN cambia la raíz (tamaño de letra del navegador), THE SYSTEM SHALL escalar los textos en proporción.
  - **Verificación:** e2e `R5 (#25)`.
    - `document.fonts` tiene esas caras cargadas, y no hay peticiones a hosts distintos del de la app.
    - En los estados de la matriz, todo elemento con texto, salvo el interior de Leaflet, tiene un `font-size` computado de la escala, de 12 px como mínimo.
    - Con la raíz a 20 px, `body` mide 17,5 px y no hay desplazamiento horizontal a 390 ni a 1440 px.
- **R6**: THE SYSTEM SHALL aplicar la geometría y el movimiento de [Geometría y movimiento](design.md#geometría-y-movimiento):
  - **Radios:**
    - panel principal y diálogos 14 px;
    - tarjetas y paneles 12 px;
    - botones y contenedor de grupo segmentado 10 px;
    - campos, selectores y elementos de navegación 8 px;
    - etiquetas, píldoras y botones dentro de un grupo segmentado 7 px;
    - contadores 999 px.
  - **Espaciado:** 2, 4, 8, 12, 16, 20, 24, 32 y 40 px, en `rem`.
  - **Objetivos táctiles:** al menos 44 × 44 px en los controles principales.
  - **Duraciones:** `--motion-hover` 150 ms, `--motion-press` 90 ms y `--motion-panel` 200 ms.
  - **Movimiento reducido:** WHILE `prefers-reduced-motion: reduce`, las transiciones duran 0 ms.
  - **Verificación:** e2e `R6 (#25)`.
    - Comprueba el radio de un elemento de cada tipo.
    - En la matriz, todo `border-radius` computado pertenece a {0, 7, 8, 10, 12, 14 px, 999 px, 50 %}, salvo el interior de Leaflet y uPlot.
    - Con movimiento reducido, `transition-duration` es 0 s en un enlace de navegación, un botón y una fila de la cola.
    - Comprueba 44 px con `boundingBox()` en los controles del catálogo de [Controles comunes](design.md#controles-comunes), a 390 y a 1440 px.

#### Estructura común

- **R7**: WHEN se abre una pantalla con shell a ≥ 1280 px, THE SYSTEM SHALL mostrar a la izquierda una barra lateral de 232 px (`14.5rem`), fija a la altura de la ventana mientras el contenido se desplaza.
  - **Contenido, en este orden:**
    - la marca: logotipo «TM», «Gestor de Incidencias» y «TRACKER MÉXICO GPS»;
    - la navegación «Vistas» (R8);
    - al pie, el bloque de sesión (R9).
  - **Landmark:** es el único `banner` de la página.
  - **Área principal:** queda a su derecha (R13).
  - **Verificación:** e2e `R7 (#25)` a 1280, 1440 y 1920 px.
    - Hay un solo `banner`, de 232 ± 1 px de ancho, con la marca y la navegación.
    - `main` empieza a su derecha.
    - Tras desplazar 1000 px, la barra sigue en la ventana.
- **R8**: THE SYSTEM SHALL ofrecer la navegación «Vistas», con icono de línea y texto visible en cada elemento.
  - **Elementos:**
    - Monitoreo (`/`), activa también en `/incidents/:id`;
    - Histórico (`/history`);
    - Analítica (`/analytics`);
    - Modo muro (`/muro`);
    - solo con rol admin, Administración: un botón con la sonda actual de `openAdmin`.
  - **Una sola instancia.** No hay ninguna otra navegación con ese nombre: desaparecen la del pie y la duplicada del menú móvil (A-24, C-26).
  - **Vista activa:** lleva `aria-current="page"` y el seleccionado común de R16.
  - **Sin cambios:** las rutas y `navigate()` no cambian.
  - **Verificación:** e2e `R8 (#25)` sin sesión, con monitorista y con admin.
    - A 1440 px, y a 390 px con el panel abierto, hay exactamente una navegación «Vistas» visible.
    - Comprueba los elementos, su orden, `aria-current` en cada ruta y que cada uno navega.
- **R9**: THE SYSTEM SHALL mostrar el bloque de sesión según su estado:
  - **Sin sesión:** «Vista pública · solo lectura» y el botón «Iniciar sesión», que abre `/login?next=<ruta actual>`.
  - **Con sesión:** la inicial del correo, «<correo> · <rol>» y el botón «Salir».
  - **Ubicación:**
    - a ≥ 1280 px, al pie de la barra lateral;
    - de 768 a 1279 px, en la barra superior, visible sin abrir el panel «Vistas»;
    - a ≤ 767 px, el botón sigue en la barra superior, y el aviso público o el correo y el rol pasan al panel «Vistas».
  - **«Permisos insuficientes»:** el aviso, con su botón «Cerrar», aparece al principio del área principal.
  - **Verificación:**
    - e2e `R9 (#25)` a 1440, 1024 y 390 px, sin sesión y con sesión;
    - `auth-session.spec.ts` en verde sin cambios.
- **R10**: WHEN se abre una pantalla con shell, THE SYSTEM SHALL mostrar en la parte superior del área principal una cabecera de sección de al menos 60 px.
  - **Título:** un único `h1` por página, con el nombre de la tabla [Títulos de sección](design.md#títulos-de-sección).
  - **Herramientas, a la derecha y en este orden:**
    - el estado del webhook;
    - «Voz», solo a ≥ 1280 px;
    - «Actualizar ahora»;
    - «Avisos», con su panel completo: modalidad, voz del navegador, «Probar voz», «Activar audio», avisos y bitácora;
    - el selector de tema.

    Conservan sus nombres accesibles y su comportamiento.
  - **Títulos dentro de las páginas:**
    - los que hoy son `h1` pasan a `h2` con el mismo texto;
    - los que repiten el título de la cabecera se eliminan: «Analítica de incidencias», «Administración» y «Guardia».
  - **Verificación:**
    - e2e `R10 (#25)` por ruta: un solo `heading` de nivel 1, con el texto esperado, y las herramientas en orden;
    - `audible-alerts.spec.ts` y `ui-console.spec.ts` en verde.
- **R11**: WHILE el ancho es < 1280 px, THE SYSTEM SHALL ocultar la barra lateral vertical y mostrar en la barra superior un botón con el texto visible «Vistas», `aria-expanded` y `aria-controls`.
  - **Panel:** el botón despliega sobre el contenido un panel con la navegación «Vistas» y, a ≤ 767 px, el aviso de sesión de R9.
  - **Cierre:**
    - elegir una vista cierra el panel;
    - Escape lo cierra y devuelve el foco al botón;
    - un clic fuera también lo cierra.
  - **Sin barra inferior del shell** en ningún ancho (A-17, C-18). La navegación inferior de Guardia móvil se conserva.
  - **Verificación:** e2e `R11 (#25)` a 390 y 1024 px.
    - Solo con teclado: abre, comprueba que «Modo muro» es visible, cierra con Escape y comprueba el foco.
    - Elige Histórico: navega y cierra el panel.
    - No hay ningún elemento fijo al borde inferior, salvo la navegación «Guardia móvil» a ≤ 480 px.
    - El paso del menú de `ui-redesign-a.spec.ts` sigue en verde sin cambios.
- **R12**: WHILE el ancho es ≤ 767 px, THE SYSTEM SHALL limitar a 168 px la altura de la barra superior más la cabecera de sección, incluido el estado del webhook (A-16, C-12). Se mide a 360 × 800 y a 390 × 844, con y sin sesión, en Guardia, en Monitoreo con detalle, en Analítica y en Administración.
  - **Verificación:** e2e `R12 (#25)`, que mide en esos casos el borde inferior de la cabecera de sección respecto del borde superior de la ventana.
- **R13**: WHEN se presenta una pantalla con shell, THE SYSTEM SHALL mostrar la cabecera de sección y el contenido dentro del panel principal.
  - **A ≥ 768 px:** a 8 px de los bordes de la ventana y de la barra lateral, con fondo `--content`, borde de 1 px `--line` y radio de 14 px.
  - **A ≤ 767 px:** a todo el ancho, sin borde ni radio.
  - **Márgenes laterales del contenido:** iguales a ambos lados. Son de 12 px a 360, de 16 px a 390 y de 24 px a ≥ 768 px. Incluye el detalle a ≤ 480 px (A-03, C-11, UI-10) y los márgenes de Monitoreo (D-11, UI-15, C-32).
  - **Tarjetas:** el contenido se agrupa en tarjetas con fondo `--panel`, borde `--line` y radio de 12 px.
  - **Verificación:** e2e `R13 (#25)` en los seis anchos de la matriz.
    - Comprueba la caja y el radio del panel principal.
    - En Monitoreo con detalle, Histórico, Analítica y Administración, el margen izquierdo y el derecho del contenido son iguales (± 1 px).
    - A 390 px, en el detalle solo, la franja y las tarjetas empiezan a 16 px.
- **R14**: WHEN se muestra una pantalla con shell en los casos en que hoy hay pie, THE SYSTEM SHALL mostrar al final del área principal un pie sin navegación.
  - **Contenido:**
    - la línea de estado actual: «En vivo (SSE) · último evento HH:MM:SS · hora de México · Voz: …», o «Reconectando · …»;
    - la leyenda de atajos.
  - **Cuándo hay pie:** como hoy, en todos los casos salvo Guardia sin detalle. Login ya no lo muestra, porque no tiene shell (R15).
  - **Verificación:**
    - las comprobaciones del pie de `ui-console.spec.ts` (R1) siguen en verde;
    - e2e `R14 (#25)`: el pie no contiene enlaces a vistas.
- **R15**: WHEN se abre `/login`, THE SYSTEM SHALL mostrar una página sin barra lateral ni cabecera de sección (C-27).
  - **Contenido, en este orden:**
    - la marca, una sola vez, con «Vista pública · solo lectura» (lo comprueba `ui-a11y.spec.ts`);
    - el selector de tema;
    - una tarjeta centrada de hasta 440 px con el propósito, el formulario (Correo, Contraseña, «Entrar»), los avisos (credenciales inválidas, sesión expirada y «Verificando…») y la ayuda de restablecimiento;
    - «Volver al tablero público →».
  - **Se conservan:** el `main`, el `h1` «Iniciar sesión», el foco y el retorno a `next`.
  - **Verificación:**
    - e2e `R15 (#25)` a 360, 390 y 1440 px: no hay navegación «Vistas» ni herramientas de cabecera, y la marca aparece una vez;
    - `ui-login.spec.ts`, `auth-session.spec.ts` y el Login de `ui-a11y.spec.ts` en verde.
- **R16**: THE SYSTEM SHALL presentar cada tipo de control con un único tratamiento, según el catálogo de [Controles comunes](design.md#controles-comunes) (D-05, D-06, UI-16, C-24):
  - **Botones:**
    - primario: fondo `--accent` y texto `--on-accent`, uno por formulario o tarjeta;
    - secundario: borde `--outline` y fondo transparente;
    - de icono: 44 × 44 px;
    - con aspecto de enlace.
  - **Campos, selectores y áreas de texto:**
    - borde `--line2`, fondo `--panel2` y radio de 8 px;
    - borde `--invalid-border` con `aria-invalid="true"`.
  - **Grupos segmentados:** vistas guardadas, estado, periodo, sensor y modalidad de avisos.
    - Conservan su semántica actual, `aria-pressed` o `aria-current`.
    - Sus botones están separados y miden al menos 44 px de alto (A-19, C-07).
  - **Seleccionado común:** fondo `--selected` en la vista activa, el segmento pulsado, la pestaña activa de Guardia y la sección activa de Administración. La fila abierta añade además la barra de R22.
  - **Indicador del webhook:** texto con punto de color, sin caja con aspecto de campo (C-10).
  - **Foco:** contorno de 2 px `--focus`, separado 2 px, en todo control.
  - **Verificación:** e2e `R16 (#25)` sobre el catálogo, en ambos temas.
    - El fondo del estado seleccionado o pulsado es `--selected`.
    - Con `:focus-visible`, el contorno es de 2 px sólido `--focus`.
    - La altura es de 44 px o más.
    - Las cajas de los botones de sensor no se tocan.
    - El indicador del webhook no tiene borde.

### Fase 2 — Monitoreo, Histórico y detalle

- **R17**: WHEN se abre Monitoreo o Histórico a más de 480 px, o la pestaña Histórico de Guardia, THE SYSTEM SHALL mostrar en la región «Resumen del turno» una tarjeta por cada KPI de #14 (pregunta 3).
  - **Orden:** Abiertas, Críticas, Relevantes, Ordinarias, Más antigua sin atender y Cerradas en el turno.
  - **Cada tarjeta:**
    - etiqueta y cifra en un solo texto accesible («Abiertas: 3»);
    - la cifra con `data-testid="kpi-valor"`, de 28 px.
  - **Contexto: solo datos que da la API.**
    - Críticas: «N sin atender».
    - Más antigua sin atender: «meta [X min]» y la insignia «Fuera de meta» cuando `overTarget`.
  - **Sin cambios:**
    - los KPIs siguen coherentes con los filtros;
    - los estados «Cargando KPIs…», «No se pudieron cargar los KPIs» e «Inicia sesión para ver Mis incidencias».
  - **Rejilla sin tarjetas huérfanas:**
    - 2 columnas si el contenedor mide menos de 36rem;
    - 3 columnas desde 36rem;
    - 6 columnas desde 72rem.

    A 1440 px quedan 3 × 2, y a 1920 px, 6 × 1.
  - **Verificación:**
    - e2e `R17 (#25)` a 390, 1024, 1440 y 1920 px: seis tarjetas, sus textos y las filas por coordenada vertical;
    - `ui-console.spec.ts` (R1, con 28 px) y `console-triage-fixes.spec.ts` (R3, `.kpi-valor` y `.kpi-meta`) en verde.
- **R18**: IF la API no da la variación de un KPI respecto de un periodo anterior (hoy ningún endpoint la da), THEN THE SYSTEM SHALL no mostrar insignias de tendencia, porcentajes de variación ni flechas en las tarjetas de KPI de Monitoreo, Histórico, Analítica ni Modo muro (pregunta 4).
  - **La posición de la insignia** solo muestra estados que ya devuelve la API (R17).
  - **Verificación:** e2e `R18 (#25)`. Ninguna tarjeta de KPI contiene un texto como `/[+−-]\s?\d+([.,]\d+)?\s?%/` ni un icono de tendencia.
- **R19**: WHEN se abre Monitoreo a más de 480 px sin incidencia abierta, THE SYSTEM SHALL mostrar entre «Resumen del turno» y la cola la región «Incidencias por hora» (pregunta 5).
  - **Gráfica de áreas** de `hourly` de `GET /api/analytics?period=<periodo>`, sin otros parámetros ni endpoints nuevos.
  - **Grupo «Periodo de la gráfica»:**
    - «Hoy», «7 días» y «30 días», con `aria-pressed`;
    - «7 días» por defecto;
    - cambiar de periodo vuelve a pedir la serie.
  - **Subtítulo:** el rango en hora de México y la nota «Todas las incidencias; no aplica los filtros de la cola».
  - **Alternativa textual:** una tabla visualmente oculta, con la hora y las incidencias.
  - **Estados:** «Cargando gráfica…», «Ninguna incidencia en el periodo» y «Gráfica no disponible», con el botón «Volver a cargar la gráfica». Ninguno contiene «Cargando…», «Sin incidencias», «No se pudo cargar» ni «Reintentar», que usan los tests de la cola en modo estricto.
  - **Datos:**
    - descarta las respuestas obsoletas;
    - se vuelve a pedir con cada señal SSE, igual que el resto de Monitoreo;
    - reserva su alto antes de los datos (R34).
  - **Colores:** `--chart-line` y `--chart-fill`. Se redibuja al alternar el tema y al cambiar el ancho del contenedor, sin recargar (A-11).
  - **Verificación:** e2e `R19 (#25)` con `/api/analytics` simulado.
    - La primera petición lleva `period=7d`, y «Hoy» pide `period=today`.
    - Una respuesta lenta anterior no sustituye a la actual.
    - Una señal SSE provoca otra petición.
    - Comprueba los tres estados.
    - Tras alternar el tema, el contenedor indica el tema con el que se dibujó.
- **R20**: WHEN el contenedor de la cola (Monitoreo o Histórico) mide 46rem o más, THE SYSTEM SHALL presentar la cola como tabla: una fila de encabezados de columna y una fila por incidencia, alineadas en las mismas columnas (pregunta 12).
  - **Cada fila sigue siendo el enlace `a.q-row`** de la lista «Lista de incidencias», como hoy:
    - apunta a `/incidents/:id`;
    - su nombre accesible es el UUID;
    - lleva `aria-current="page"` cuando la incidencia está abierta;
    - conserva el UUID en texto oculto y la clase `row-top` en su primera celda.

    La fila de encabezados es solo visual (`aria-hidden="true"`), porque el nombre accesible de la fila es el UUID (A-01 queda fuera de alcance).
  - **Columnas y datos:** todos los datos de la fila de hoy se conservan.
    - Severidad: la etiqueta de R4.
    - Incidencia:
      - el tipo legible del catálogo, o el código o «Sin tipo»;
      - debajo, el ID corto de 8 caracteres, con el ID completo en `title`.
    - Rastreador.
    - Envío, o «—».
    - Estado:
      - la píldora de atención de R4;
      - el estado de la incidencia, cuando difiere;
      - «Simulación», «Condición cerrada» (con su `title`) y «Pendiente de revisión».
    - Antigüedad: «hace …», con color tardío si supera la meta y la fecha de México en `title`.
  - **El tipo no se repite** dentro de la fila (A-09, C-03, UI-13).
  - **Puntero y teclado:** un clic en cualquier punto de la fila abre el detalle. Cada fila es una sola parada de tabulación, como hoy.
  - **Contenedor más estrecho:** WHEN mide menos de 46rem (móvil, cola junto al detalle, Histórico de Guardia), THE SYSTEM SHALL ocultar la fila de encabezados y presentar cada fila como fila etiquetada, con los mismos datos y sin desplazamiento horizontal (#20 R4, pregunta 8).
  - **Verificación:**
    - e2e `R20 (#25)` a 1440 px sin selección: los encabezados visibles y en orden, cada celda alineada con su encabezado (± 1 px), cada dato del fixture, el tipo una vez por fila y la navegación al hacer clic en la celda del rastreador;
    - a 390 px (Histórico de Guardia) y a 1440 px con selección: filas etiquetadas, sin desbordes;
    - `r7-list.spec.ts`, `r12-keyboard.spec.ts` y `dashboard-filters.spec.ts` en verde.
- **R21**: WHEN se presenta la cola, THE SYSTEM SHALL reunir sus herramientas en la tarjeta de la tabla.
  - **Sobre las filas, en este orden:**
    - el título «Cola de atención» (`h2`);
    - el grupo «Vistas guardadas», con sus conteos, como pestañas segmentadas con `aria-pressed`;
    - «Exportar Excel» con sesión, y sus avisos;
    - la búsqueda `#cola-buscar`, con el mismo texto de ayuda y el atajo «/»;
    - en Histórico, «Filtrar por estado» (`aria-current`) y «Filtros avanzados»;
    - la píldora «Nueva incidencia».
  - **Bajo las filas:**
    - a la izquierda, la línea de criterio (`role="status"`, «N en lista · …»);
    - a la derecha, «Siguiente».
  - **Estados:** conservan sus textos: «Cargando…», «No se pudo cargar · Reintentar», «… (puede estar desactualizado)» y «Sin incidencias». El vacío va en un recuadro de borde discontinuo (C-25).
  - **Verificación:**
    - e2e `R21 (#25)` sobre el orden y la posición de esos elementos;
    - `dashboard-filters.spec.ts`, `dashboard-export.spec.ts`, `prototype-extras-console.spec.ts`, `r7-list.spec.ts` y `r11-states.spec.ts` en verde.
- **R22**: WHILE una incidencia está abierta en el detalle, THE SYSTEM SHALL marcar su fila de la cola (`.q-row`) en la tabla y en las filas etiquetadas, sin desplazar el contenido (#21 R9–R10, #19 R4–R5).
  - **Marca:** fondo `--selected` y una barra interior de 4 px de `--accent` al inicio de la fila.
  - **Se distingue de:**
    - el foco: un contorno;
    - el puntero: `--hover`, sin barra;
    - el resaltado de alta: un anillo interior de 2 px de `--accent`.

    La marca y el resaltado se combinan sin perderse.
  - **Verificación:** `console-triage-fixes.spec.ts` y `prototype-extras-console.spec.ts` en verde sin cambiar expectativas ni selectores: la fila sigue siendo el enlace `a.q-row`.
- **R23**: WHEN se abre `/incidents/:id` a más de 480 px, THE SYSTEM SHALL mostrar «Resumen del turno» sin la gráfica, y repartir el resto según el ancho (pregunta 6):
  - **A ≥ 1280 px:**
    - la cola, en filas etiquetadas de 320 a 380 px, a la izquierda, y el detalle a la derecha;
    - el contexto (mapa y bitácora) bajo el detalle hasta 1919 px;
    - a ≥ 1920 px, el contexto como tercera columna de 320 a 380 px.
  - **De 481 a 1279 px:**
    - la cola oculta;
    - el detalle a todo el ancho del área principal, sin columna vacía (UI-04, A-04, C-02);
    - el contexto debajo y «Volver al listado».
  - **Verificación:**
    - e2e `R23 (#25)`:
      - a 768 y 1024 px, el borde izquierdo y el ancho del detalle coinciden con los del contenido (± 1 px);
      - a 1280 y 1440 px, la cola está a la izquierda del detalle y el contexto debajo;
      - a 1920 px, hay tres columnas;
    - `ui-responsive.spec.ts` (orden a 1024 px) en verde.
- **R24**: WHEN se muestra el detalle de una incidencia, THE SYSTEM SHALL conservar en tarjetas todo su contenido del inventario de #20:
  - la franja, la cabecera con sus acciones y las tarjetas de lectura, tiempo sin cerrar y estado en Tive;
  - «Consultar en Tive» y la ubicación de #24;
  - el protocolo con las marcas de #21, las observaciones y la operativa;
  - las lecturas, con su selector de sensor y su gráfica;
  - el cierre guiado.

  Además:
  - «Tiempo sin cerrar» usa `--crit` cuando supera la meta (A-10);
  - el selector de sensor es un grupo segmentado con botones separados (A-19, C-07);
  - la gráfica de lecturas usa `--chart-line` en lugar de `#2563eb` y se redibuja al alternar el tema (C-08, D-09, A-11);
  - en el mapa de contexto, la atribución «© OpenStreetMap» y las coordenadas quedan por encima de las capas de Leaflet (A-06, D-20).
  - **Verificación:**
    - e2e `R24 (#25)`:
      - con una incidencia vencida, el color computado de «Tiempo sin cerrar» es `--crit`;
      - las cajas de los botones de sensor no se tocan;
      - `elementFromPoint` en el centro de la atribución devuelve su enlace;
    - `r8-detail.spec.ts`, `ops-actions.spec.ts`, `ops-readonly.spec.ts`, `audit-tive-live.spec.ts`, `console-triage-fixes.spec.ts` y los e2e de #24 en verde.
- **R25**: WHILE se usan Monitoreo, Histórico y el detalle con la nueva presentación, THE SYSTEM SHALL conservar sin cambios de comportamiento:
  - los filtros combinables y su URL;
  - la búsqueda, incluida la dirección de #24;
  - las vistas guardadas con sus conteos y la paginación por cursor;
  - la exportación con sesión y su auditoría;
  - la navegación al detalle y los atajos J/K/A/C y «/»;
  - la actualización por SSE y la reconexión;
  - la selección, el resaltado y la píldora de altas de #19;
  - la conservación de las marcas de #21;
  - los avisos audibles y la voz de #13.
  - **Verificación:** las suites e2e de [Tests que siguen igual](design.md#tests-que-siguen-igual) pasan sin cambiar sus expectativas.

### Fase 3 — Resto de pantallas

- **R26**: WHEN se abre Analítica, THE SYSTEM SHALL presentar en tarjetas, en este orden:
  - el periodo: grupo segmentado «Periodo» (Hoy, 7 días y 30 días), formulario «Rango libre» y el rango en hora de México;
  - los siete KPIs de la lista «KPIs». A ≥ 1024 px, los cuatro de actividad van en una fila y los tres de dispositivos en otra;
  - «Evolución por hora», con la misma gráfica de áreas de R19 y su tabla accesible;
  - «Por tipo» y «Por severidad», con barras del color y el nombre de cada severidad;
  - a todo el ancho, «Top 10» y «Reincidentes», con el estilo de tabla de R20 y filas etiquetadas por debajo de 37rem.

  Conserva sus estados, notas y ceros.
  - **Verificación:**
    - `analytics.spec.ts`, `analytics-a11y.spec.ts` y el paso de Analítica de `ui-redesign-a.spec.ts` en verde sin cambios;
    - e2e `R26 (#25)` sobre el orden y la rejilla de KPIs.
- **R27**: WHEN un admin abre Administración, THE SYSTEM SHALL mostrar:
  - «Administración» como `h1` de la cabecera;
  - la navegación «Secciones de administración» como grupo segmentado horizontal que se ajusta en varias líneas. Conserva sus cuatro enlaces, textos, `href` y descripciones;
  - el contenido de cada sección en tarjetas, con el estilo de tabla de R20;
  - «Volver al listado» como botón secundario de 44 px (UI-16).

  Las guardias de acceso no cambian.
  - **Verificación:**
    - `admin-catalog.spec.ts`, `reconciliation.spec.ts`, `audit-tive-live.spec.ts`, `ui-paginas.spec.ts` (Administración) y `ui-redesign-a.spec.ts` en verde;
    - e2e `R27 (#25)`.
- **R28**: WHEN se abre `/muro`, THE SYSTEM SHALL mostrarlo a pantalla completa, sin barra lateral ni acciones operativas y con la paleta del tema activo (A-08, C-16, UI-11, pregunta 9). A 1920 × 1080:
  - **Cabecera:** la marca, «Centro de monitoreo», el estado de conexión (20 px o más) y el reloj de México (48 px o más).
  - **KPIs:** cinco tarjetas en una fila, con la cifra de 56 px o más y la etiqueta de 20 px o más.
  - **«Críticas abiertas»:** el tipo de evento de 24 px o más; el identificador, la espera y el estado de 20 px o más.
  - **Mapa de abiertas:** leyenda de 20 px o más y los pines de R29.
  - **«Últimos eventos»:** 20 px o más.
  - **Una sola vista:** el documento no se desplaza en vertical, como hoy.
  - **Verificación:**
    - e2e `R28 (#25)` sobre los tamaños computados;
    - `ui-extensions.spec.ts` y `ui-redesign-a.spec.ts` (muro y estabilidad con SSE) en verde.
- **R29**: WHEN se pintan pines de severidad sobre las teselas (Modo muro y Guardia · Mapa), THE SYSTEM SHALL dar a cada pin un contorno opaco de 2 px de `--pin-halo` (A-05, C-15, UI-12, A-11).
  - **Contraste, en ambos temas:**
    - el contorno exterior, o el relleno si el contorno no llega, alcanza 3:1 frente a la tesela de prueba (`#dce5d8`);
    - el relleno alcanza 3:1 frente al contorno.
  - **Tema:** al alternarlo, los pines toman los colores del tema nuevo sin recargar.
  - **Verificación:** e2e `R29 (#25)`. Lee el relleno y el trazo computados de cada pin, calcula ambas razones, alterna el tema y vuelve a medir.
- **R30**: WHEN se usa Guardia móvil (≤ 480 px), THE SYSTEM SHALL conservar su estructura de #17 y #20, con la presentación nueva.
  - **Se conservan:**
    - el aviso de críticas sin atender y las tarjetas;
    - Mapa, Histórico y Turno;
    - la navegación inferior «Guardia móvil», con iconos y texto.
  - **Presentación:**
    - la paleta nueva y tarjetas con radio de 12 px;
    - la etiqueta de severidad de R4;
    - «Atender» como botón primario y «Ver detalle», ambos de 44 px;
    - la pestaña activa con el seleccionado común;
    - la cabecera compacta de R12;
    - sin barra inferior del shell.
  - **Verificación:**
    - `ui-extensions.spec.ts` (Guardia), `r12-keyboard.spec.ts`, `dashboard-a11y.spec.ts` y `console-triage-fixes.spec.ts` (Guardia) en verde;
    - e2e `R30 (#25)`: a 390 px hay una sola barra fija inferior.
- **R31**: WHEN se abre el diálogo de sesión o el de cierre guiado, THE SYSTEM SHALL presentarlo como tarjeta modal (D-16, C-28).
  - **Aspecto:**
    - fondo `--panel`, borde `--line` y radio de 14 px;
    - un título con el mismo estilo en los dos diálogos;
    - fondo de pantalla `--backdrop`.
  - **Se conservan:** su ancho funcional (440 px el de sesión; el del cierre guiado, el actual), su etiqueta, el foco inicial, el cierre con Escape y el retorno del foco.
  - **Verificación:**
    - los e2e del diálogo de sesión (`ui-redesign-a.spec.ts`, a 320 px) y del cierre guiado (`ui-extensions.spec.ts` y `ops-actions.spec.ts`) en verde;
    - e2e `R31 (#25)` sobre los estilos computados de ambos diálogos y de `::backdrop`.

### Transversal (se verifica en cada fase y se completa al cerrar)

- **R32**: WHEN se verifica cualquier estado de la matriz de capturas, THE SYSTEM SHALL cumplir:
  - cero violaciones axe `serious` o `critical`;
  - como mucho un `banner`, un solo `main` y un solo `h1`;
  - foco visible en todos los controles;
  - un orden de tabulación igual al visual: salto al contenido, «Vistas» o barra lateral, sesión, herramientas de la cabecera y contenido;
  - objetivos táctiles de R6;
  - los diálogos y el panel «Vistas» devuelven el foco al cerrarse.
  - **Verificación:**
    - la prueba de capturas ejecuta axe en cada estado;
    - e2e `R32 (#25)` sobre el orden de tabulación a 1440 y 390 px;
    - `ui-a11y.spec.ts` y `dashboard-a11y.spec.ts` en verde.
- **R33**: WHILE una pantalla se usa entre 360 y 1920 px, y en el reflujo equivalente a 320 px, THE SYSTEM SHALL cumplir:
  - sin desplazamiento horizontal del documento (1 px como máximo) ni dentro de tablas, listas, formularios o diálogos;
  - sin recortes de datos;
  - los identificadores largos se ajustan en varias líneas;
  - los paneles superpuestos no tapan el foco.
  - **Verificación:**
    - la comprobación de desbordes de la prueba de capturas;
    - e2e `R33 (#25)` a 320 px en Monitoreo e Histórico;
    - `dashboard-a11y.spec.ts` y `analytics-a11y.spec.ts` en verde.
- **R34**: WHEN la interfaz responde a un gesto o recibe datos, THE SYSTEM SHALL animar solo color, fondo, opacidad o sombra, nunca la geometría, con las duraciones de R6.
  - **Movimiento reducido:** WHILE `prefers-reduced-motion: reduce`, no hay transiciones decorativas.
  - **Estabilidad:** en la carga con datos locales, el CLS es de 0,10 como máximo a 390 y 1440 px, en Monitoreo (con la gráfica), Histórico y Analítica.
  - **Verificación:**
    - e2e `R34 (#25)` con `PerformanceObserver` (`layout-shift`), tres repeticiones y el mayor valor;
    - `ui-redesign-a.spec.ts` (estabilidad del muro) en verde.
- **R35**: WHEN se entrega cada fase, THE SYSTEM SHALL no modificar la API ni la lógica.
  - **Sin cambios:**
    - `apps/api/`;
    - los contratos HTTP y SSE;
    - la lógica de `apps/web/src/lib/`, salvo módulos nuevos de presentación, como la lectura de tokens para gráficas y pines.
  - **Petición nueva:** la única de la web es `GET /api/analytics`, desde Monitoreo.
  - **`./init.sh` completo en verde:** unitarios, integración, e2e, lint, `fmt:check` y typecheck, con las importaciones `@/` de #23.
  - **Verificación:**
    - `git diff --name-only main...HEAD -- apps/api` vacío;
    - e2e `R35 (#25)`: recoge las rutas `/api/**` pedidas en Monitoreo y las compara con las de hoy más `/api/analytics`;
    - `./init.sh` del implementer y del reviewer.
- **R36**: WHEN se ejecuta la suite, THE SYSTEM SHALL pasar los tests existentes con sus mismas expectativas, salvo los cambios de la tabla [Tests que cambian](design.md#tests-que-cambian). Fuera de esa tabla solo se pueden actualizar selectores.
  - **`ui-theme.spec.ts`:** su test de tokens se reescribe con estilos computados, sin `document.styleSheets`, `cssRules` ni `cssText` (D-02).
  - **Verificación:**
    - el reviewer compara el diff de `apps/web/tests/` con la tabla;
    - test `R36 (#25)`: busca esas tres API en `apps/web/tests/` y espera 0.
- **R37**: WHEN se entrega cada fase, THE SYSTEM SHALL generar la [matriz de capturas](design.md#matriz-de-capturas) en ambos temas con pruebas versionadas y deterministas: reloj fijo, datos simulados y anonimizados, SSE simulado, teselas locales, fuentes cargadas y movimiento reducido.
  - **Cierre de fase:** solo cuando el humano registra su aprobación, con la fase y la fecha, en `progress/impl_ui-dashboard-redesign.md`.
  - **Cierre de la feature:** `docs/design/maqueta.md` señala `specs/ui-dashboard-redesign/` como referencia visual vigente y conserva la maqueta anterior como histórica.
  - **Verificación:**
    - test `R37 (#25)`: el conjunto de PNG coincide con la lista de la matriz, sin faltas ni sobras;
    - el reviewer comprueba el registro de aprobaciones y `docs/design/maqueta.md`.

## Fuera de alcance

- **API y lógica.** Endpoints, parámetros, contratos SSE, permisos, almacenamiento y reglas de negocio. Tampoco métricas nuevas ni datos de tendencia (R18).
- **Elementos del diseño sin equivalente en la app** (no se inventan funciones):
  - «Quick Create» y el botón de bandeja (pregunta 7);
  - casillas de selección de filas y acciones masivas;
  - «Customize columns» y «Add section»;
  - filas por página, «Page X of Y» y ordenar por columna. La API pagina por cursor y no da el total;
  - plegar la barra lateral en escritorio;
  - «Settings», «Get Help» y «Search» de la barra lateral;
  - el enlace «GitHub» y la imagen de avatar;
  - la segunda serie de la gráfica (escritorio y móvil).
- **Texto y accesibilidad que no dependen de la estructura:**
  - nombres accesibles de filas y gráficas (A-01, UI-07);
  - región `status` del webhook (A-07);
  - nombres de tipos de alerta (A-14, C-17, UI-14);
  - nombres de KPIs (C-23);
  - etiquetas de las tarjetas del detalle (UI-03);
  - rótulo del orden de la cola (UI-08);
  - región «Histórico» dentro de la cola (A-18);
  - C-33, C-34 y C-35.
- **Defectos de lógica del diagnóstico:** UI-05, UI-09 y C-14, y UI-17.
- **Modo muro:** el aviso «+N más» (A-21), el muro a 1024 px (C-21) y atenuar las teselas en oscuro (C-09).
- **Guardia:**
  - mantener su navegación y el panel de contexto al abrir el detalle (resto de UI-10);
  - la primera vista de su Histórico (C-13);
  - el tamaño de las casillas del protocolo (C-06);
  - ocultar los atajos en móvil (C-20).
- **Rendimiento:** división del código por ruta (A-23).
- **El trabajo de #22:**
  - capa de primitivos y puente `@theme`;
  - adopción de tokens sin cambio visual en todo el código;
  - componentes base (Button, SeverityBadge y Dialog);
  - control de diseño y regresión visual automática (huellas y PNG);
  - `docs/design-system.md`;
  - borrar los repliegues muertos y unificar `.sr` con `sr-only`.

  #25 no añade selectores por `aria-label` en las reglas que reescribe (ver [[design]]), pero no limpia los demás (D-14).
- **Otros:** Tailwind utility-first, temas adicionales, `forced-colors` y navegadores distintos de Chromium.

## Preguntas para el humano

1. **Tipografía.** El diseño usa Inter; #20 usa IBM Plex Sans y Mono.
   - (a) Inter (400, 500 y 600) desde `@fontsource/inter`, paquete local y dependencia nueva, para la interfaz y las cifras con `tabular-nums`. IBM Plex Mono se queda para IDs, fechas, coordenadas y lecturas. Se dejan de cargar Plex Sans y Plex Mono 500 (D-21).
   - (b) Conservar IBM Plex Sans y aplicar solo la escala del diseño.

   *Recomendación:* (a). Es la tipografía de la referencia que eligió el humano, y la monoespaciada sigue sirviendo para comparar identificadores. Con (b), R5 cambia Inter por Plex Sans y no hay dependencia nueva.
2. **Color de acento.** Hoy el acento es verde petróleo (`#73dbc4` / `#005f52`). Lo usan la acción primaria, el foco, los enlaces, la barra de la fila abierta y el resaltado de altas.
   - (a) Acento monocromo del diseño: `#e4e4e7` en oscuro y `#18181b` en claro, con el foco en `#a1a1aa` / `#52525b`.
   - (b) Conservar el verde petróleo como acento sobre la base grafito.

   *Recomendación:* (a). En una consola de operación, el color se reserva para lo que significa algo (severidad y estado). La barra de selección y el foco siguen superando 3:1 (R3).
3. **KPIs de Monitoreo.** El diseño tiene cuatro tarjetas y #14 da seis KPIs. *Recomendación:* seis tarjetas, sin fundir ninguna, para no perder datos (#20 R2). La rejilla 3 × 2 / 6 × 1 evita tarjetas huérfanas.
4. **Insignias de tendencia.** Ningún endpoint compara con un periodo anterior.
   - (a) No mostrar tendencias y usar la insignia solo para estados que ya existen: «Fuera de meta» y «N sin atender» (R17, R18).
   - (b) Solo en Analítica: calcular la variación con una segunda llamada a `GET /api/analytics` sobre el periodo anterior (rango libre).

   *Recomendación:* (a). La opción (b) es una métrica nueva y #20 dejó fuera las métricas nuevas.
5. **Gráfica de Monitoreo.** Se propone la serie horaria de `GET /api/analytics` (la de «Evolución por hora»): Hoy, 7 días y 30 días, «7 días» por defecto como en Analítica, sin los filtros de la cola y solo sin incidencia abierta. *Recomendación:* aprobarla así. Alternativas: «Hoy» por defecto, más operativo, pero con pocas horas al empezar el día; o mostrarla también con el detalle abierto, a costa de espacio para el detalle.
6. **Monitoreo con una incidencia abierta.**
   - (a) Cola compacta en filas etiquetadas a la izquierda y detalle a la derecha (R23). Conserva J/K con la cola a la vista y la marca de #21.
   - (b) Tabla completa arriba y detalle debajo.
   - (c) Detalle en un panel lateral sobre la tabla.

   *Recomendación:* (a).
7. **«Quick Create».** No hay ninguna acción de crear.
   - (a) Omitirlo.
   - (b) Usar el hueco para «Iniciar sesión» sin sesión.

   *Recomendación:* (a). La sesión ya tiene su bloque al pie de la barra lateral, como el usuario del diseño.
8. **Tablas en anchos estrechos.**
   - (a) Filas etiquetadas por debajo del umbral, como #20 R4 y R10 y el `.adaptive-table` actual.
   - (b) Desplazamiento horizontal dentro de la tabla, como el diseño (`min-width: 880px`).

   *Recomendación:* (a). (b) contradice #20 R10 («sin desplazamiento horizontal de … tablas») y en un teléfono obliga a desplazarse en dos ejes. WCAG admite (b) en tablas de datos; si el humano la prefiere, R20 y R33 cambian.
9. **Escala del Modo muro.** Mínimos propuestos a 1920 × 1080: cifras de 56 px, reloj de 48 px, tipo de evento de 24 px y el resto de 20 px (R28). *Recomendación:* aprobarlos, y que el humano los compruebe en la sala desde el puesto más lejano al revisar las capturas de la fase 3. Si no se leen, se ajustan dentro de la fase.
10. **Capturas y #22.**
    - (a) Regenerar con el aspecto nuevo la matriz de #20 en `apps/web/tests/screenshots/ui-redesign/`, con los mismos 136 nombres, más los estados nuevos. Los 50 estados de la parte B, que hoy salen de un script no versionado, pasan a una prueba versionada.
    - (b) Una carpeta nueva `ui-dashboard-redesign/`.

    *Recomendación:* (a). La fase 0 de #22 usa esa ruta y esos nombres, y gana el generador que le faltaba (#22 R1).
11. **Ajuste de la spec de #22.** *Recomendación:* lo redacta `spec_author` al cerrar la fase 3 de #25, con la lista de [Ajustes que necesitará la spec de #22](design.md#ajustes-que-necesitará-la-spec-de-22), y el humano lo aprueba antes de que #22 pase a `in_progress`.
12. **Semántica de la tabla de la cola.**
    - (a) Cada fila sigue siendo el enlace `a.q-row` de una lista, alineado en columnas, con la fila de encabezados solo visual (R20).
    - (b) `<table>` nativa, con el enlace en la celda «Incidencia» y la marca de #21 en `tr`.

    *Recomendación:* (a). Conserva una parada de tabulación por fila, el clic en toda la fila sin código y los tests de #21 y #19 sin cambios. (b) asocia los encabezados con las celdas para los lectores de pantalla, pero obliga a cambiar el elemento que esos tests miden (foco, fondo y barra) y a pintar sombras y contornos en `tr`, menos fiable. La mejora de (b) solo llega si se corrige también el nombre de las filas (A-01), que está fuera de alcance.

**Respuesta del humano (2026-12-09):** «apruebo la spec #25». Se aprueba con las doce recomendaciones del `spec_author` tal como están redactadas, incluida la dependencia nueva `@fontsource/inter` (pregunta 1, opción a).

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-09)

## Enmienda 1 (2026-12-11): cola paginada y filtros sin cambio de ruta

> Pedida por el humano al aprobar las capturas de la fase 2: «en la cola de atención realiza una paginación y aparte noté que al aplicar los filtros me devuelve a la ruta /?view=critical».
> Se implementa como **fase 4** (PR 4), después de cerrar la fase 3. La feature sigue `in_progress` hasta cerrar la fase 4.
> R1–R37, aprobados el 2026-12-09, conservan su id y su texto. Esta enmienda añade R38–R47 y modifica solo lo que indica [Requisitos aprobados que modifica](#requisitos-aprobados-que-modifica).
> El diseño está en [design.md § Enmienda 1](design.md#enmienda-1-cola-paginada-y-filtros-sin-cambio-de-ruta), y las tareas en [tasks.md § Fase 4](tasks.md#fase-4--enmienda-1-pr-4).
> Los requisitos dan por aprobadas las recomendaciones de las [preguntas E1](#preguntas-para-el-humano-enmienda-1). Si el humano elige otra opción, `spec_author` ajusta los requisitos afectados antes de implementar.

### Diagnóstico de partida

Comprobado en el código de `d8e2d88`. El detalle, con rutas y líneas, está en [design.md § Diagnóstico](design.md#diagnóstico).

**Paginación**
- **API:** `GET /api/dashboard/incidents` pagina por conjunto de claves:
  - orden `opened_at DESC, id DESC`;
  - `limit` de 1 a 100, 25 por defecto;
  - `nextCursor` opaco, ligado al estado y a la huella de los filtros, que incluye el usuario de «Mías»;
  - no da el total ni un cursor hacia atrás.

  *Corrige al leader:* `operator.routes.ts`, `drizzle-operator-store.ts` y `operations-cursor.ts` paginan otra cosa: las operaciones de una incidencia.
- **Cola:** pide `limit=25`. «Siguiente» **añade** la página siguiente a la lista. Cualquier señal SSE, «Actualizar ahora» o «Reintentar» vuelve a pedir la lista sin cursor y la deja en las 25 primeras filas. Hoy el operador no puede quedarse en la página 2 de una cola viva.
- **Conteos:** los de las vistas guardadas (`viewCounts`, `loadCounts()`) y el KPI «Abiertas» dan `openCount`, que solo cuenta abiertas y en progreso. La cola lista todos los estados por defecto, y las resueltas en Histórico. Esos conteos no sirven como total.
- **Referencia:** *corrige al leader.* `dashboard-design.dc.html` sí trae paginación: «Rows per page» (10, 20, 30), «Page 1 of 1» y dos botones de icono de 36 px. La spec aprobada la dejó fuera porque la API no da el total.
- **Precedente:** Auditoría ya pagina con una pila de cursores y la navegación «Páginas de auditoría», con «Anterior» y «Siguiente».

**Filtros que devuelven a `/?…`**
- **Confirmado el diagnóstico del leader:**
  - `basePath()` solo devuelve `/history` si la ruta es exactamente `/history`;
  - `syncUrl()` navega a `currentPath()`;
  - con el detalle abierto, `setFilter`, `setView`, `applyFilters`, `clearFilters` y también el Enter de la búsqueda llevan a `/?…` y cierran el detalle.
- **Además, abrir una incidencia ya pierde los filtros.**
  - El clic de la fila y J/K navegan a `/incidents/:id` sin la consulta. Solo la selección automática y la píldora de #19 la conservan.
  - `App.svelte` monta otra instancia de `Console` para el detalle, que vuelve a cargar la cola sin filtros.
  - Secuencia probable del humano: `/?view=critical` → abre una fila → `/incidents/:id`, con la cola en «Todas» → pulsa «Críticas» → `/?view=critical`, sin detalle.
- **El detalle no sabe de qué sección viene:** `App.svelte` le pasa `history={false}` siempre.
  - Al abrir una fila de Histórico, la página ya se presenta como Monitoreo: el `h1`, «Vistas» y las herramientas de la cola.
  - Desde el detalle solo se pueden cambiar la vista guardada y la búsqueda. «Filtrar por estado» y «Filtros avanzados» solo se pintan en Histórico.
- **«Volver al listado»** navega a `/`, sin consulta ni sección.
- **A ≤ 480 px no pasa.** Guardia envuelve la navegación de su Histórico con `guardHistoryChange` y vuelve con `history.back()`.
- **Origen:** `basePath()` viene de `ea280fc` (2026-12-08), y el clic y J/K sin consulta son anteriores a #25. No es una regresión de #25.

### Requisitos nuevos

#### Cola paginada

- **R38**: WHEN la cola de Monitoreo, de Histórico o de Guardia · Histórico tiene más de una página, THE SYSTEM SHALL mostrar bajo las filas la navegación «Páginas de la cola», con los botones «Anterior» y «Siguiente», y presentar una página cada vez (pregunta E1-1).
  - **Más de una página:** la actual es la 2 o posterior, o la respuesta trae `nextCursor`.
  - **Página:** hasta 25 filas, con `limit=25` como hoy (pregunta E1-2).
  - **«Siguiente»:**
    - sustituye las filas por las de la página siguiente, pedida con el `nextCursor` de la actual;
    - deshabilitado sin `nextCursor`.
  - **«Anterior»:**
    - sustituye las filas por las de la página anterior, pedida con el mismo cursor con que se pidió esa página (pila de cursores, como en Auditoría);
    - deshabilitado en la página 1.
  - **Una sola página:** sin navegación, como hoy no hay «Siguiente».
  - **Peticiones:**
    - cambiar de página pide solo `GET /api/dashboard/incidents`, con los mismos filtros, `limit=25` y `cursor` (sin `cursor` en la página 1);
    - no vuelve a pedir los KPIs, los conteos de las vistas ni la gráfica.
  - **Mientras carga la página pedida:**
    - siguen las filas anteriores;
    - los dos botones llevan `aria-disabled="true"`, y otra pulsación no pide nada.
  - **Sustituye** a «Siguiente», que hoy añade filas (`more()`).
  - **Verificación:** e2e `R38 (#25)`, con `/api/dashboard/incidents` simulado en tres páginas de 25, 25 y 10 filas.
    - Página 1: 25 filas, «Anterior» deshabilitado y «Siguiente» habilitado.
    - Tras «Siguiente»:
      - hay una sola petición, con `cursor` igual al `nextCursor` anterior, los mismos filtros y `limit=25`;
      - ninguna a `/api/dashboard/kpis` ni a `/api/analytics`;
      - quedan 25 filas, y la primera es la primera de la página 2.
    - Página 3: 10 filas y «Siguiente» deshabilitado. «Anterior» vuelve a la 2 con el primer cursor, y después a la 1 sin `cursor`.
    - Con la respuesta retenida, dos pulsaciones de «Siguiente» hacen una sola petición.
    - Con una sola página no hay navegación. `r7-list.spec.ts` sigue en verde sin cambios.
- **R39**: WHILE la cola tiene más de una página, THE SYSTEM SHALL empezar la línea de criterio (`role="status"`) con «Página N ·». Por ejemplo, «Página 2 · 25 en lista · vista Críticas».
  - **Una sola página:** la línea no cambia («2 en lista»).
  - **Sin total:** no se muestra «de N» ni el número de páginas (pregunta E1-3).
  - **Anuncio:** la línea de criterio ya es una región viva y anuncia el cambio de página. «Página N» no se repite en la navegación.
  - **Foco:** WHEN la página cambia con «Anterior» o «Siguiente», THE SYSTEM SHALL:
    - dar el foco a la primera fila de la página nueva;
    - dejarla entera dentro de la ventana, sin animación con movimiento reducido.
  - **Sin `aria-current`:** la navegación no tiene una lista de páginas que marcar. La página actual es el texto de la línea de criterio.
  - **Verificación:** e2e `R39 (#25)`.
    - Comprueba el texto de la línea en las páginas 1, 2 y 3, y con una sola página.
    - Tras «Siguiente» y tras «Anterior», la primera fila tiene el foco y su caja queda dentro de la ventana.
    - La navegación se llama «Páginas de la cola», y ninguno de sus elementos lleva `aria-current`.
- **R40**: WHEN se muestra la navegación «Páginas de la cola», THE SYSTEM SHALL presentarla con el catálogo de R16, en ambos temas (pregunta E1-1).
  - **Botones:** «Anterior» y «Siguiente» son botones secundarios:
    - 44 px de alto como mínimo;
    - un chevron de 16 px (`aria-hidden`) y el texto visible;
    - separados 8 px;
    - deshabilitados con opacidad 0,5.
  - **Posición:**
    - a la derecha de la línea de criterio;
    - «Siguiente» es el último elemento, a 32 px o menos del borde derecho de la tarjeta, como hoy;
    - si no caben en una línea (filas etiquetadas, cola junto al detalle o Guardia · Histórico), la navegación pasa a una segunda línea, alineada a la derecha.
  - **Sin desbordes:** ni desplazamiento horizontal ni recortes de 320 a 1920 px (R33), y axe sin hallazgos `serious` ni `critical` (R32).
  - **Verificación:** e2e `R40 (#25)` en ambos temas.
    - Anchos: 360 px (Guardia · Histórico), 768, 1280 y 1440 px, y también a 1440 px con el detalle abierto.
    - Comprueba:
      - el alto de 44 px, el borde `--outline` y el fondo transparente;
      - la opacidad 0,5 del botón deshabilitado;
      - la posición de «Siguiente»;
      - que no se solapa con la línea de criterio y que no hay desbordes.
    - Las capturas nuevas de R37 lo muestran.
- **R41**: WHILE el operador sigue en la misma sección y con la misma consulta, THE SYSTEM SHALL conservar la página de la cola (pregunta E1-4):
  - al abrir una incidencia (fila, J/K, «Nueva incidencia» o selección automática);
  - al pasar a otra incidencia;
  - al volver a la lista con «Volver al listado» o con «Atrás» del navegador.

  Detalles:
  - **Vuelve a la página 1:**
    - al cambiar la vista guardada, la búsqueda, el estado o los filtros avanzados, como #9 R7;
    - al cambiar de sección o entrar desde «Vistas»;
    - al recargar el navegador;
    - al ir con «Atrás» o «Adelante» a otra consulta.
  - **La página no va en la URL.**
  - **Verificación:** e2e `R41 (#25)`.
    - A 1440 px, en la página 2:
      - abrir una fila y después otra con J: la cola sigue en «Página 2»;
      - con «Atrás» hasta la lista, sigue en la 2.
    - A 1024 px, abrir una fila y pulsar «Volver al listado»: «Página 2».
    - Cambiar la vista guardada, recargar o entrar desde «Vistas»: «Página 1» y una petición sin `cursor`.
- **R42**: WHEN una señal SSE, «Actualizar ahora» o «Reintentar» recarga la cola en la página N ≥ 2, THE SYSTEM SHALL volver a pedir la página N con el mismo cursor, mantener «Página N» y no volver a la página 1.
  - **Altas:** las incidencias nuevas, más recientes, entran en la página 1. En Monitoreo, un alta que no está en la página visible muestra «Nueva incidencia» (#19 R5) sin cambiar de página.
  - **Página vacía:** IF la página N ≥ 2 recargada vuelve sin filas, THEN THE SYSTEM SHALL mostrar la página N − 1, y así hasta la página 1.
  - **Cursor rechazado:** IF la API responde `400` a la petición de la página N ≥ 2, THEN THE SYSTEM SHALL volver a la página 1. Puede pasar con «Mías» si cambia la sesión.
  - **Sin cambios:** los KPIs, los conteos y la gráfica se recargan con la señal, como hoy.
  - **Verificación:** e2e `R42 (#25)`. En la página 2:
    - una señal SSE y «Actualizar ahora» piden la lista con el cursor de la página 2, y la línea sigue en «Página 2»;
    - con la lista en error, «Reintentar» pide el mismo cursor;
    - si la página 2 recargada vuelve vacía, se pide la página 1 y la línea dice «Página 1»;
    - con un `400`, se pide la página 1;
    - en Monitoreo, un alta en la página 1 muestra «Nueva incidencia», y la cola sigue en la 2.
- **R43**: WHEN se pulsa J con la incidencia abierta en la última fila de la página N y hay `nextCursor`, THE SYSTEM SHALL cargar la página N + 1 y abrir su primera fila (pregunta E1-5).

  WHEN se pulsa K con la incidencia abierta en la primera fila de la página N ≥ 2, THE SYSTEM SHALL cargar la página N − 1 y abrir su última fila.
  - **En los extremos,** J en la última fila de la última página y K en la primera de la página 1 no hacen nada. Hoy J vuelve a la primera fila.
  - **Dentro de una página,** J y K no cambian. Sin incidencia abierta, J abre la primera fila de la página actual.
  - **La fila abierta** se marca y se trae a la vista como en R23.
  - **Mientras carga la página,** otra J o K no pide nada.
  - **Verificación:** e2e `R43 (#25)` a 1440 px, con tres páginas simuladas.
    - Con la última fila de la página 1 abierta, J pide la página 2, abre su primera fila y la línea dice «Página 2».
    - K vuelve a la página 1 y abre su última fila.
    - J no cambia la URL en la última fila de la página 3, y K tampoco en la primera de la página 1.
    - Tres J seguidas en el borde hacen una sola petición.
    - `ui-console.spec.ts` (J/K) y `R23 (#25)` (J/K a 1280 × 720) siguen en verde sin cambios.

#### Filtros sin cambio de ruta

- **R44**: WHEN se abre una incidencia desde la cola, THE SYSTEM SHALL navegar a `/incidents/:id` seguido de la consulta actual de la cola y, si la cola es la de Histórico, de `section=history` (pregunta E1-7).
  - **Formas de abrirla:** clic o Enter en la fila, J/K, «Nueva incidencia» o la selección automática de #19.
  - **Consulta de la cola:** los parámetros que hoy escribe `currentPath()`: `status`, `view`, `alertType`, `severity`, `deviceId`, `shipmentId`, `q`, `fromDay` y `toDay`.
  - **Sin consulta** (Monitoreo sin filtros), la URL sigue siendo exactamente `/incidents/:id`.
  - **El `href` de `a.q-row`** es esa misma URL, para que abrirla en otra pestaña conserve el contexto.
  - **A ≤ 480 px no cambia:** Guardia guarda el regreso y vuelve con `history.back()` (#17).
  - **Verificación:** e2e `R44 (#25)`.
    - Desde `/history?status=resolved&view=critical`, el clic en una fila lleva a `/incidents/:id?status=resolved&view=critical&section=history`. El `href` de la fila es igual.
    - Desde `/?view=critical`, J abre `/incidents/:id?view=critical`.
    - Desde `/`, el clic y J abren `/incidents/:id` exacto.
    - `console-triage-fixes.spec.ts`, `prototype-extras-console.spec.ts`, `ui-console.spec.ts` y `R20 (#25)` siguen en verde sin cambios.
- **R45**: WHILE el detalle está abierto con `section=history` a más de 480 px, THE SYSTEM SHALL presentarlo dentro de Histórico:
  - el `h1` «Histórico» en la cabecera de sección;
  - «Histórico» con `aria-current="page"` en «Vistas», y «Monitoreo» sin él;
  - a ≥ 1280 px, la cola junto al detalle con las herramientas de Histórico: «Filtrar por estado» y «Filtros avanzados»;
  - sin la selección visual de altas de #19, que es solo de Monitoreo, como en `/history`.

  Sin `section`, o con otro valor, el detalle sigue en Monitoreo como hoy. A ≤ 480 px, el título y la navegación de Guardia no cambian.
  - **Verificación:**
    - e2e `R45 (#25)` a 1440 px: al abrir desde Histórico, comprueba el título, `aria-current` y las herramientas. `/incidents/:id` directo y con `section=otra` siguen en Monitoreo;
    - `R8 (#25)` y `R10 (#25)` en verde sin cambios.
- **R46**: WHEN, con una incidencia abierta en el detalle, el operador cambia la vista guardada, busca con Enter, cambia el estado o aplica o limpia los filtros avanzados, THE SYSTEM SHALL (pregunta E1-6):
  - mantener abierto el detalle de esa incidencia, en la misma sección;
  - cambiar la URL a `/incidents/:id?<consulta nueva>`, con `section=history` si corresponde, en una entrada nueva del historial;
  - recargar la cola desde la página 1 con los filtros nuevos.

  Detalles:
  - **Nunca** lleva a `/?…` ni a `/history?…` desde el detalle por un cambio de filtro.
  - **«Atrás»** del navegador recupera la consulta anterior con el mismo detalle.
  - **Incidencia fuera de la cola:** IF la incidencia abierta no cumple los filtros nuevos o no está en la página visible, THEN THE SYSTEM SHALL:
    - mantener su detalle;
    - no marcar ninguna fila (#21 R9);
    - no mostrar la franja «Incidencia seleccionada», como hoy (H6 de la fase 2);
    - con J, abrir la primera fila de la página. K no hace nada.
  - **Verificación:** e2e `R46 (#25)` a 1440 px.
    - Desde `/incidents/:id?view=critical`, «Todas» lleva a `/incidents/:id`, con la región «Detalle» de la misma incidencia visible.
    - En el detalle de Histórico, «Resueltas», la búsqueda con Enter, «Aplicar filtros» y «Limpiar» dejan la ruta en `/incidents/:id`, con `section=history` y la consulta esperada.
    - En ningún paso la URL es `/` ni `/history`.
    - «Atrás» devuelve la consulta anterior con el mismo detalle.
    - Con una vista que excluye la incidencia abierta:
      - el detalle sigue visible;
      - ninguna fila lleva `aria-current`;
      - J abre la primera fila y K no cambia la URL.
- **R47**: WHEN se pulsa «Volver al listado» entre 481 y 1279 px, THE SYSTEM SHALL ir a la sección de origen (`/` o `/history`) con la misma consulta y en la misma página (R41).
  - **Sin consulta ni sección,** va a `/`, como hoy.
  - **A ≤ 480 px no cambia:** vuelve con `history.back()` (#17).
  - **Verificación:**
    - e2e `R47 (#25)` a 1024 px:
      - desde `/history?status=resolved` en la página 2, vuelve a `/history?status=resolved` con «Página 2»;
      - desde `/?view=critical`, vuelve a `/?view=critical`;
      - desde `/incidents/:id` directo, vuelve a `/`;
    - `r12-keyboard.spec.ts` en verde sin cambios.

### Requisitos aprobados que modifica

| Requisito | Texto aprobado | Con la enmienda 1 |
|---|---|---|
| R8 | Monitoreo (`/`), activa también en `/incidents/:id` | Activa en `/incidents/:id`, salvo con `section=history` a más de 480 px, donde se activa Histórico (R45) |
| R10 | [Títulos de sección](design.md#títulos-de-sección): `/incidents/:id` → Monitoreo | `/incidents/:id` con `section=history` a más de 480 px → Histórico (R45) |
| R20 | Cada fila «apunta a `/incidents/:id`» | Apunta a `/incidents/:id` más la consulta de la cola y, en Histórico, `section=history` (R44). En Monitoreo sin filtros sigue siendo `/incidents/:id` exacto |
| R21 | Bajo las filas, a la derecha, «Siguiente» | A la derecha, la navegación «Páginas de la cola», con «Anterior» y «Siguiente» (R38, R40). Con más de una página, la línea de criterio empieza con «Página N ·» (R39) |
| R25 | Conservar sin cambios «los filtros combinables y su URL», «las vistas guardadas con sus conteos y la paginación por cursor» y «la navegación al detalle y los atajos J/K/A/C y "/"» | La paginación por cursor pasa de añadir filas a páginas (R38–R43). La URL del detalle lleva la consulta y la sección (R44–R47). J/K cruzan de página (R43). El resto de R25 no cambia |
| R35 | La lógica de `apps/web/src/lib/` no cambia, salvo módulos nuevos de presentación | Además se admiten dos módulos nuevos de presentación, con unitarios: `lib/queue-pages.ts` (pila de cursores) y `lib/queue-url.ts` (rutas de la cola y del detalle). La API sigue sin cambios (pregunta E1-3). No hay rutas `/api/**` nuevas: cambiar de página usa la lista de siempre con `cursor` |
| R36 | Cambios de expectativa solo de [Tests que cambian](design.md#tests-que-cambian) | Además, los de [Tests que cambian (enmienda 1)](design.md#tests-que-cambian-enmienda-1) |
| R37 | Matriz de 152 estados, con cierre en tres fases | Matriz de 164 estados, con los 12 de [Capturas nuevas (enmienda 1)](design.md#capturas-nuevas-enmienda-1). La fase 4 se cierra cuando el humano aprueba sus capturas |
| Fuera de alcance | «Filas por página, "Page X of Y" y ordenar por columna» | Entra la paginación con «Anterior», «Siguiente» y «Página N». Siguen fuera el selector de filas por página, el total («de Y») y ordenar por columna |

- **Compatibles, sin cambio de texto:**
  - #9 R7: «al cambiar de filtro vuelve a la primera página […] permite ir a la página siguiente si existe `nextCursor`»;
  - #11 R7: «`J` selecciona la siguiente incidencia de la cola».

  La vuelta de J a la primera fila al final de la lista no estaba especificada, y R43 la retira.
- **Cierre de la feature:** la feature pasa a `done` tras la fase 4. El ajuste de la spec de #22 (pregunta 11) se redacta al cerrar la fase 4 y cuenta 164 estados en la matriz.

### Precondiciones de la fase 4

- Fase 3 cerrada (reviewer y capturas aprobadas) y fusionada en `TIV-25-ui-dashboard-redesign`.
- Enmienda 1 aprobada, con las preguntas E1-1 a E1-7 respondidas.
- Sub-rama `TIV-25-fase-4`, creada desde `TIV-25-ui-dashboard-redesign` después de fusionar la fase 3.

### Fuera de alcance de la enmienda 1

- **Cambios en la API:** total, cursor hacia atrás y `limit` distinto de 25. Entran solo si el humano elige (b) en E1-2 o E1-3.
- **Controles de página:** selector de filas por página, saltar a una página, primera y última página.
- **La página en la URL**, salvo E1-4 (b).
- **Otras listas:**
  - Guardia · Alertas, que carga todas las abiertas sin páginas (`loadOpenIncidents`);
  - Modo muro;
  - Top 10 y Reincidentes de Analítica;
  - Auditoría, que ya pagina.
- **Avisos y detalle:**
  - un aviso de altas nuevas en Histórico, que no tiene píldora;
  - la franja «Incidencia seleccionada» para una incidencia que no está en la página (H6).
- **Ordenar por columna.**

### Preguntas para el humano (enmienda 1)

- **E1-1 · Estilo de la paginación.**
  - (a) «Anterior» y «Siguiente», con «Página N» en la línea de criterio, como en Auditoría (R38–R40).
  - (b) Páginas numeradas. Sin el total, solo se podrían numerar las páginas ya visitadas y la siguiente.
  - (c) Seguir añadiendo filas con «Siguiente», y corregir solo que la señal SSE las recorte.

  *Recomendación:* (a).
  - Es lo que pidió el humano, cabe a 360 px y repite un patrón que ya existe en la app.
  - (b) muestra números de páginas que el operador no puede elegir.
  - (c) no es paginación y hace crecer la lista sin límite.

  Cualquiera de las tres vale para Monitoreo, Histórico y Guardia · Histórico, que usan el mismo componente.
- **E1-2 · Tamaño de página.**
  - (a) 25 filas fijas, como hoy, sin selector.
  - (b) Selector «Filas por página» con 25, 50 y 100 (la API admite hasta 100), recordado en el navegador.

  *Recomendación:* (a).
  - 25 filas ya ocupan más de una pantalla en escritorio.
  - Cada señal SSE recarga la página entera, y la API resuelve el catálogo fila por fila: 100 filas multiplican el coste.

  La referencia trae el selector. Con (b), R38 y R40 lo añaden y hay capturas nuevas.
- **E1-3 · Total («1–25 de N»).**
  - (a) Sin total. R35 no cambia.
  - (b) Relajar R35 con alcance acotado: un campo aditivo `total` en `GET /api/dashboard/incidents`, con un `COUNT(*)` de los mismos filtros. Toca `list-incidents.use-case.ts`, `dashboard-ports.ts`, `drizzle-dashboard-repository.ts`, el contrato de #9 y #14 y sus tests.
  - (c) Reutilizar `viewCounts` y `loadCounts()`. No sirve: dan `openCount`, que solo cuenta abiertas y en progreso. La cola lista todos los estados por defecto, y solo resueltas en Histórico.

  *Recomendación:* (a).
  - El total de una cola viva cambia con cada alta y no ayuda a decidir qué atender.
  - (b) añade un `COUNT`, con la unión lateral de la búsqueda por dirección, a cada petición y a cada señal SSE, y cambia la API dentro de una feature de presentación. Si el humano lo quiere, mejor como feature aparte.
- **E1-4 · ¿La página va en la URL?**
  - (a) No. Se conserva mientras el operador siga en la sección y la consulta, también al abrir y cerrar el detalle. Recargar o cambiar de consulta vuelve a la página 1 (R41).
  - (b) Sí, como `page=N` y el cursor.

  *Recomendación:* (a). En una cola viva, el enlace a la página 3 muestra otras incidencias minutos después. Con (b):
  - la URL lleva un cursor opaco de unos 120 caracteres;
  - «Anterior» no funciona tras recargar, porque se pierde la pila;
  - un enlace con «Mías» lleva un cursor inválido para otra persona, porque la huella del cursor incluye el usuario.
- **E1-5 · J/K en el borde de una página.**
  - (a) Cruzan de página (R43).
  - (b) Se quedan en la página: en la última fila, J vuelve a la primera de la página, como hoy; en la primera, K no hace nada.

  *Recomendación:* (a). J y K sirven para recorrer la cola con el teclado (#11 R7). Con (b), el operador llega a la fila 25 y vuelve sin aviso a la 1, y puede creer que ya revisó toda la cola.
- **E1-6 · Filtros con el detalle abierto.**
  - (a) El detalle sigue abierto, en la misma sección, y solo cambia la cola (R46).
  - (b) El detalle se cierra, y el operador se queda en su sección con los filtros nuevos (`/history?…` o `/?…`).

  *Recomendación:* (a).
  - Con una incidencia abierta, el operador busca otras del mismo rastreador o envío sin perder la que atiende.
  - La selección automática y la píldora de #19 ya conservan la consulta con el detalle abierto.
  - La fase 2 ya acepta un detalle cuya incidencia no está en la cola (H6).

  (b) también evita el salto de sección, pero obliga a volver a abrir la incidencia.
- **E1-7 · ¿Cómo sabe el detalle de qué sección viene?**
  - (a) Con el parámetro `section=history` en la URL del detalle (R44, R45).
  - (b) Con una ruta nueva, `/history/incidents/:id`.
  - (c) Solo con el estado del historial del navegador (`history.state`).

  *Recomendación:* (a). Sobrevive a la recarga y a abrir el enlace en otra pestaña, y no cambia las rutas.
  - (b) contradice «las rutas no cambian» de R8, cambia el `href` de las filas que miden los tests y exige que el servidor estático sirva la SPA en una ruta anidada.
  - (c) se pierde al copiar el enlace.

### Aprobación de la enmienda 1

- [x] El humano aprueba la enmienda 1 (fecha: 2026-12-11). Respuesta del humano: «si apruebo la enmienta», a la pregunta del leader «¿Apruebas la enmienda 1 con estas 7 recomendaciones, o quieres cambiar alguna, por ejemplo el selector de filas o el total?». Quedan aceptadas las recomendaciones (a) de E1-1 a E1-7: «Anterior» y «Siguiente» con «Página N», 25 filas fijas sin selector, sin total y sin cambios en la API, la página fuera de la URL, J/K que cruzan de página, el detalle abierto al filtrar y `section=history` en la URL del detalle.

## Enmienda 2 · Paleta Tracker México GPS (2026-12-14)

La [portada de Tracker México GPS](https://www.trackermex.com/) carga la [hoja de estilos](https://www.trackermex.com/css/style.css?16) que define morado `#4d2d6c` en `.morado`, verde `#80be48` en `.verde` y violeta `#5c498d` en bordes de formularios. Se adopta el verde de la clase de marca en lugar del tono puntual de interacción `#81bf4b`. El verde sobre blanco da 2,24:1. Se reserva para fondos oscuros o para el monograma sobre morado.

- **R48**. WHEN se carga o alterna el tema, THE SYSTEM SHALL aplicar la tabla siguiente en `apps/web/src/app.css`. Sustituye solo estas entradas de R1–R2 y añade dos tokens de marca. Se mantienen las superficies grafito y claras, la persistencia, las dimensiones y todos los colores de estado y severidad de R4 y R29.
- **R49**. WHILE se muestra el monograma TM en la cabecera, acceso o Modo muro, THE SYSTEM SHALL usar `--brand-bg` y `--brand-text`. Los botones primarios y enlaces usan el acento del tema. El foco y las gráficas siguen sus tokens al alternar tema sin recargar. La marca no se usa para codificar severidad.
- **R50**. WHILE se usa cualquiera de los temas, THE SYSTEM SHALL mantener todos los pares y umbrales de R3, exigir 4,5:1 para las letras TM y pasar la matriz R32–R37 sin nuevas excepciones. Se admite en R36 actualizar exclusivamente las expectativas de los colores modificados y las capturas correspondientes. Las pruebas conservan sus R-ids y umbrales.

| Token | Oscuro | Claro |
|---|---|---|
| `--accent` | `#80be48` | `#4d2d6c` |
| `--on-accent` | `#171224` | `#ffffff` |
| `--brand-bg` | `#80be48` | `#4d2d6c` |
| `--brand-text` | `#4d2d6c` | `#80be48` |
| `--focus`, `--chart-line` | `#cdb7f6` | `#5c498d` |
| `--chart-fill` | `rgb(205 183 246 / 35%)` | `rgb(92 73 141 / 22%)` |
| `--hover` | `#211b2a` | `#f1edf7` |
| `--selected` | `#2c2237` | `#eae4f3` |

La lavanda y los fondos de interacción son adaptaciones para el tablero. El texto oscuro `#171224` procede también de la hoja del sitio.

### Contraste calculado antes de implementar

Razones de luminancia relativa sRGB. En cada celda se indica oscuro / claro. Los seis fondos siguen el orden de R3.

| Primer plano | bg | content | panel | panel2 | hover | selected |
|---|---|---|---|---|---|---|
| text | 18,97 / 17,64 | 18,72 / 19,06 | 18,07 / 19,90 | 16,97 / 18,10 | 16,03 / 17,24 | 14,46 / 16,00 |
| muted | 7,72 / 6,85 | 7,63 / 7,41 | 7,36 / 7,73 | 6,91 / 7,03 | 6,53 / 6,70 | 5,89 / 6,22 |
| subtle | 6,18 / 5,28 | 6,10 / 5,70 | 5,88 / 5,95 | 5,53 / 5,42 | 5,22 / 5,16 | 4,71 / 4,79 |
| accent | 8,84 / 9,76 | 8,73 / 10,55 | 8,42 / 11,01 | 7,91 / 10,02 | 7,47 / 9,54 | 6,74 / 8,85 |
| crit | 11,73 / 8,58 | 11,58 / 9,27 | 11,17 / 9,68 | 10,49 / 8,80 | 9,91 / 8,39 | 8,94 / 7,78 |
| rel | 14,09 / 7,48 | 13,91 / 8,08 | 13,43 / 8,44 | 12,61 / 7,68 | 11,91 / 7,31 | 10,75 / 6,79 |
| ord | 14,24 / 7,01 | 14,06 / 7,57 | 13,56 / 7,90 | 12,74 / 7,19 | 12,04 / 6,85 | 10,86 / 6,36 |
| ok | 15,18 / 7,16 | 14,98 / 7,73 | 14,46 / 8,07 | 13,58 / 7,34 | 12,83 / 6,99 | 11,57 / 6,49 |
| line2 | 4,10 / 4,28 | 4,04 / 4,63 | 3,90 / 4,83 | 3,67 / 4,40 | 3,46 / 4,19 | 3,12 / 3,89 |
| invalid-border | 8,00 / 8,58 | 7,89 / 9,27 | 7,62 / 9,68 | 7,16 / 8,80 | 6,76 / 8,39 | 6,10 / 7,78 |
| focus | 11,03 / 6,67 | 10,89 / 7,20 | 10,51 / 7,52 | 9,87 / 6,84 | 9,32 / 6,52 | 8,41 / 6,05 |

| Par | Oscuro | Claro |
|---|---|---|
| crit, rel, ord, ok sobre su fondo | 8,64 · 9,58 · 9,20 · 8,68 | 8,21 · 7,48 · 6,88 · 7,29 |
| on-accent sobre accent | 8,16 | 11,01 |
| text sobre count-bg | 10,01 | 13,46 |
| brand-text sobre brand-bg | 4,92 | 4,92 |
| chart-line sobre panel | 10,51 | 7,52 |
| Pin crit, rel, ord frente a su halo | 11,73 · 14,09 · 14,24 | 9,68 · 8,44 · 7,90 |
| Rellenos frente a tesela #dce5d8 | 1,31 · 1,09 · 1,08 | 7,48 · 6,53 · 6,11 |
| Halo frente a tesela | 15,31 | 1,29 |

R3 comprueba el mayor contraste exterior entre relleno y halo por pin. La barra de selección usa las columnas selected y panel de accent. El contraste mínimo de texto es 4,71:1 y el de controles es 3,12:1.

### Verificación prevista

En `ui-dashboard-redesign.spec.ts`, R48 comprueba los valores resueltos junto a R1 y R2. R49 inspecciona el monograma en las tres vistas y los cambios de tema en controles y gráficas. R50 amplía la prueba de pares de R3 con el monograma. Regenerar la matriz con axe y someterla a revisión técnica y aprobación visual humana.

- [x] Aprobado por humano (enmienda 2, R48–R50) el 2026-12-14. Respuesta textual del usuario en la sesión de Codex «Sí, apruebo la enmienda 2 y su integración». Esta aprobación permite actualizar los colores en los 164 estados. La aprobación visual final de R37 se registra por separado.
