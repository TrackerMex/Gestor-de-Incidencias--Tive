# review: ui-dashboard-redesign — fase 1 (#25, TIV-25)
Fecha: 2026-12-10 10:35 CST
Rama: `TIV-25-fase-1`. Revisé `TIV-25-ui-dashboard-redesign..TIV-25-fase-1`, de `0c829a6` (R37, preparación) a `5bc5f8c` (trazabilidad y reporte). Base común: `65e4a2b`.
Alcance: R1–R16, R36 y las partes de fase 1 de R32–R35 y R37. R17–R31 son de las fases 2 y 3 y no cuentan como faltantes.
Veredicto: **RECHAZADO** (`changes_requested`)

> **Motivo principal (H1).** La gráfica de lecturas del detalle no sigue al tema. Tras alternar el tema, su línea queda en 1,27:1 o 1,81:1 frente a la tarjeta, y R3 exige 3:1. Es una regresión de esta fase. Hasta la base, la línea era un azul fijo que se veía en los dos temas.
>
> Todo lo demás está bien en lo esencial:
> - `./init.sh` completo en verde a la primera;
> - la API, las stores y los servicios no cambian;
> - los tests existentes solo cambian donde lo permite la tabla;
> - la dependencia es correcta.
>
> H2 y H3 son defectos visuales que introduce esta fase. Hay que corregirlos ahora, o que el humano los acepte de forma explícita para R28 y R27.
>
> No hice ninguna petición a Tive ni a servicios externos. No leí `.env` ni `secret/`. No toqué la API del puerto 3000, Vite del 5173 ni la base local: mis sondas usan el `dist` construido y la fixture simulada. Al terminar restauré con `git checkout -- apps/web/tests/screenshots` las 12 capturas que reescribió la suite, y el árbol quedó limpio.

## Checklist C2 — Estado coherente
- [x] **Solo una feature en `in_progress`:** #25. Lo confirman `feature_list.json` e `init.sh` («Feature en progreso: ui-dashboard-redesign»).
- [x] **`progress/current.md` describe la sesión activa de #25** («implementer: fase 1 en curso», «reviewer: pendiente»). Lo actualiza el leader.
- [x] **Esta fase no toca `feature_list.json`, `STATUS.md` ni `progress/current.md`:** `git diff --name-only TIV-25-ui-dashboard-redesign..TIV-25-fase-1` sobre esos tres archivos sale vacío.

## Checklist C3 — Arquitectura
- [x] **domain sin imports de infrastructure.** La fase no toca `apps/api`: `git diff --name-only main...TIV-25-fase-1 -- apps/api packages` sale vacío.
- [x] **Contratos de domain como interfaces puras.** No hay cambios en la API.
- [x] **application depende de interfaces.** No hay cambios en la API.
- [x] **infrastructure sin lógica de negocio.** No hay cambios en la API.
- [x] **Web: `apps/web/src/lib/` solo añade `theme-colors.ts`**, un módulo de presentación permitido por R35. Lo usan `Analytics.svelte`, `Detail.svelte` y `OpenAlertsMap.svelte`.
  - Las stores y los servicios no cambian.
  - Los cambios de `<script>` en las páginas son tres:
    - la lectura de colores;
    - el shell de `App.svelte`: `vistasOpen`, `compact`, `sectionTitle()`, Escape y clic fuera;
    - el selector de tema en `Login.svelte`.

## Checklist C4 — TDD
- [x] **Cada R de la fase tiene al menos un test que lo nombra.** Están en `ui-dashboard-redesign.spec.ts`:
  - de `R1 (#25)` a `R16 (#25)`;
  - las partes de fase 1 de `R32 (#25)` a `R35 (#25)`;
  - `R36 (#25)`.

  `R37 (#25)` está en `ui-redesign-b.spec.ts`. Los vi en verde en mi ejecución: 21 entradas de `ui-dashboard-redesign` y 23 de `ui-redesign-b` en el log.
- [x] **Historial por requisito, no todo junto.** Hay un commit por grupo: R37, R36, R1–R3, R4, R5 (`build` y `feat`), R6, R7–R15, R16 y R32–R35.
  - Cada `feat` trae su test con el código, que es el criterio aceptado en revisiones anteriores (#24).
  - R36 (`601bdd8`) reescribe `ui-theme.spec.ts` todavía con los valores de #20: 6, 4 y 26 px, Plex Mono. Los commits de R4, R5 y R6 los cambian después a los de la tabla. Es el orden que pide `tasks.md`.
- [x] Ningún test viejo perdió su R-id. Solo se renombraron, dentro de la fila «fuentes» y «tokens» de la tabla, los dos títulos de `ui-theme.spec.ts`.

## Checklist C5 — Trazabilidad
- [x] **R1–R16 y R36 tienen test y commit.** R32–R35 y R37 tienen las filas de la fase 1. Las filas «pendiente (fase 2/3)» son de R17–R31 y de las partes de R32–R37 de fases posteriores, fuera de este alcance.
- [x] **Formato de los commits:**
  - `feat(ui-dashboard-redesign): … (R…)`;
  - `build(…)` y `test(…)` con R-id;
  - `test(web)` y `docs(…)` con `(#25, TIV-25)`, como en fases anteriores.
- [ ] **Observación de proceso (H5).** `traceability.md` se actualizó solo al final, en `5bc5f8c`. `docs/verification.md` §TDD 4 pide actualizarla en cada commit, y así se hizo en #24. No bloquea.

## Checklist C6 — Spec aprobada
- [x] `requirements.md` tiene `status: approved` y la casilla «Aprobado por humano (fecha: 2026-12-09)» marcada. Las doce recomendaciones están aceptadas, incluida `@fontsource/inter`.
- [x] `git log` de `requirements.md`, `design.md` y `tasks.md` solo muestra `50d25a1`, la aprobación. Ningún commit de la fase los modifica.

## Checklist C7 — Sin código huérfano
- [x] **Se retiran las piezas que la fase reemplaza** (`app.css`, `App.svelte`):
  - `.app-header`, `.shell-bar`, `#site-menu` (`<details>`) y la barra inferior;
  - la navegación del pie y la duplicada;
  - el `h1.sr`, `.chip` y `.ghost`.
- [x] **Se retiran las reglas locales de severidad y de etiquetas:**
  - `.severity` de Guardia;
  - `.tag-sim` y `.tag-cond` de Console;
  - los `i[data-severity]` del mapa;
  - `.views-pills` y `.chip-count`.
- [x] **No quedan tests de archivos borrados.** No se borró ningún `.spec.ts`: hay 32 en la base y 34 ahora.
- [x] **`@fontsource/ibm-plex-sans` sigue en `package.json` aunque ya no se importa.** Es necesario: `alias-and-format.spec.ts:32` (#23), que está en «Tests que siguen igual», resuelve `@fontsource/ibm-plex-sans/400.css`. No es huérfano.
- [ ] **Resto menor (H7):** `Console.svelte:766-767` deja un bloque `@media (max-width: 767.98px) {}` vacío.

## Observaciones

### Hallazgos

| ID | Severidad | Dónde | Hallazgo |
|---|---|---|---|
| H1 | **Alta (bloquea)** | `apps/web/src/pages/Detail.svelte:417-491`, en concreto `:441-442` y `:464` | La gráfica de lecturas del detalle no se redibuja al cambiar el tema. Detalle debajo de la tabla. |
| H2 | Media | `apps/web/src/pages/Wall.svelte:245-247` (`--type-wall-kpi` 56 px y `overflow-wrap: anywhere`) | En el muro a 360 y 390 px, la cifra «Más antigua sin atender» se parte a mitad de valor: «18:4» y «2». Detalle debajo de la tabla. |
| H3 | Menor | `apps/web/src/pages/Admin.svelte:338` (botón «Editar» del catálogo) | A 1440 px, el botón «Editar» se parte en «Edita» y «r», y `ShipmentArriveDepart` se parte en «…Depar» y «t». Detalle debajo de la tabla. |
| H4 | Menor | `apps/web/tests/ui-dashboard-redesign.spec.ts:1040-1088` (`CLS_PENDING`) | El tope del CLS es el valor de #20, no el de la fase 1. Ver «Decisión sobre `CLS_PENDING`». |
| H5 | Menor (proceso) | `specs/ui-dashboard-redesign/traceability.md` | Se actualizó en un único commit final, no en cada commit (`docs/verification.md` §TDD 4). |
| H6 | Observación | `apps/web/src/app.css:676-680` (`.page { min-height: 100dvh }`) | Cada pantalla con shell siempre se desplaza. Detalle debajo de la tabla. |
| H7 | Cosmético | `apps/web/src/pages/Console.svelte:766-767` | Bloque `@media` vacío. |
| H8 | Observación | `apps/web/tests/ui-theme.spec.ts:~73-80` | El test de tokens mide `.sev` sobre un `span` que inyecta en `main`, no sobre un elemento real. `tasks.md` R36 (2) pide «elementos reales». La fila de prueba no tiene severidad y el `span` lleva la misma clase, así que no lo considero una relajación. |
| H9 | Observación | `progress/impl_ui-dashboard-redesign-fase-1.md` | La lista de archivos modificados omite `TiveLivePanel.svelte` y `AudioLogView.svelte`. Sus cambios son solo de tamaños en `rem`. |
| H10 | Cosmético | `apps/web/src/app.css` (`.brand-text strong`, `white-space: nowrap`) | A ≥ 1280 px, «Gestor de Incidencias» desborda su caja: mide 177 px y la caja tiene 160 px. A 1440 px el texto acaba en x = 241, 1 px más allá de la barra lateral (240). No se recorta, pero queda pegado al borde. |

**H1. La gráfica de lecturas del detalle no sigue al tema.**
- **Qué falla.** El `$effect` lee `--chart-line`, `--muted` y `--line` una sola vez, al crear el `uPlot`, y no depende del tema. Antes la serie era `#2563eb` fijo: 3,65:1 en oscuro y 5,17:1 en claro. Ahora es un token que se queda con el valor del tema anterior hasta que llegan datos nuevos.
- **Comprobación independiente** (sonda Playwright sobre el `dist`, con la fixture, a 1440 px):
  - oscuro → claro: los píxeles de la línea siguen en `#e4e4e7` (142 antes y 142 después) y ninguno en `#3f3f46`. Sobre `--panel` `#ffffff` da 1,27:1;
  - claro → oscuro: la línea sigue en `#3f3f46` sobre `#111113` y da 1,81:1.

  Los dos casos incumplen R3 («`--chart-line` frente a la tarjeta ≥ 3:1»). R1 pide además que las gráficas lean sus colores de los tokens, y design.md §Tokens de color dice que «la gráfica de lecturas» usa el patrón de Analítica con `MutationObserver`.
- **La rejilla y los ejes tampoco cambian**, aunque eso ya pasaba en #20.
- **Qué haría falta:**
  - usar `stroke: () => themeColor(...)` en la serie y en los ejes, y `onThemeChange(() => chart.redraw())` con su limpieza, igual que `Analytics.svelte:100-124`. Otra opción es que el efecto dependa de `theme.name`;
  - añadir un test que alterne el tema con el detalle abierto y compruebe el color de la serie. Puede ir en `R2 (#25)` o en `R3 (#25)`; el de R24 es de la fase 2.

**H2. La cifra del muro se parte a 360 y 390 px.**
- **Origen.** En #20 (40 px) cabía en una línea. La fase 1 subió `--type-wall-kpi` a 56 px en todos los anchos (R5), y eso parte la cifra. R33 pide «sin recortes de datos» entre 360 y 1920 px.
- **A 768 px el corte ya existía en #20** («18:4/2»). Ahora es «18:/42».
- **Qué haría falta:**
  - aplicar los 56 px desde un corte de ventana (R28 los fija a 1920 × 1080) o impedir el corte dentro de la cifra;
  - o que el humano lo acepte de forma explícita al aprobar las capturas y quede asignado a R28 (fase 3).

**H3. El catálogo de Administración se parte a 1440 px.**
- **Origen.** En #20 a 1440 px cabía. La barra lateral resta unos 250 px al contenido. A 1024 px el corte ya existía en #20.
- **Qué haría falta:** corregirlo ahora, por ejemplo con `white-space: nowrap` en el botón, o asignarlo de forma explícita a R27 (fase 3).

**H6. Cada pantalla con shell siempre se desplaza.**
- **Efecto.** Toda pantalla con shell se desplaza al menos la altura de la barra superior más la cabecera: 143 px en móvil y unos 70 px en escritorio. El pie, con el estado «En vivo (SSE)» o «Reconectando», queda siempre fuera de la primera vista. En Guardia sin detalle quedan 143 px en blanco al final (capturas `guardia-alertas-*`: 987 px de alto con una ventana de 844).
- **Contexto.** Es el precio de la estabilidad de R34. No lo considero un defecto de spec, pero el humano debería saberlo al aprobar las capturas.

### Decisión sobre `CLS_PENDING` (R34)

**Conforme en el fondo, con un ajuste pedido (H4).**

- **Por qué es conforme:**
  - R34 está en «Transversal (se verifica en cada fase y se completa al cerrar)»;
  - `tasks.md` dice «Transversal (cada fase; se cierra en la fase 3)», y su «Cierre de la fase 1» pide «R34 con CLS. Anotar las mediciones», no ≤ 0,10 en todas las pantallas;
  - design.md §Fases asigna a la fase 1 «R32–R36 sobre lo tocado»;
  - `tasks.md` R34 (2) lista «Reservas de alto: gráfica, KPIs…», y la gráfica (R19) y las tarjetas de KPI (R17) no existen hasta la fase 2.
- **Comprobé las causas con `PerformanceObserver` y sus `sources`**, en una carga de cada pantalla:
  - **1440 `/` (0,082), `/history` (0,071) y el detalle (0,081):** `div.console-cols` baja 78 px al llegar la franja de KPI (R17). Además, `div.chip-row` («Vistas guardadas») pasa de 100 a 148 px de alto al llegar los contadores y empuja la lista (R21);
  - **390 `/history` (0,257):** `div.console-cols` baja 262 px al llegar los KPI de Guardia · Histórico (R17);
  - **390 `/analytics` (0,076):** salta `p.an-foot` (R26).

  Todas las causas son contenido que rehacen las fases 2 y 3. El shell y los tokens de la fase 1 no aparecen en los `sources`. Los valores varían de una carga a otra: el implementer midió el mayor de 3 cargas, más alto que mi carga única.
- **Ajuste que pido:**
  1. **Acotar cada entrada con su peor valor de la fase 1 más un margen de ruido, no con el de #20.** Hoy `'390 /analytics': 0.8785` admite un CLS seis veces mayor que el medido (0,142), y `'1440 /': 0.5628` más del triple de 0,164. Así el test no protege lo que la fase 1 ya consiguió.
  2. **El título del test dice «CLS de 0,10 como máximo»** y no es cierto en cinco pantallas. Conviene que lo diga, por ejemplo con «… (5 pantallas acotadas hasta R17/R21/R26)».
  3. **El leader debe registrar esta excepción temporal en el registro de aprobaciones** (`progress/impl_ui-dashboard-redesign.md`, que aún no existe), para que el humano sepa al aprobar las capturas que R34 no se cumple en esas cinco pantallas.

### Decisión sobre `pendingUntilPhase2` (R37)

**Amparado.**
- `tasks.md` R37 (preparación) (2) dice: «Los 16 estados nuevos se generan desde la fase 2». Su rojo (1) es «faltan los 16 estados nuevos».
- El cierre con los 152 es R37 transversal (1), en la fase 3.
- El test sigue exigiendo la matriz completa (`expect(expected).toHaveLength(152)`) y solo excluye esos tres prefijos: `monitoreo-resumen-`, `monitoreo-detalle-1280x720-` y `vistas-abierto-`.
- La carpeta tiene exactamente las 136 rutas de la fase 1.

### Decisión sobre `label-content-name-mismatch` en la parte B

**Amparado.**
- En axe-core 4.14.1 la regla está activa por defecto (`wcag21a`), y `verify()` ejecuta axe sin filtro de etiquetas.
- Sin desactivarla, en Monitoreo, el detalle y el Histórico a 1440 y 390 px solo la incumplen nodos `.q-row`: `li:nth-child(n) > .q-row` y `.q-row[aria-current="page"]`. En Analítica y en Guardia · Alertas no hay ningún hallazgo.
- Es A-01 (el nombre accesible de la fila es el UUID), fuera de alcance según requirements.md §Fuera de alcance («nombres accesibles de filas y gráficas (A-01, UI-07)»).
- La parte A no la desactiva. Las suites de accesibilidad existentes usan `withTags(['wcag2a','wcag2aa'])`, que no la incluyen.
- La exclusión está en una constante documentada (`fixture.ts:286-290`).
- Recomendación: que la fase 2 (R20) vuelva a comprobar que solo afecta a `.q-row`.

### R35 — API y lógica sin cambios

- [x] `git diff --name-only main...TIV-25-fase-1 -- apps/api packages` sale vacío.
- [x] En `apps/web/src/lib/` solo se añade `theme-colors.ts`. Las stores (`*.svelte.ts`), `api.ts`, `sse.ts` y `auth.svelte.ts` no cambian.
- [x] **Las páginas solo cambian marcado y CSS.** Las llamadas a la API, los filtros, `navigate()` y `openAdmin()` son las mismas. Por construcción, las rutas `/api/**` son las mismas.
- [x] **`R35 (#25)` en verde en mi ejecución.** Compara con la lista que el implementer midió sobre `65e4a2b`. No reconstruí #20 para medirla otra vez: la conclusión sale del diff.

### R36 — Tests existentes

Comparé el diff de `apps/web/tests/` con design.md §Tests que cambian:

| Archivo | Cambio | ¿En la tabla? |
|---|---|---|
| `ops-readonly.spec.ts:108-110` | `rgb(177, 192, 191)` → `rgb(161, 161, 170)`, con su comentario | Sí (R1) |
| `ui-console.spec.ts:159` | Solo `26px` → `28px`. El resto de esa fila es de la fase 2 | Sí, en parte (R5) |
| `ui-paginas.spec.ts:54-56` | Enlace «Monitoreo» en la navegación del `banner` y 0 enlaces en el pie | Sí (R8, R14) |
| `ui-theme.spec.ts` | Fuentes: Inter 400, 500 y 600; Plex Mono 400 y 600. Tokens con estilos computados: 14 px, 7, 12 y 7 px, KPI de 28 px en Inter | Sí (R5, R6, R36) |
| `ui-redesign-a.spec.ts` | Refactor: la fixture pasa a `helpers/visual/fixture.ts`. Mismas expectativas, mismos pasos y mismo `verify()` (solo gana el parámetro opcional `disableRules`, que A no usa) | `tasks.md` R37 (2) y (3) |

- **La fixture común cambia algunos datos de la parte A:** el protocolo de la fila 1, las operaciones y las lecturas. No cambia ninguna expectativa.
- Ningún `skip`, `only` ni `fixme` en `apps/web/tests/*.ts`.
- No se borró ningún test.
- No se aflojó ningún umbral de los tests existentes: desbordes ≤ 1, axe `serious`/`critical` y CLS ≤ 0,1 del muro.
- Ningún selector cambió para que un test pase.
- `R36 (#25)` está en verde: no hay `styleSheets`, `cssRules` ni `cssText` en `tests/`.

### «Cambios mínimos fuera de la fase 1»

Los cuatro son conformes y no rompen funciones:
- **`h1` retirados en Analítica, Administración y Guardia, y `#detTitle` pasa a `h2`.** Lo exigen R10 y la tabla «Títulos de sección». `analytics.spec.ts`, `admin-catalog` y Guardia siguen en verde.
- **`.segmented` en «Filtrar por estado», «Vistas guardadas», «Periodo», «Elegir sensor» y «Modalidad de avisos».** R16 nombra esos grupos. Conservan `aria-pressed` y `aria-current`. `ui-redesign-a` («7 días» de 44 px) y `dashboard-filters` siguen en verde.
- **`.field` → `.meta-field` en las filas de la cola y de Guardia.** Es necesario: el `.field` global del catálogo (`app.css`) impone 44 px de alto, borde `--line2` y fondo `--panel2` a cualquier `.field`, y rompería la fila.
- **`panel card` → `.card` en el detalle.** Es la clase del catálogo (R13, R16) y tiene el mismo aspecto.

### Funciones conservadas (en verde en mi `./init.sh`)

- J/K, `A`, `C` y la marca de la fila abierta de #21: `console-triage-fixes` (14 entradas), `r12-keyboard` y `prototype-extras-console`;
- filtros: `dashboard-filters` y `r7-list`;
- tiempo real: `r10-live` y la estabilidad con SSE de `ui-redesign-a`;
- sonido: `audible-alerts`;
- ubicación de #24: `tive-location-mapping`;
- diálogo de sesión: `auth-session` y el diálogo a 320 px de `ui-redesign-a`;
- tema: `ui-theme` R6.

**Excepción:** la gráfica de lecturas no sigue al tema (H1).

### Accesibilidad

- [x] **Un `banner`, un `main` y un `h1`:** `R32 (#25)` en 7 rutas, a 1440 y 390 px.
- [x] **Orden de tabulación:** salto → «Vistas» → sesión → herramientas → contenido.
- [x] **Foco visible:** contorno de 2 px sólido `--focus`, separado 2 px, en `A` y `BUTTON` (`R16`).
- [x] **Objetivos de 44 px:** `R6` y `R16` en el catálogo, a 390 y 1440 px.
- [x] **Panel «Vistas»:** `button` con `aria-expanded` y `aria-controls="vistas-panel"` (`App.svelte:318-319`). Escape lo cierra y devuelve el foco, y también cierran el clic fuera y elegir una vista (`R11`).
- [x] **Movimiento reducido:** los tokens valen 0 ms, ya no quedan `transform` en `src/` y el latido del pin es solo de opacidad.
- [x] **Contraste medido en los dos temas:** `R3 (#25)`, más axe `color-contrast` en cada estado de la matriz. **Salvo H1.**
- [x] **Reflujo a 320 px:** `R33 (#25)`, con y sin sesión, en `/`, el detalle y `/history`.

### Dependencia `@fontsource/inter`

- [x] Es la única dependencia nueva. En `apps/web/package.json` aparece con versión exacta, `"5.3.1"`.
- [x] El lockfile tiene el `importer`, la resolución con `integrity` y el snapshot.
- [x] La licencia del paquete instalado es `OFL-1.1`.
- [x] Se importan `latin-400`, `latin-500` y `latin-600` en `main.ts`, con `url()` locales.
- [x] `R5 (#25)` comprueba que no hay peticiones a otros hosts.

### Convenciones

- [x] **Imports con `@/`.** Lo cumplen `fixture.ts` y los `.svelte` modificados. `App.svelte` mantiene `./lib/…`, que es «subcarpeta» y está permitido (`docs/conventions.md` §Importaciones). Lo anterior a la fase no cambia.
- [x] **Oxfmt:** `oxfmt --check` limpio, con 446 archivos.
- [x] **Svelte** (referencia `svelte-core-bestpractices`):
  - eventos de ventana y documento con `<svelte:window>` y `<svelte:document>`;
  - runes en todo el código nuevo;
  - snippets en lugar de slots.
- [x] **Sugerencia no bloqueante:** `compactQuery` en `onMount` podría ser `MediaQuery` de `svelte/reactivity`. El `$effect` de la gráfica del detalle, que es anterior a la fase, sería más claro con `{@attach}`, y eso resolvería H1 de paso.

## Revisión visual

Extraje las capturas del commit `0067b4d` y las líneas de base de #20 del commit `0c829a6`, no del árbol de trabajo. Las comparé con `specs/ui-dashboard-redesign/reference/referencia-humano.png`.

**Capturas de la fase 1 abiertas** (18):

| Captura | Lo que vi |
|---|---|
| `monitoreo-detalle-1440x900-dark` | Barra lateral, panel encajado y cabecera de una línea, como en la referencia. Detalles: «23.4 °C» se parte en dos líneas en la tarjeta estrecha (R24), el grupo «Vistas guardadas» ocupa 3 filas (R21) y el selector «Voz» pesa más que en la referencia. |
| `monitoreo-detalle-1440x900-light` | La misma estructura en claro y legible. Se ve la barra de la fila abierta de #21. |
| `monitoreo-detalle-768x1024-light` | La columna de la cola queda vacía a la izquierda. Comparé con #20 (`0c829a6`): es igual (R23). |
| `monitoreo-detalle-360x800-dark` | Barra superior de 60 px, márgenes de 12 px y nada desbordado. |
| `historico-360x800-light` | Guardia · Histórico: barra superior más cabecera de 143 px (antes 237). La navegación fija de Guardia tapa parte de la captura de página completa, igual que en #20; es un artefacto de `fullPage`. |
| `historico-768x1024-dark` | El ID «22223333» se parte en «222233/33». En #20 ya se partía («22223/333»), así que no es regresión (R20). El *placeholder* del buscador queda recortado. |
| `guardia-alertas-360x844-light` | Bien. Quedan 143 px en blanco al final (H6). |
| `admin-auditoria-360x800-light` | Bien: sección activa con `--selected` y barra, «Buscar» primario. |
| `admin-catalogo-1440x900-light` | **H3:** «Edita/r» y «ShipmentArriveDepar/t». En #20 a 1440 px cabía. |
| `admin-catalogo-1024x768-dark` | «Edit/ar». Ya pasaba en #20 a 1024. |
| `analitica-1440x900-dark` | Bien. Quedan huecos en «Incidencias por tipo» y «Distribución por severidad», que es la maqueta de #20 (R26). |
| `login-360x800-light`, `login-1440x900-dark` | Sin shell. Marca una vez, con «Vista pública · solo lectura», selector de tema, tarjeta centrada de 440 px y «Entrar» primario. Bien. |
| `muro-1440x900-dark` | Bien. El pin rosa sobre la tesela clara tiene poco contraste, como ya se sabía (R29, fase 3). |
| `muro-360x800-dark`, `muro-390x844-dark` | **H2:** «18:4 / 2». En #20 a 360 px cabía. |
| `muro-768x1024-light` | «18: / 42». En #20 ya se partía. |
| `cierre-guiado-1440-light` | El diálogo se ve bien. El fondo oscuro solo cubre los 900 px de la ventana en la captura de página completa; es un artefacto de `fullPage`. |
| `detalle-tive-live` (suelta, de `audit-tive-live.spec.ts`) | Bien en oscuro. Los datos son la fixture del test (`ENV-88213`, «Tepeji del Río, Hgo.», `admin@example.com`) y las teselas salen de `stubTiles`. |

**Líneas de base de #20 abiertas** (7): `monitoreo-detalle-768x1024-light`, `historico-360x800-light`, `historico-768x1024-dark`, `muro-360x800-dark`, `muro-768x1024-light`, `admin-catalogo-1440x900-light` y `admin-catalogo-1024x768-dark`.

- **Frente a la referencia:**
  - coinciden la barra lateral sobre `--bg`, la navegación con iconos de línea y el activo en `--selected`, el panel encajado con radio de 14, la cabecera de una línea, el grafito neutro, Inter, las tarjetas de radio 12 y los segmentados con el elegido en `--selected`;
  - las diferencias pendientes (KPI en franja, sin gráfica de área y cola en tarjetas) son de la fase 2, como anota el implementer.
- **Datos:** todos simulados y anonimizados:
  - `TIVE-PRUEBA-OMNISOURCE-0142`, `GPS-DE-PRUEBA-0x`, `ENV-DE-PRUEBA-0142` y `AL-DE-PRUEBA-0142`;
  - UUID de prueba;
  - `guardia-admin@example.test` y `admin@example.com`.

  No vi datos reales.
- **No vi solapes ni contraste pobre en los estados estáticos.** El problema de contraste aparece al alternar el tema con la gráfica del detalle abierta (H1), que las capturas no muestran porque cada una se genera con el tema fijo.

## Qué hace falta para aprobar

1. **H1:** que la gráfica de lecturas del detalle siga al tema (serie, rejilla y ejes), con un test que alterne el tema con el detalle abierto.
2. **H2 y H3:** corregirlos en esta fase, o que el humano los acepte de forma explícita al aprobar las capturas, asignados a R28 y R27.
3. **H4:** acotar `CLS_PENDING` con los valores de la fase 1 más un margen, ajustar el título del test y registrar la excepción para el humano.
4. **Recomendado:** H5, H7, H9 y H10.
5. **Después:** regenerar las capturas afectadas y volver a ejecutar `./init.sh` completo.

## Output de ./init.sh

Ejecución completa, sin `--harness-only`, sobre `5bc5f8c` (rama `TIV-25-fase-1`). Una sola ejecución, **exit 0**:
- sin `EADDRINUSE`;
- sin fallos de `postgres-reconciliation-lock.integration.test.ts`;
- sin reintentos (`retries: 0`).

```
→ Verificando entorno...            ✅ node · pnpm · docker · graphify disponibles
→ Verificando variables de entorno... ✅ .env encontrado · ✅ DATABASE_URL definida
→ Instalando dependencias...         ✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness... ✅ Archivos del harness presentes · ✅ feature_list.json válido
                                     ⚠️  Feature en progreso: ui-dashboard-redesign
✅ Tests pasados (477 s):
   apps/api test                 ℹ tests 479 · pass 479 · fail 0
   apps/web test (node:test)     ℹ tests 95  · pass 95  · fail 0
   apps/web test (playwright)    205 passed (7.0m)
   tooling                       ℹ tests 54  · pass 54  · fail 0
   apps/web test:integration     ℹ tests 0   · pass 0   · fail 0
   apps/api test:integration     ℹ tests 204 · pass 204 · fail 0
   tooling (integración)         ℹ tests 4   · pass 4   · fail 0
✅ Lint sin errores   (oxfmt --check: «All matched files use the correct format», 446 archivos)
✅ Typecheck sin errores (svelte-check: 401 FILES 0 ERRORS 0 WARNINGS; tsc --noEmit en api y web)
✅ Todo verde. Listo para trabajar.   Features: 22/25 completadas | 0 pendientes
EXIT=0
```

- **Capturas.** La suite reescribió 12 PNG por ruido:
  - 3 de la matriz: `guardia-mapa-390x844-dark`, `muro-1024x768-dark` y `muro-360x800-light`;
  - 9 sueltos: `admin-oscuro`, `cierre-guiado-oscuro`, `detalle-tive-live`, `main-*` ×5 y `muro-oscuro`.

  Los restauré con `git checkout -- apps/web/tests/screenshots`, y `git status` quedó limpio.
- **Sondas propias.** Las ejecuté después, con Playwright, sobre el mismo `dist` y desde el scratchpad, sin archivos en el repositorio:
  - el color de la gráfica al alternar el tema (H1);
  - las fuentes de `layout-shift` (H4);
  - `label-content-name-mismatch` sin desactivar;
  - el ancho real del texto de la marca (H10): 177 px en una caja de 160 px, con el texto acabando en x = 241 frente al borde de la barra lateral en 240.

  Todas terminaron sin error, porque son mediciones y no aserciones.

---

## Segunda revisión (2026-12-10)
Fecha: 2026-12-10 12:20 CST
Rama: `TIV-25-fase-1`. Revisé `06a4cf2..d706876`, del commit `1a8785b` (H1) al `d706876` (reporte), sobre `d706876`.
Veredicto: **APROBADO** (`approved`)

> **Motivo del veredicto.**
> - H1, H2, H3, H5, H7, H9 y H10 están corregidos, y lo comprobé yo con sondas propias, no solo con los tests del implementer.
> - H4 es aceptable con la redacción de R34 y no es una regresión (ver la decisión más abajo).
> - `./init.sh` completo sale en verde a la primera.
> - Las correcciones no introducen nada que bloquee. Dejo tres hallazgos menores (N1–N3) que no impiden cerrar la fase.
>
> Las restricciones son las mismas de la primera revisión:
> - ninguna petición a Tive ni a servicios externos;
> - no leí `.env` ni `secret/`;
> - no toqué la API del 3000, Vite del 5173 ni su base.
>
> Mis sondas usan el `dist` construido por `./init.sh` y la fixture simulada. Para comparar con #20 usé un build de `65e4a2b` que está en el scratchpad. Restauré con `git checkout -- apps/web/tests/screenshots` los 15 PNG que reescribió la suite, y el árbol quedó limpio.

### Estado de cada hallazgo

| H | Estado | Comprobación independiente |
|---|---|---|
| H1 | **Corregido** | Ver el detalle debajo de la tabla. |
| H2 | **Corregido** | Ver el detalle debajo de la tabla. |
| H3 | **Corregido** | Ver el detalle debajo de la tabla. |
| H4 | **Aceptado** | Ver «Decisión sobre H4». |
| H5 | **Corregido** | Cada commit de código de `1a8785b` a `4a2ed78` trae su fila de `traceability.md`. Ver N3. |
| H6 | Observación, sin cambios | Sigue igual y es conocida. No pide nada en esta fase. |
| H7 | **Corregido** | `2d41bee` quita el bloque. Un barrido de `@media` y `@container` vacíos en todos los `.svelte` y `.css` de `apps/web/src` no encuentra ninguno. |
| H8 | Observación, sin cambios | No pide nada. |
| H9 | **Corregido** | El reporte lista `AudioLogView.svelte` y `TiveLivePanel.svelte`. Ningún archivo de `apps/web/src` cambiado desde `65e4a2b` falta en el reporte. |
| H10 | **Corregido** | Ver el detalle debajo de la tabla. |

**H1. La gráfica de lecturas del detalle sigue al tema.**

`Detail.svelte` ahora usa funciones `stroke`, llama a `onThemeChange(() => chart?.redraw())` y libera el observador al desmontar, igual que Analítica.

Repetí mi sonda en el detalle a 1440 px, alternando el tema tres veces desde cada tema. Medí los píxeles de cada token en el canvas:

| Tema | Serie | Rejilla | Ejes |
|---|---|---|---|
| Oscuro | `#e4e4e7`: 142 | `#232327`: 2095 | `#a1a1aa`: 382 |
| Claro | `#3f3f46`: 143 | `#e4e4e7`: 2095 | `#52525b`: 369 |

Ya no quedan píxeles del tema anterior. Es lo contrario de la primera revisión, donde los conteos no cambiaban al alternar. El test nuevo `R3 (#25): la gráfica de lecturas sigue al tema…` hace la misma comprobación y está en verde.

**H2. Las cifras del muro se ven enteras.**

Con la fixture, «18:42» se queda en una sola línea, no se recorta y no sale de su tarjeta en ningún ancho. Las otras cuatro cifras miden siempre 56 px. No hay desplazamiento horizontal.

| Ancho | Tamaño de «18:42» |
|---|---|
| 320 y 360 px | 28 px |
| 390 px | 48 px |
| 768 px | 28 px |
| 1024 px | 48 px |
| 1280, 1440 y 1920 px | 56 px |

- **Escalones:** son 56, 48 y 28 px, todos de la escala de R5, con 56 px a 1920.
- **Valores más largos que los de la fixture,** forzando las KPI:
  - `1234` abiertas y `123:45`;
  - `1234:56`, de 7 caracteres.

  Ninguno se parte ni se recorta en los 8 anchos (ver N1 para 8 caracteres).
- **Las consultas de contenedor no cambian el reparto:** la rejilla de la franja usa `minmax(0, 1fr)`, así que `container-type: inline-size` no altera las columnas.

**H3. El catálogo de Administración ya no parte palabras.**

- **Modo tabla, de 768 a 1920 px:** ni «Editar» ni los códigos se parten. La tabla mide lo mismo que su contenedor, sin desbordar (desborde 0), y la página tampoco desborda.
- **Tipo de alerta inventado de 35 caracteres** (`ShipmentTemperatureExcursionWarning`): tampoco se parte ni desborda de 768 a 1920 px, porque la columna «Protocolo sugerido» absorbe el ancho.
- **Modo tarjeta, a 360 px:** el código largo pasa a dos líneas sin desbordar. Es el comportamiento de antes.
- **Modo edición, a 768, 1024, 1280 y 1440 px:** sin desbordes. Los botones «Guardar» y «Cancelar» siguen enteros y miden 44 px de alto.

**H10. La marca cabe en la barra lateral.**

| Ancho | «Gestor de Incidencias» | Final del texto | Borde de la barra |
|---|---|---|---|
| 1280, 1440 y 1920 px | 16 px, una línea | x = 223 | 240 |
| 1024 px (barra superior) | 17 px | — | — |

A 1280 px y más, el texto acaba a 17 px del borde y sin desborde.

### Decisión sobre H4 (`CLS_PENDING` y `1440 /analytics`)

**Es aceptable con la redacción de R34 y no es una regresión.**

- **Las cotas ya no son las de #20.** Cada una es el peor valor de la fase 1 más 0,03.
  - Las cinco pantallas de antes se aprietan mucho: por ejemplo, `390 /analytics` baja de 0,879 a 0,172 y `1440 /` de 0,563 a 0,198.
  - El título dice ahora «salvo 6 pantallas acotadas hasta R17, R21 y R26».
- **`1440 /analytics` es la única cota que afloja:** pasa de 0,10 a 0,177.
- **Medí las dos versiones con el mismo procedimiento,** 60 cargas de cada build. Cada carga espera a los KPI, `document.fonts.ready` y `networkidle`.

| Pantalla | Fase 1 (`d706876`) | #20 (`65e4a2b`) |
|---|---|---|
| 1440 `/analytics` | Máx. 0,056, mediana 0,050, **0 de 60 > 0,10** | Máx. 0,136, mediana 0,118, **59 de 60 > 0,10** |
| 390 `/analytics` | Máx. 0,142, en 52 de 60 cargas (el pie `an-foot`) | Máx. 0,903, mediana 0,53–0,88, 59 de 60 > 0,10 |

- **El origen en #20** es el pie de la app y `an-foot` saltando en casi todas las cargas. En la fase 1 ese salto desaparece a 1440 px.
- **El 0,147 del implementer es una cola poco frecuente:** 5 de 60 cargas en su máquina y ninguna en mis 60. La causa es el cambio a Inter, que reubica una etiqueta.
  - Comparar ese peor valor con el de #20 en 12 cargas (0,136) mezcla muestras de distinto tamaño.
  - Con el mismo procedimiento, la fase 1 mejora mucho la carga típica y el caso frecuente de #20. No veo regresión.
- **Conformidad con R34:** R34 es transversal, «se verifica en cada fase y se completa al cerrar», y Analítica se rehace en R26 (fase 3). Por eso es aceptable una cota temporal con su causa y su fecha de caducidad escritas en el test.
- **Condiciones:**
  1. R26 debe borrar la entrada `1440 /analytics` y dejar Analítica en ≤ 0,10.
  2. El leader debe anotar en el registro de aprobaciones que R34 sigue abierto en seis pantallas, para que el humano lo vea al aprobar.
- **Sugerencia para R26:** quitar el cambio de fuente sin retrasar el montaje. La puerta en `main.ts` rompió `audit-tive-live.spec.ts`. Hay dos opciones:
  - precargar los `woff2` de Inter con `<link rel="preload" as="font" crossorigin>`;
  - usar métricas de reserva (`size-adjust`).

### Regresiones buscadas en las correcciones

- **Puerta de fuentes (`9a75608`, retirada en `564acb9`):**
  - `apps/web/src/main.ts` en `d706876` es idéntico al de `5bc5f8c`;
  - no queda ningún `document.fonts` en `apps/web/src`;
  - el test de la puerta se borró en el mismo commit;
  - `audit-tive-live.spec.ts` no cambia en todo el rango y su «R5: admin ve Auditoría como cuarta sección…» está en verde en mi `./init.sh`.

  Sin restos.
- **Muro con consultas de contenedor:** no hay cambio de reparto y nada se parte hasta 7 caracteres. Dejo dos hallazgos menores, N1 y N2.
- **Catálogo con `nowrap`:** solo actúa en modo tabla (contenedor > 37rem). No desborda con un tipo largo ni en edición. El modo tarjeta no cambia.
- **Tests existentes:** en el rango solo cambia `ui-dashboard-redesign.spec.ts`.
  - Gana cuatro tests.
  - Las cinco cotas de CLS se aprietan.
  - La cota de `1440 /analytics` se afloja: es la de H4, explicada arriba.
  - No hay `skip`, `only` ni `fixme`.
- **Fuera de alcance:** `apps/api`, `packages`, `feature_list.json`, `STATUS.md` y `progress/current.md` siguen sin tocar.

### Hallazgos nuevos

| ID | Severidad | Dónde | Hallazgo |
|---|---|---|---|
| N1 | Menor (no bloquea) | `apps/web/src/pages/Wall.svelte:85` (`data-length`) y `:248-281` (`white-space: nowrap` y escalones) | Una cifra de 8 caracteres o más se sale de su caja. Detalle debajo de la tabla. |
| N2 | Observación | `Wall.svelte`, la franja de KPI | A 360 y 768 px, «Más antigua sin atender» (tono crítico) baja a 28 px mientras las otras cuatro cifras siguen en 56. Cumple R5 y R33, pero la cifra más urgente queda como la más pequeña de la fila. Lo dejo para R28 (fase 3, muro), por ejemplo con un tamaño común por fila. |
| N3 | Menor (proceso) | `specs/ui-dashboard-redesign/traceability.md`, filas R3, R5, R7, R13, R33 y R34 | Detalle debajo de la tabla. |

**N1. Una cifra de 8 caracteres o más se sale de su caja.**
- **Cuándo pasa.** El grupo `long` está calculado para 7 caracteres. Una duración de 10 000 minutos o más (≈ 6,9 días sin atender, por ejemplo `12345:06`) mide más que su caja:
  - a 320 px: +2 px fuera de la tarjeta, a 28 px;
  - a 768 px: +5 px, a 28 px;
  - a 1280 px: recortada en su caja, a 48 px;
  - a 1440 px: +14 px sobre la tarjeta vecina, a 56 px.
- **Origen.** Antes de la corrección, `overflow-wrap: anywhere` la partía en dos líneas. Ahora `nowrap` hace que desborde. Solo ocurre con una incidencia abierta más de una semana. A 1920 px, el tamaño objetivo de R28, sí cabe.
- **Qué haría falta.** Hay tres opciones:
  - un cuarto grupo `data-length` para 8 caracteres o más, con un escalón de 28 px o el siguiente de la escala;
  - dejar que esa cifra pueda partirse como último recurso;
  - ampliar el test R33 del muro a 1024 px y a un valor de 8 caracteres.

  Puede ir en esta fase si es barato, o en R28.

**N3. Trazabilidad.**
- Las filas nuevas citan los commits por su asunto, sin hash, porque el hash no existe hasta hacer el commit.
- La fila R34 cita «CLS bounds from the phase 1 worst plus noise», que es `39f9300`, ya sustituido por `e1ad203`.
- Conviene completar los hashes al cerrar la fase.

### Revisión visual

Abrí 15 capturas: 13 de `d706876`, que cambiaron en `9b70cb2` o en `42baaa0`, y 2 de la versión anterior (`5bc5f8c`) para comparar. Las comparé con `reference/referencia-humano.png`.

| Captura | Lo que vi |
|---|---|
| `muro-360x800-dark` | «18:42» entero a 28 px. Las demás cifras van a 56 px (N2). |
| `muro-390x844-light`, `muro-390x844-dark` | «18:42» entero a 48 px. Bien. |
| `muro-768x1024-light` | Cinco columnas y «18:42» entero a 28 px (N2). Antes se partía en «18:» y «42». |
| `muro-1024x768-dark` | «18:42» a 48 px. Comparé con `5bc5f8c`, donde iba a 56 px. Es el mismo diseño, con el margen de 4 px. La franja gris del mapa ya estaba en `5bc5f8c`. |
| `admin-catalogo-1440x900-light` | «Editar» ×3 y `ShipmentArriveDepart` enteros. La marca, a 16 px, queda dentro de la barra. |
| `admin-catalogo-1024x768-dark`, `admin-catalogo-768x1024-light` | Tipos y «Editar» enteros. Sin desbordes. |
| `monitoreo-detalle-1440x900-dark` | Comparé con `5bc5f8c`: solo cambia la marca, que ahora no toca el borde. El mapa gris del detalle es igual que antes. |
| `monitoreo-detalle-1440x900-light` | La serie en `#3f3f46` se ve sobre la tarjeta blanca. Sigue «23.4 °C» en dos líneas (R24, fase 2). |
| `detalle-tive-live` | La marca está dentro de la barra y las teselas locales están pintadas. Los datos son los del test: `ENV-88213`, `admin@example.com`. |
| `analitica-1920x1080-light` | Bien. Sin cambios salvo la marca. |
| `admin-claro` | Catálogo sembrado (`TEMP_HIGH`, `battery`… `pressure`) con «Editar» entero. |
| Captura propia: catálogo en edición a 1024 px | El formulario va en la última columna, estrecha, sin desbordes. Es el diseño de #20 (R27, fase 3). |

Frente a la referencia, el shell y los componentes siguen iguales. La única diferencia visible es la marca, a 16 px desde 1280. Los datos son simulados o de test. No vi datos reales.

### `./init.sh`

Ejecución completa, sin `--harness-only`, sobre `d706876`. Una sola ejecución, **exit 0**:
- sin `EADDRINUSE`;
- sin fallos del candado de reconciliación;
- sin reintentos.

```
→ Verificando entorno... ✅ node · pnpm · docker · graphify
→ Variables de entorno... ✅ .env encontrado · ✅ DATABASE_URL definida
→ Dependencias... ✅ instaladas
→ Harness... ✅ archivos presentes · ✅ feature_list.json válido · ⚠️ Feature en progreso: ui-dashboard-redesign
✅ Tests pasados (478 s):
   apps/api test                 ℹ tests 479 · pass 479 · fail 0
   apps/web test (node:test)     ℹ tests 95  · pass 95  · fail 0
   apps/web test (playwright)    209 passed (6.9m)
   tooling                       ℹ tests 54  · pass 54  · fail 0
   apps/web test:integration     ℹ tests 0   · pass 0   · fail 0
   apps/api test:integration     ℹ tests 204 · pass 204 · fail 0
   tooling (integración)         ℹ tests 4   · pass 4   · fail 0
✅ Lint sin errores (oxfmt --check: «All matched files use the correct format»)
✅ Typecheck sin errores (svelte-check: 401 FILES 0 ERRORS 0 WARNINGS; tsc --noEmit en api y web)
✅ Todo verde. Listo para trabajar.   Features: 22/25 completadas | 0 pendientes
EXIT=0
```

- **Tests nuevos en verde:** los 25 de `ui-dashboard-redesign.spec.ts`, incluidos `R3 … sigue al tema`, `R7 … la marca cabe`, los dos `R33` (muro y catálogo) y `R34 … salvo 6 pantallas`.
- **Capturas.** La suite reescribió 15 PNG:
  - 3 de la matriz: `guardia-mapa-390x844-dark`, `muro-1024x768-dark` y `muro-390x844-light`;
  - 12 sueltos: `admin-auditoria-oscuro`, `analitica-*` ×2, `cierre-guiado-oscuro`, `detalle-tive-live`, `main-*` ×5 y `muro-*` ×2.

  Los restauré con `git checkout -- apps/web/tests/screenshots`, y el árbol quedó limpio.
- **Sondas propias.** Las ejecuté desde el scratchpad, después de `./init.sh`, sobre el mismo `dist` y sin archivos en el repositorio:
  - la gráfica al alternar el tema;
  - las cifras del muro en 8 anchos y con 4 juegos de valores;
  - el catálogo en tabla, en tarjeta y en edición, con un tipo largo;
  - la marca;
  - el CLS de `/analytics` con 60 cargas por build, en la fase 1 y en #20.

  Son mediciones, no aserciones, y todas terminaron sin error.
