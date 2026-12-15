---
feature: "ui-dashboard-redesign"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[ui-dashboard-redesign]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y siempre tiene los mismos 3 sub-items, en este orden. Ver [[design]] para las técnicas.
> Los tests nombran el R-id con el número de la feature (`R1 (#25): …`). Salvo que se diga otra cosa, van en `apps/web/tests/ui-dashboard-redesign.spec.ts`.
> **Precondiciones:** #24 en `done` y fusionada; rama `TIV-25-ui-dashboard-redesign` desde `main`; spec aprobada y preguntas respondidas. Si el humano elige una opción distinta de la recomendada, `spec_author` ajusta antes los requisitos afectados.
> **Entrega en cuatro fases tras las enmiendas.** Cada fase
> - pasa `./init.sh` completo: unitarios, integración, e2e, lint, `fmt:check` y typecheck;
> - no cambia expectativas de tests fuera de [Tests que cambian](design.md#tests-que-cambian) (R36);
> - regenera la matriz de capturas para que el humano la apruebe (R37).
>
> Todo archivo nuevo o modificado importa `apps/web/src` con `@/` y pasa `pnpm fmt:check`.
> La evidencia de cada fase (capturas revisadas, mediciones y aprobación) se anota en `progress/impl_ui-dashboard-redesign.md`.

Las casillas históricas de las fases 1 y 2 se conciliaron al cierre con los informes de implementación, las revisiones y el [registro de aprobaciones](../../progress/impl_ui-dashboard-redesign.md). Las excepciones temporales de capturas y movimiento se resolvieron en las fases siguientes. La enmienda 1 amplió la matriz final a 164 estados.

## Fase 1 — Tokens y estructura (PR 1)

### R37 (preparación) — generador versionado de la parte B y línea de base de #20

- [x] (1) Escribir `apps/web/tests/ui-redesign-b.spec.ts`:
  - genera los 50 estados de la parte B con `verify()` (desbordes, axe y captura), a partir de la fixture común;
  - añade el test `R37 (#25): la carpeta de capturas coincide con la matriz`, que compara la lista de PNG de `screenshots/ui-redesign/` con la de [Matriz de capturas](design.md#matriz-de-capturas).

  Rojo: el archivo no existe y faltan los 16 estados nuevos.
- [x] (2) Implementación mínima:
  - extraer la fixture de `ui-redesign-a.spec.ts` a `apps/web/tests/helpers/visual/fixture.ts`, con reloj fijo, datos anonimizados, SSE simulado, teselas locales, `document.fonts.ready`, movimiento reducido y `GET /api/analytics` simulado en todas las rutas;
  - usarla desde los dos generadores;
  - generar la parte B **antes de tocar estilos**. Es la línea de base con el aspecto de #20 para comparar antes y después. Los 16 estados nuevos se generan desde la fase 2.
- [x] (3) Refactor con los tests en verde. `ui-redesign-a.spec.ts` no cambia sus expectativas. Anotar las diferencias entre la parte B regenerada y los PNG de #20 (alto de `cierre-guiado` y datos del script original).

### R36 — `ui-theme.spec.ts` sin CSSOM

- [x] (1) Escribir `R36 (#25): ningún test lee el CSSOM`. Recorre `apps/web/tests/**/*.ts`, salvo el propio archivo, y busca `styleSheets`, `cssRules` y `cssText`. Rojo: `ui-theme.spec.ts` ~L66–103.
- [x] (2) Reescribir el test de tokens de `ui-theme.spec.ts` con `getComputedStyle` sobre elementos reales (`body`, un `.chip`, `.panel`, `.sev`, `[data-testid="kpi-valor"]`), **todavía con los valores de #20**. Debe quedar en verde sin tocar `app.css`.
- [x] (3) Refactor con los tests en verde. Los valores nuevos entran con R5 y R6, que son los únicos que cambian este test.

### R1 — tokens oscuros

- [x] (1) Escribir `R1 (#25): tokens del tema oscuro`. Resuelve cada token de la tabla en tema oscuro y lo compara con la tabla. Busca colores literales (hex, `rgb(`, `hsl(`) en `apps/web/src/**/*.{svelte,ts}`, sin `*.test.ts`, que no sean el repliegue de un `var()`, y espera 0. Los repliegues de `var()` son de #22 (R12). Rojo: valores de #20, tokens nuevos sin definir y 8 literales (`#2563eb` y dos repliegues de JS en `Detail.svelte`, cuatro repliegues de pines en `OpenAlertsMap.svelte` y el fondo de `GuidedCloseDialog.svelte`).
- [x] (2) Implementación mínima:
  - valores oscuros y tokens nuevos en `app.css`;
  - `lib/theme-colors.ts`, extraído del patrón de `Analytics.svelte`;
  - la gráfica de lecturas, los pines y los diálogos pasan a tokens, sin repliegues literales en JS.
- [x] (3) Refactor con los tests en verde. Cambiar la expectativa de `ops-readonly.spec.ts` a `rgb(161, 161, 170)` (única línea, con su comentario) y anotar el cambio en la evidencia.

### R2 — variante clara y selector

- [x] (1) Escribir `R2 (#25): tokens del tema claro y respuesta al puntero`. Hace lo mismo que R1 tras pulsar «Cambiar a tema claro», y comprueba `--hover ≠ --panel`, `--hover ≠ --panel2` y `--selected ≠ --hover`. Rojo: hoy `--hover` y `--panel2` son iguales en claro (A-12).
- [x] (2) Valores claros en `[data-theme='light']`.
- [x] (3) Refactor con los tests en verde. El test de alternar y persistir de `ui-theme.spec.ts` sigue igual.

### R3 — contraste medido

- [x] (1) Escribir `R3 (#25): contraste de los pares de token en ambos temas`. Resuelve los tokens a `rgb` con una sonda, calcula la razón WCAG de cada par de [Contraste medido](design.md#contraste-medido) y exige ≥ 4,5 en texto y ≥ 3 en gráficos. Rojo: los pares nuevos no existen hasta R1 y R2.
- [x] (2) Ajustar los valores si alguna medida en el navegador queda por debajo. Cualquier cambio de valor se anota y se actualiza la tabla de `design.md` vía `spec_author`.
- [x] (3) Refactor con los tests en verde. El cálculo de contraste va a `tests/helpers/contrast.ts` si lo usan R3 y R29.

### R4 — severidad y estado con texto

- [x] (1) Escribir `R4 (#25): severidad y atención con nombre visible y aspecto único`:
  - en Monitoreo, Detalle, Guardia (390 px), Modo muro y Catálogo, cada etiqueta de severidad tiene texto («Crítica», «Relevante» u «Ordinaria»), `data-severity` y el mismo `border-radius`, `font-size` y fondo por severidad;
  - las píldoras «Sin atender», «En progreso» y «Resuelta» tienen icono y el mismo tamaño y peso.

  Rojo: hay tres estilos de severidad y «Sin atender» pesa menos.
- [x] (2) Clases `.sev` (con `data-severity`), `.tag` y `.tag-status` en `app.css`, aplicadas en Console, Detail, GuardMobile, Wall, OpenAlertsMap (leyenda) y Admin (catálogo).
- [x] (3) Refactor con los tests en verde. Borrar las reglas de severidad locales que quedan sin uso.

### R5 — tipografía

- [x] (1) Escribir `R5 (#25)`:
  - fuentes cargadas: Inter 400, 500 y 600; Plex Mono 400 y 600;
  - ninguna petición a otro host;
  - en Monitoreo, Detalle, Analítica y Administración, a 390 y 1440 px, todo elemento con texto, fuera de `.leaflet-container`, tiene `font-size` de la escala y ≥ 12 px;
  - con `document.documentElement.style.fontSize = '20px'`, `body` mide 17,5 px y no hay desbordes.

  Actualizar `ui-theme.spec.ts` a 28 px e Inter en `kpi-valor`, y al test de fuentes nuevo. Rojo: Plex Sans, 11 px en `.sev` y `font-size` en px.
- [x] (2) Implementación mínima:
  - `@fontsource/inter` en `apps/web/package.json` y el lockfile;
  - imports en `main.ts`, quitando Plex Sans y Plex Mono 500;
  - tokens de tipo en `app.css`;
  - los `font-size` de los componentes pasan a tokens en `rem`.
- [x] (3) Refactor con los tests en verde. `ui-console.spec.ts` (R1) cambia a 28 px. Anotar el peso de las fuentes en el build antes y después.

### R6 — geometría y movimiento

- [x] (1) Escribir `R6 (#25)`:
  - radios por tipo de elemento (tarjeta 12, botón 10, campo 8, etiqueta 7, contador 999);
  - en la matriz, `border-radius` dentro de {0, 7, 8, 10, 12, 14, 999 px, 50 %}, salvo Leaflet y uPlot;
  - con movimiento reducido, `transition-duration` de 0 s en un enlace de navegación, un botón y una fila;
  - alto ≥ 44 px en el catálogo de controles a 390 y 1440 px.

  Actualizar `ui-theme.spec.ts` a tarjeta 12, botón de grupo segmentado 7 y etiqueta 7. Rojo: radios 6, 8 y 4 de #20.
- [x] (2) Tokens de radio, espaciado y movimiento en `app.css`; aplicar en los componentes.
- [x] (3) Refactor con los tests en verde. Borrar los valores sueltos sustituidos.

### R7 — barra lateral

- [x] (1) Escribir `R7 (#25): barra lateral a 1280, 1440 y 1920 px`:
  - un solo `banner`, de 232 ± 1 px, con la marca y la navegación;
  - `main` a su derecha;
  - tras `window.scrollTo(0, 1000)`, la barra sigue dentro de la ventana.

  Rojo: hoy la cabecera es horizontal.
- [x] (2) Rejilla `.app` y `header.app-sidebar` (`sticky`) en `App.svelte` y `app.css`.
- [x] (3) Refactor con los tests en verde. Si conviene, extraer `components/shell/Sidebar.svelte`.

### R8 — navegación «Vistas» única por rol

- [x] (1) Escribir `R8 (#25): navegación por rol`:
  - sin sesión, con monitorista y con admin, a 1440 px y a 390 px con el panel abierto;
  - exactamente una `navigation` «Vistas» visible;
  - orden de los elementos, `aria-current` en `/`, `/incidents/:id`, `/history` y `/analytics`;
  - «Administración» solo con admin, y cada elemento navega.

  Rojo: hoy hay tres navegaciones «Vistas» (A-24).
- [x] (2) Una sola instancia de la navegación, con iconos de línea. Se eliminan la del pie y la duplicada del menú móvil.
- [x] (3) Refactor con los tests en verde. Actualizar `ui-paginas.spec.ts` ~L54 (enlace en el `banner`, no en el pie) y anotarlo.

### R9 — bloque de sesión

- [x] (1) Escribir `R9 (#25)`:
  - a 1440 px, el bloque está al pie de la barra lateral;
  - a 1024 px, en la barra superior sin abrir el panel;
  - a 390 px, el botón en la barra y el aviso dentro del panel;
  - sin sesión, «Iniciar sesión» lleva a `/login?next=…`; con sesión, la inicial, «correo · rol» y «Salir».

  Rojo: hoy el bloque está en la cabecera horizontal.
- [x] (2) Bloque de sesión en la barra lateral y en la barra superior. El aviso «Permisos insuficientes» se mueve al principio de `main`.
- [x] (3) Refactor con los tests en verde. `auth-session.spec.ts` sigue igual.

### R10 — cabecera de sección

- [x] (1) Escribir `R10 (#25)`. Por cada ruta de [Títulos de sección](design.md#títulos-de-sección):
  - un solo `heading` de nivel 1, con su texto;
  - herramientas en orden: webhook, Voz (solo ≥ 1280 px), «Actualizar ahora», «Avisos» y tema;
  - el panel «Avisos» conserva todo su contenido.

  Rojo: hoy hay dos `h1` por pantalla.
- [x] (2) `div.section-header` al principio de `main`, con el título según la ruta. Los `h1` de las páginas pasan a `h2` o se eliminan, según la tabla.
- [x] (3) Refactor con los tests en verde. `audible-alerts.spec.ts`, `prototype-extras-console.spec.ts` y `ui-a11y.spec.ts` siguen igual.

### R11 — panel «Vistas» por debajo de 1280 px

- [x] (1) Escribir `R11 (#25)`, a 390 y 1024 px:
  - solo con teclado: abrir, ver «Modo muro», cerrar con Escape y volver el foco al botón;
  - elegir «Histórico» navega y cierra;
  - un clic fuera cierra;
  - ningún elemento `position: fixed` pegado al borde inferior, salvo «Guardia móvil» a ≤ 480 px.

  Rojo: hoy es `<details>` y a ≤ 767 px hay barra inferior.
- [x] (2) Botón «Vistas» con `aria-expanded` y `aria-controls`, y panel con `--backdrop`. Se retiran `#site-menu` y la barra inferior del shell, y `navigate()` cierra el panel nuevo.
- [x] (3) Refactor con los tests en verde. El paso del menú de `ui-redesign-a.spec.ts` sigue igual.

### R12 — altura de la barra superior en móvil

- [x] (1) Escribir `R12 (#25)`. A 360 × 800 y 390 × 844, con y sin sesión, en Guardia, Monitoreo con detalle, Analítica y Administración, el borde inferior de la cabecera de sección queda a ≤ 168 px. Rojo: hoy unos 237 px.
- [x] (2) Barra superior compacta (solo el logotipo a ≤ 767 px) y herramientas que pasan a una segunda fila.
- [x] (3) Refactor con los tests en verde. Anotar la altura medida en cada caso.

### R13 — panel principal y márgenes

- [x] (1) Escribir `R13 (#25)`, en los seis anchos de la matriz:
  - caja y radio del panel principal (encajado a 8 px a ≥ 768 px; a todo el ancho por debajo);
  - margen izquierdo igual al derecho (± 1 px) en Monitoreo con detalle, Histórico, Analítica y Administración;
  - a 390 px, en el detalle solo, la franja y las tarjetas empiezan a 16 px.

  Rojo: el detalle móvil no tiene margen (A-03) y los márgenes de 1920 no cuadran (D-11).
- [x] (2) `div.app-panel`, relleno común del contenido y tarjetas `.card`.
- [x] (3) Refactor con los tests en verde. Borrar los márgenes propios de `Console.svelte`.

### R14 — pie sin navegación

- [x] (1) Escribir `R14 (#25)`: el `footer` no contiene enlaces; contiene «En vivo (SSE)» o «Reconectando» y «J/K». Rojo: hoy contiene la navegación.
- [x] (2) Pie de una línea dentro del panel principal.
- [x] (3) Refactor con los tests en verde. `ui-console.spec.ts` (R1, pie) sigue igual.

### R15 — Login sin shell

- [x] (1) Escribir `R15 (#25)`, a 360, 390 y 1440 px:
  - no hay navegación «Vistas» ni «Actualizar ahora»;
  - la marca aparece una vez, con «Vista pública · solo lectura»;
  - tarjeta de ≤ 440 px centrada, selector de tema y «Volver al tablero público →».

  Rojo: hoy Login va dentro del chrome completo (C-27).
- [x] (2) `App.svelte` no monta el shell en `/login`. `Login.svelte` lleva su marca, su aviso público y el selector de tema.
- [x] (3) Refactor con los tests en verde. `ui-login.spec.ts`, `auth-session.spec.ts` y el Login de `ui-a11y.spec.ts` siguen igual.

### R16 — controles comunes

- [x] (1) Escribir `R16 (#25)` sobre el catálogo de [Controles comunes](design.md#controles-comunes), en ambos temas:
  - el estado seleccionado o pulsado tiene fondo `--selected` en navegación, «Vistas guardadas», «Filtrar por estado», «Periodo», sensor, modalidad de avisos, pestaña de Guardia y sección de Administración;
  - `:focus-visible` da 2 px sólido `--focus`, separado 2 px;
  - altura ≥ 44 px;
  - las cajas de los botones de sensor no se tocan;
  - el indicador del webhook no tiene borde.

  Rojo: seis estilos de seleccionado y sensores pegados.
- [x] (2) Clases `.btn`, `.btn-primary`, `.btn-icon`, `.field`, `.segmented`, `.nav-item`, `.card`, `.tag` y `.count` en `app.css`, aplicadas en todos los componentes. Las reglas nuevas no usan selectores por `aria-label`.
- [x] (3) Refactor con los tests en verde. Borrar las reglas de botón locales sustituidas y anotar cuántas quedan.

### Cierre de la fase 1

- [x] Ejecutar R32–R36 sobre todas las pantallas: axe y desbordes de la matriz, R33 a 320 px y R34 con CLS. Anotar las mediciones.
- [x] Regenerar la matriz completa y presentar al humano el antes (línea de base de #20) y el después.
- [x] Revisión del reviewer y aprobación humana de las capturas de la fase 1, anotada con fecha.

## Fase 2 — Monitoreo, Histórico y detalle (PR 2)

### R17 — tarjetas de KPI

- [x] (1) Escribir `R17 (#25)`, a 390, 1024, 1440 y 1920 px:
  - seis tarjetas en orden, con «Etiqueta: valor»;
  - «N sin atender» y «meta [X min]»;
  - «Fuera de meta» con `overTarget`, fuera de `.kpi-valor`;
  - filas por coordenada vertical: 2-2-2, 3-3, 3-3 y 6.

  Rojo: hoy es una tira de seis.
- [x] (2) `KpiStrip.svelte` con tarjetas separadas, `container-type` y la rejilla 2 / 3 / 6.
- [x] (3) Refactor con los tests en verde. `console-triage-fixes.spec.ts` (R3) sigue igual.

### R18 — sin insignias de tendencia

- [x] (1) Escribir `R18 (#25)`. En Monitoreo, Histórico, Analítica y Modo muro, ninguna tarjeta de KPI contiene un porcentaje con signo ni un icono de tendencia (`[data-trend]`, flechas). Rojo: ninguno. Es un test de guarda, y se comprueba que falla insertando una insignia a mano.
- [x] (2) Nada que implementar más allá de R17.
- [x] (3) Refactor con los tests en verde.

### R19 — gráfica de Monitoreo

- [x] (1) Escribir `R19 (#25)` con `/api/analytics` simulado:
  - la primera petición lleva `period=7d`, y «Hoy» pide `period=today`;
  - una respuesta lenta anterior no sustituye a la vigente;
  - una señal SSE provoca otra petición, y varias seguidas, como mucho dos;
  - los estados «Cargando gráfica…», «Ninguna incidencia en el periodo» y «Gráfica no disponible» con «Volver a cargar la gráfica»;
  - tabla oculta con las horas;
  - `data-drawn-theme` cambia al alternar el tema;
  - la región no existe con una incidencia abierta ni a ≤ 480 px.

  Rojo: la gráfica no existe.
- [x] (2) Implementación mínima:
  - extraer `components/HourlyChart.svelte` de `Analytics.svelte`;
  - en `Console.svelte`, la carga con `LatestRequest`, el grupo «Periodo de la gráfica» y la recarga coalescida con `reloadToken`;
  - alto reservado de 260 px.
- [x] (3) Refactor con los tests en verde. `Analytics.svelte` usa el componente y `analytics.spec.ts` sigue igual. Medir el tiempo de `/api/analytics?period=30d` en la base de prueba y anotarlo (RD5).

### R20 — cola en tabla

- [x] (1) Escribir `R20 (#25)`:
  - a 1440 px sin selección: `.q-head` visible con seis encabezados en orden; cada celda alineada con su encabezado (± 1 px); cada dato del fixture; el tipo una sola vez por fila; un clic en la celda del rastreador navega al detalle;
  - a 390 px (Histórico de Guardia) y a 1440 px con selección: `.q-head` oculto, filas etiquetadas y sin desbordes;
  - cada `a.q-row` conserva `aria-label` igual al UUID.

  Rojo: hoy la fila es una tarjeta y repite el tipo.
- [x] (2) `.q-head` y filas con `subgrid` en `Console.svelte`, y consulta de contenedor a 46rem para las filas etiquetadas. Se quita «Tipo» de los metadatos.
- [x] (3) Refactor con los tests en verde. `r7-list`, `r12-keyboard`, `dashboard-filters`, `console-triage-fixes` y `prototype-extras-console` siguen igual.

### R21 — herramientas de la cola

- [x] (1) Escribir `R21 (#25)`:
  - orden de `h2`, «Vistas guardadas», «Exportar Excel», búsqueda, «Filtrar por estado» y «Filtros avanzados» (en Histórico) y «Nueva incidencia», por posición;
  - la línea de criterio y «Siguiente» quedan bajo las filas;
  - «Sin incidencias» en un recuadro discontinuo.

  Rojo: hoy los controles van fuera de una tarjeta.
- [x] (2) Cabecera de la tarjeta de la cola y pie de la lista.
- [x] (3) Refactor con los tests en verde. `dashboard-filters`, `dashboard-export`, `prototype-extras-console`, `r7-list` y `r11-states` siguen igual.

### R22 — marca de la fila abierta

- [x] (1) Volver a ejecutar `console-triage-fixes.spec.ts` y `prototype-extras-console.spec.ts` sobre la tabla y las filas etiquetadas. Añadir `R22 (#25): marca en tabla y en filas etiquetadas`, que comprueba `--selected` y la barra a 1440 px en tabla y a 1280 px en filas etiquetadas, sin cambio de `paddingLeft` ni de la posición de `.row-top`. Rojo: la tabla aún no existe hasta R20.
- [x] (2) Conservar las reglas de #21 sobre `a.q-row`. Comprobar que `subgrid` no anula `box-shadow` ni el contorno.
- [x] (3) Refactor con los tests en verde.

### R23 — Monitoreo con una incidencia abierta

- [x] (1) Escribir `R23 (#25)`:
  - a 768 y 1024 px, el detalle empieza en el borde izquierdo del contenido y tiene su ancho (± 1 px);
  - a 1280 y 1440 px, la cola está a la izquierda del detalle y el contexto debajo;
  - a 1920 px, tres columnas;
  - sin gráfica en ningún ancho.

  Rojo: hoy hay una columna vacía de 260–300 px (UI-04).
- [x] (2) Áreas de rejilla de `.console`, `display: none` de `.col-queue` por debajo de 1280 px y `grid-column: 1 / -1` del detalle.
- [x] (3) Refactor con los tests en verde. `ui-responsive.spec.ts` sigue igual. Actualizar `ui-console.spec.ts` (R1) según [Tests que cambian](design.md#tests-que-cambian).

### R24 — detalle en tarjetas

- [x] (1) Escribir `R24 (#25)`:
  - con una incidencia vencida, el color de «Tiempo sin cerrar» es `--crit`;
  - las cajas de los botones de sensor no se tocan;
  - la gráfica de lecturas cambia de color al alternar el tema;
  - `elementFromPoint` en el centro de la atribución del mapa de contexto devuelve su enlace.

  Rojo: A-10, A-19, `#2563eb` y A-06.
- [x] (2) Tarjetas `.card` en `Detail.svelte`, acciones del catálogo, la clase de tardío propia, `.segmented` para el sensor y `isolation: isolate` en `ContextPanel`.
- [x] (3) Refactor con los tests en verde. `r8-detail`, `ops-actions`, `ops-readonly`, `audit-tive-live`, `console-triage-fixes` y `tive-location-mapping` siguen igual.

### R25 — funciones conservadas

- [x] (1) Ejecutar las suites de [Tests que siguen igual](design.md#tests-que-siguen-igual) sobre el código de la fase 2. Cualquier fallo es rojo.
- [x] (2) Corregir la presentación hasta que pasen, sin tocar sus expectativas.
- [x] (3) Refactor con los tests en verde.

### Cierre de la fase 2

- [x] Generar los 16 estados nuevos en `ui-redesign-b.spec.ts` y regenerar la matriz completa. El test de la carpeta de capturas (R37) pasa.
- [x] R32–R36 en verde en Monitoreo, Histórico y detalle, con las mediciones de CLS anotadas.
- [x] Revisión del reviewer y aprobación humana de las capturas de la fase 2, anotada con fecha.

## Fase 3 — Resto de pantallas y cierre (PR 3)

### R26 — Analítica

- [x] (1) Escribir `R26 (#25)`:
  - orden de las tarjetas;
  - siete KPIs en 4 + 3 a 1024 y 1440 px;
  - `HourlyChart` y su tabla;
  - barras con el color y el nombre de cada severidad;
  - Top 10 y Reincidentes con filas etiquetadas por debajo de 37rem.

  Rojo: hoy los KPIs van en otra rejilla.
- [x] (2) Tarjetas y rejilla en `Analytics.svelte`.
- [x] (3) Refactor con los tests en verde. `analytics`, `analytics-a11y` y el paso de Analítica de `ui-redesign-a` siguen igual.

### R27 — Administración

- [x] (1) Escribir `R27 (#25)`:
  - «Administración» como `h1` de la cabecera;
  - las secciones forman un grupo segmentado que se ajusta en varias líneas a 390 px, sin desbordes, con `href` y `aria-current`;
  - contenido en tarjetas;
  - «Volver al listado» de 44 px.

  Rojo: hoy la navegación de secciones es otra.
- [x] (2) `Admin.svelte` con el catálogo de controles y tarjetas.
- [x] (3) Refactor con los tests en verde. `admin-catalog`, `reconciliation`, `audit-tive-live`, `ui-paginas` y `ui-redesign-a` siguen igual.

### R28 — Modo muro

- [x] (1) Escribir `R28 (#25)` a 1920 × 1080 con los mínimos de [Escala del Modo muro](design.md#escala-del-modo-muro): cinco KPIs en una fila y `scrollHeight` ≤ 1080. Rojo: hoy la cifra mide 40 px y la lista 13–16 px.
- [x] (2) Tokens `--type-wall-*` y la rejilla de `Wall.svelte` a ≥ 1440 px.
- [x] (3) Refactor con los tests en verde. `ui-extensions` y `ui-redesign-a` (muro y estabilidad) siguen igual. Anotar cuántas críticas caben a 1920 × 1080 (RD11). Caben 4 enteras (105 px cada una en una lista de 40vh = 432 px, medido con 10 críticas); el resto se desplaza dentro de la lista.

### R29 — pines con contorno

- [x] (1) Escribir `R29 (#25)` en Modo muro y Guardia · Mapa, en ambos temas:
  - relleno y trazo computados de cada pin;
  - razones frente a `#dce5d8` y frente al contorno;
  - alternar el tema y volver a medir sin recargar.

  Rojo: 1,08–1,31 en oscuro (A-05).
- [x] (2) `--pin-halo` en `OpenAlertsMap.svelte` con `lib/theme-colors.ts` y estilo de los marcadores al cambiar `data-theme`.
- [x] (3) Refactor con los tests en verde. Reutilizar `tests/helpers/contrast.ts`.

### R30 — Guardia

- [x] (1) Escribir `R30 (#25)` a 390 px:
  - una sola barra fija inferior («Guardia móvil»);
  - «Atender» primario y «Ver detalle», ambos de 44 px;
  - la pestaña activa con `--selected`;
  - la etiqueta de severidad común.

  Rojo: hoy el aspecto de las tarjetas es otro.
- [x] (2) `GuardMobile.svelte` con tarjetas y el catálogo.
- [x] (3) Refactor con los tests en verde. `ui-extensions`, `r12-keyboard`, `dashboard-a11y` y `console-triage-fixes` (Guardia) siguen igual.

### R31 — diálogos

- [x] (1) Escribir `R31 (#25)`:
  - estilos computados del diálogo de sesión y del cierre guiado: fondo `--panel`, borde `--line`, radio 14 y título con el mismo `font`;
  - `::backdrop` con `--backdrop`.

  Rojo: dos fondos literales y títulos dispares (C-28).
- [x] (2) Estilos comunes de diálogo en `app.css`, aplicados en `App.svelte` y `GuidedCloseDialog.svelte`.
- [x] (3) Refactor con los tests en verde. Los e2e de ambos diálogos siguen igual.

## Transversal (se verifica en las cuatro fases)

### R32 — accesibilidad

- [x] (1) Escribir `R32 (#25): orden de tabulación` a 1440 y 390 px, según [design](design.md#accesibilidad-y-responsive-r32r34). `verify()` exige axe sin `serious` ni `critical` y, como mucho, un `banner`, un `main` y un `h1`. Rojo: hoy hay dos `h1` y tres navegaciones.
- [x] (2) Corregir lo que salga en cada fase.
- [x] (3) Refactor con los tests en verde. `ui-a11y`, `dashboard-a11y` y `analytics-a11y` siguen igual.

### R33 — responsive y reflujo

- [x] (1) Escribir `R33 (#25)` a 320 px en Monitoreo (detalle) e Histórico: sin desplazamiento horizontal del documento ni de ningún contenedor. La matriz ya mide los desbordes.
- [x] (2) Corregir lo que salga en cada fase.
- [x] (3) Refactor con los tests en verde.

### R34 — movimiento y estabilidad

- [x] (1) Escribir `R34 (#25)`. CLS con `PerformanceObserver` en Monitoreo (con la gráfica), Histórico y Analítica, a 390 y 1440 px: tres repeticiones, el mayor valor ≤ 0,10. Con movimiento reducido, ninguna `transition-property` incluye propiedades de geometría.
- [x] (2) Reservas de alto: gráfica, KPIs y panel «Vistas» superpuesto.
- [x] (3) Refactor con los tests en verde. Anotar las mediciones.

### R35 — sin cambios de API ni de lógica

- [x] (1) Escribir `R35 (#25)`. Recoge las rutas `/api/**` pedidas al cargar Monitoreo y abrir una incidencia, y las compara con la lista de hoy más `/api/analytics`. Rojo: la gráfica aún no existe (pasa a verde en la fase 2).
- [x] (2) Comprobar en cada PR que `git diff --name-only main...HEAD -- apps/api packages` sale vacío y que `apps/web/src/lib/` solo añade `theme-colors.ts`.
- [x] (3) `./init.sh` completo del implementer y del reviewer en cada fase.

### R36 — cambios de expectativa acotados

- [x] (1) El test de la fase 1 (sin CSSOM) más la revisión del diff de `apps/web/tests/` contra [Tests que cambian](design.md#tests-que-cambian).
- [x] (2) Cada cambio de expectativa se anota en la evidencia con su fila de la tabla.
- [x] (3) El reviewer rechaza cualquier cambio fuera de la tabla.

### R37 — evidencia y aprobación

- [x] (1) El test de la carpeta de capturas (preparación de la fase 1) pasa con los 152 estados.
- [x] (2) Actualizar `docs/design/maqueta.md`: `specs/ui-dashboard-redesign/` es la referencia vigente, y la maqueta anterior queda como histórica.
- [x] (3) Registro de aprobaciones de las tres fases en `progress/impl_ui-dashboard-redesign.md`. Después, pedir a `spec_author` el ajuste de la spec de #22 ([lista](design.md#ajustes-que-necesitará-la-spec-de-22)).

## Fase 4 — Enmienda 1 (PR 4)

> Requisitos R38–R47 y modificaciones de [requirements.md § Enmienda 1](requirements.md#enmienda-1-2026-12-11-cola-paginada-y-filtros-sin-cambio-de-ruta). Técnicas en [design.md § Enmienda 1](design.md#enmienda-1-cola-paginada-y-filtros-sin-cambio-de-ruta).
> **Precondiciones:**
> - fase 3 cerrada y fusionada en `TIV-25-ui-dashboard-redesign`;
> - enmienda 1 aprobada por el humano, con las preguntas E1-1 a E1-7 respondidas;
> - sub-rama `TIV-25-fase-4`.
>
> Si el humano elige una opción distinta de la recomendada, `spec_author` ajusta antes estas tareas.
> **El PR** `feat(ui-dashboard-redesign): cola paginada y filtros sin cambio de ruta (fase 4)`:
> - pasa `./init.sh` completo;
> - solo cambia las expectativas de [Tests que cambian](design.md#tests-que-cambian) y de [Tests que cambian (enmienda 1)](design.md#tests-que-cambian-enmienda-1);
> - genera los 12 estados nuevos de la matriz, que pasa a 164, para que el humano los apruebe.
>
> Salvo que se diga otra cosa, los tests nuevos van en `apps/web/tests/ui-dashboard-redesign.spec.ts`, con la fixture común y `/api/dashboard/incidents` simulado en tres páginas: 25, 25 y 10 filas, con los cursores `c1` y `c2`.

### R38 — la cola pagina

- [x] (1) Escribir `R38 (#25): «Anterior» y «Siguiente» muestran una página cada vez y solo piden la lista`, según la verificación de R38:
  - estado de los botones en las páginas 1, 2 y 3;
  - `cursor`, filtros y `limit=25` de cada petición;
  - ninguna petición a `/api/dashboard/kpis` ni a `/api/analytics` al cambiar de página;
  - una sola petición con dos pulsaciones y la respuesta retenida;
  - sin navegación con una sola página.

  Rojo: hoy «Siguiente» añade filas (50 tras pulsarlo), no existe «Anterior» y cada página vuelve a pedir los KPIs y los conteos.
- [x] (2) Implementación mínima en `Console.svelte`:
  - la pila de cursores (o `lib/queue-pages.ts` con sus unitarios);
  - `load()` partido en la recarga completa y el cambio de página;
  - la bandera de carga con `aria-disabled`;
  - `nav` «Páginas de la cola».

  Se retira `more()`.
- [x] (3) Refactor con los tests en verde. `r7-list.spec.ts` sigue igual.

### R39 — «Página N», anuncio y foco

- [x] (1) Escribir `R39 (#25): «Página N» en la línea de criterio y foco en la primera fila de la página nueva`:
  - el texto de la línea en las páginas 1, 2 y 3, y con una sola página;
  - el foco y la caja de la primera fila tras «Siguiente» y tras «Anterior»;
  - el nombre de la navegación y que nada lleva `aria-current`.

  Rojo: la línea no dice la página y el foco se queda en el botón.
- [x] (2) Implementación mínima:
  - el prefijo «Página N ·» en `p.active-criterion`;
  - foco y `scrollIntoView({ block: 'nearest' })` en la primera `a.q-row` tras el cambio, instantáneo con movimiento reducido.
- [x] (3) Refactor con los tests en verde. Cambiar `R21 (#25)` a `'Página 1 · 2 en lista'` (única línea) y anotarlo con su fila de [Tests que cambian (enmienda 1)](design.md#tests-que-cambian-enmienda-1).

### R40 — presentación del pie

- [x] (1) Escribir `R40 (#25): pie de la cola a 360, 768, 1280 y 1440 px, con y sin detalle, en ambos temas`. Comprueba:
  - el alto de 44 px, el borde `--outline` y el fondo transparente;
  - la opacidad 0,5 del botón deshabilitado;
  - «Siguiente» a 32 px o menos del borde derecho de la tarjeta;
  - que no se solapa con la línea de criterio y que no hay desbordes.

  Rojo: no hay navegación.
- [x] (2) Estilos de `.q-foot` y de la navegación: `margin-left: auto`, ajuste en dos líneas y chevrons de 16 px.
- [x] (3) Refactor con los tests en verde. Borrar la regla `.q-foot .btn` que queda sin uso.

### R41 — la página se conserva con el detalle

- [x] (1) Escribir `R41 (#25): la página se conserva al abrir y cerrar el detalle, y vuelve a la 1 al cambiar de consulta`, según la verificación de R41, a 1440 y 1024 px.

  Rojo: abrir una fila monta otra `Console` y la cola vuelve a la página 1.
- [x] (2) Implementación mínima:
  - `App.svelte` monta una sola `Console` a más de 480 px para `/`, `/history` y `/incidents/:id`, dentro de `{#key queueSection()}`;
  - `Console.svelte` compara la consulta normalizada, sin `section`.
- [x] (3) Refactor con los tests en verde. Siguen igual:
  - `prototype-extras-console.spec.ts` (#19 R4 y R5) y `console-triage-fixes.spec.ts`;
  - `R19`, `R23` y `R35 (#25)`.

  Anotar las peticiones de abrir y cerrar el detalle antes y después.

### R42 — tiempo real en la página N

- [x] (1) Escribir `R42 (#25): las señales SSE, «Actualizar ahora» y «Reintentar» recargan la página actual`, según la verificación de R42:
  - señal y botón en la página 2;
  - error y «Reintentar»;
  - página 2 vacía;
  - respuesta `400`;
  - alta en la página 1 con la píldora en Monitoreo.

  Rojo: hoy cualquier recarga vuelve a las 25 primeras filas.
- [x] (2) La recarga completa usa el último cursor de la pila. Con la página vacía, quita el último cursor y repite. Con un `400`, vuelve a `[null]`.
- [x] (3) Refactor con los tests en verde. `r10-live.spec.ts` y `r11-states.spec.ts` siguen igual.

### R43 — J/K en el borde

- [x] (1) Escribir `R43 (#25): J y K cruzan el borde de la página`, a 1440 px, según la verificación de R43:
  - J en la última fila de la página 1;
  - K en la primera de la página 2;
  - los dos extremos;
  - tres J seguidas en el borde.

  Rojo: J vuelve a la primera fila de la misma lista.
- [x] (2) `onKeydown` pide la página siguiente o la anterior y, al llegar, navega a la primera o a la última fila. Sin `% ids.length`, y con la bandera de carga.
- [x] (3) Refactor con los tests en verde. `ui-console.spec.ts` (J/K) y `R23 (#25)` (J/K a 1280 × 720) siguen igual.

### R44 — abrir una incidencia conserva la consulta y la sección

- [x] (1) Escribir `R44 (#25): abrir una incidencia conserva la consulta y la sección`, según la verificación de R44:
  - el clic y el `href` desde Histórico con filtros;
  - J desde `/?view=critical`;
  - el clic y J desde `/`, con la URL exacta.

  Rojo: el clic y J/K navegan a `/incidents/:id` sin consulta.
- [x] (2) `incidentPath()` (o `lib/queue-url.ts` con unitarios), usado por:
  - el `href` y el clic de la fila;
  - J/K;
  - la selección automática y la píldora.
- [x] (3) Refactor con los tests en verde. Siguen igual `console-triage-fixes`, `prototype-extras-console`, `ui-console`, `audible-alerts` y `R20 (#25)`.

### R45 — el detalle conoce su sección

- [x] (1) Escribir `R45 (#25): el detalle abierto desde Histórico sigue en Histórico`, a 1440 px:
  - el `h1`, el `aria-current` de «Vistas» y las herramientas de Histórico junto al detalle;
  - `/incidents/:id` directo y con `section=otra`, en Monitoreo;
  - a 390 px, sin cambios en Guardia.

  Rojo: `history={false}` fijo en el detalle.
- [x] (2) `queueSection()` en `App.svelte`, usada por `history`, `sectionTitle()` y el `aria-current` de «Monitoreo» e «Histórico». `parseSearch()` ignora `section`.
- [x] (3) Refactor con los tests en verde. `R8 (#25)` y `R10 (#25)` siguen igual.

### R46 — filtros con el detalle abierto

- [x] (1) Escribir `R46 (#25): los filtros con el detalle abierto no cambian de ruta ni cierran el detalle`, según la verificación de R46:
  - «Todas», «Resueltas», la búsqueda con Enter, «Aplicar filtros» y «Limpiar»;
  - «Atrás»;
  - la incidencia fuera de la cola, con J y K.

  Rojo: «Todas» lleva a `/` y cierra el detalle.
- [x] (2) `currentPath()` devuelve `incidentPath(selectedId)` con una incidencia abierta, y `basePath()` usa la sección de la cola.
- [x] (3) Refactor con los tests en verde. `dashboard-filters.spec.ts` y `r7-list.spec.ts` siguen igual.

### R47 — «Volver al listado»

- [x] (1) Escribir `R47 (#25): «Volver al listado» vuelve a la sección, la consulta y la página`, a 1024 px, según la verificación de R47. Rojo: va a `/`.
- [x] (2) `onBack` de `Detail` es `queuePath()` fuera de Guardia.
- [x] (3) Refactor con los tests en verde. `r12-keyboard.spec.ts` y `ui-responsive.spec.ts` siguen igual.

### R21, R25 y R32–R37 sobre la fase 4

- [x] (1) Capturas y comprobaciones transversales en rojo:
  - generar en `ui-redesign-b.spec.ts` los 12 estados de [Capturas nuevas (enmienda 1)](design.md#capturas-nuevas-enmienda-1), con su ruta propia de `/api/dashboard/incidents`;
  - subir a 164 la cuenta del test de la carpeta de capturas (R37).

  Rojo: faltan 12 PNG.
- [x] (2) Comprobaciones en verde:
  - `verify()` en los 12 estados: axe sin `serious` ni `critical` y sin desbordes (R32, R33);
  - `R33 (#25)` a 320 px con la página 2 en Monitoreo y en Histórico;
  - `R34 (#25)`: el CLS de Monitoreo e Histórico no cambia;
  - `git diff --name-only main...HEAD -- apps/api packages` vacío, y `apps/web/src/lib/` solo añade los módulos que admite R35 (R35);
  - R25: las suites de [Tests que siguen igual](design.md#tests-que-siguen-igual), en verde.
- [x] (3) El reviewer compara el diff de `apps/web/tests/` con las dos tablas de tests que cambian (R36).

### Cierre de la fase 4

- [x] `./init.sh` completo del implementer y del reviewer.
- [x] Revisión del reviewer.
- [x] Aprobación humana de los 12 estados nuevos y de la matriz de 164, anotada con fase y fecha en `progress/impl_ui-dashboard-redesign.md`.
- [x] Después, el cierre de la feature según R37: `docs/design/maqueta.md` y el ajuste de la spec de #22, con 164 estados.

### Enmienda 2 · Identidad de marca

- [x] R48. Verificar los tokens en los dos temas e integrar la tabla aprobada.
- [x] R49. Verificar los tres monogramas, controles y gráficas al cambiar el tema.
- [x] R50. Comprobar el contraste del monograma y los pares de R3, regenerar la matriz de 164 estados y revisarla.
