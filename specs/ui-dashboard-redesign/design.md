---
feature: "ui-dashboard-redesign"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[ui-dashboard-redesign]]

> Cómo se cumple cada requisito de [[requirements]]. Las referencias visuales están en [reference/](reference/): `referencia-humano.png` y `dashboard-design.dc.html`.
> Los valores se dan con la raíz a 16 px. Los contrastes se calcularon con la fórmula de luminancia relativa de WCAG 2.x sobre los valores de esta página. El implementer los vuelve a medir en el navegador con el test `R3 (#25)`.
> Este documento no cambia el contrato funcional de #9–#24: describe la presentación nueva y los ganchos que se conservan.

## Principio

- **La referencia aporta estructura, densidad y paleta.** Las specs funcionales siguen mandando: si un elemento del diseño no tiene equivalente en la app, se omite ([Mapeo del diseño a la app](#mapeo-del-diseño-a-la-app)).
- **El color solo aparece donde significa algo:** severidad, estado de atención, sincronización, inválido. La base es grafito y el acento es monocromo (pregunta 2).
- **Un solo gesto propio:** el panel principal encajado a 8 px junto a la barra lateral, con radio de 14 px. Todo lo demás es sobrio y denso, como corresponde a una consola de operación.
- **Cambia la presentación, no los datos.** No cambian las rutas, los endpoints, los nombres accesibles ni los textos que usan los tests ([Ganchos que se conservan](#ganchos-que-se-conservan)).
- **Tokens con los nombres de hoy.** Se reescriben los valores de los tokens semánticos actuales y se añaden pocos tokens nuevos, siempre semánticos. La capa de primitivos y el puente `@theme` siguen siendo de #22.

## Tokens (R1–R3)

### Tokens de color

Se definen una vez en `apps/web/src/app.css`, en `:root, [data-theme='dark']` y en `[data-theme='light']`, como hoy. Los nuevos llevan «(nuevo)».

| Token | Papel | Oscuro | Claro | Hoy (oscuro / claro) |
|---|---|---|---|---|
| `--bg` | Ventana, barra lateral y marco del panel | `#0a0a0a` | `#f1f1f3` | `#10171a` / `#f2f5f4` |
| `--content` (nuevo) | Fondo del panel principal | `#0c0c0e` | `#fafafa` | — |
| `--panel` | Tarjetas, diálogos y panel «Vistas» | `#111113` | `#ffffff` | `#182226` / `#fff` |
| `--panel2` | Campos, contenedor de grupos segmentados y encabezado de tabla | `#18181b` | `#f4f4f5` | `#202d31` / `#e8efed` |
| `--hover` | Puntero sobre filas, navegación y botones sin relleno | `#1c1c1f` | `#ececef` | `#253439` / `#e8efed` (A-12) |
| `--selected` | Seleccionado común (R16) y fila abierta (R22) | `#27272a` | `#e4e4e7` | `#21413b` / `#e4f2ef` |
| `--line` | Separadores y borde de tarjetas (decorativo) | `#232327` | `#e4e4e7` | `#38484b` / `#cfdad7` |
| `--outline` (nuevo) | Borde de botones secundarios, etiquetas y píldoras (decorativo) | `#2e2e33` | `#d4d4d8` | — |
| `--line2` | Borde funcional de campos, selectores y casillas | `#71717a` | `#71717a` | `#7e9497` / `#637775` |
| `--text` | Texto principal | `#fafafa` | `#09090b` | `#f0f4f3` / `#172321` |
| `--muted` | Texto secundario y etiquetas | `#a1a1aa` | `#52525b` | `#b1c0bf` / `#435552` |
| `--subtle` (nuevo) | Texto de ayuda en campos, marcas de ejes y texto terciario | `#8f8f98` | `#63636b` | — |
| `--accent` | Acción primaria, barra de la fila abierta, resaltado de altas | `#e4e4e7` | `#18181b` | `#73dbc4` / `#005f52` |
| `--on-accent` | Texto sobre `--accent` | `#0a0a0a` | `#fafafa` | `#10171a` / — |
| `--focus` | Anillo de foco | `#a1a1aa` | `#52525b` | `var(--accent)` |
| `--count-bg` (nuevo) | Fondo de contadores | `#3f3f46` | `#d4d4d8` | — |
| `--chart-line` (nuevo) | Línea de las gráficas | `#e4e4e7` | `#3f3f46` | `#2563eb` (literal en Detail) y `--accent` (Analítica) |
| `--chart-fill` (nuevo) | Parada superior del degradado del área, que baja a transparente | `rgb(228 228 231 / 35%)` | `rgb(63 63 70 / 22%)` | — |
| `--pin-halo` (nuevo) | Contorno de los pines de severidad | `#0a0a0a` | `#ffffff` | — |
| `--backdrop` (nuevo) | Fondo tras los diálogos y el panel «Vistas» | `rgb(0 0 0 / 60%)` | `rgb(9 9 11 / 40%)` | `rgb(16 23 26 / 60%)` y 2 literales en diálogos |
| `--map` | Fondo del mapa antes de las teselas | `#111113` | `#f4f4f5` | `#182226` / — |
| `--crit` · `--crit-bg` | Crítica | `#ffb4b4` · `#431d24` | `#831d27` · `#fce8e6` | Sin cambio (decisión 2) |
| `--rel` · `--rel-bg` | Relevante | `#f8d685` · `#392d16` | `#6a4600` · `#fff0ce` | Sin cambio |
| `--ord` · `--ord-bg` | Ordinaria | `#a5e8d5` · `#16382f` | `#145c49` · `#e2f3ee` | Sin cambio |
| `--ok` · `--ok-bg` | Resuelta, sincronizada, en línea | `#c3eea6` · `#294025` | `#315a12` · `#edf7df` | Sin cambio |
| `--invalid-border` | Campo inválido | `#ff7d7d` | `var(--crit)` | Sin cambio |
| `--road` · `--road2` | Sin uso nuevo | — | — | Sin cambio. Los retira #22 si no tienen uso |

- `--line` y `--outline` son **decorativos**: separan superficies que ya se distinguen por su contenido y por el espacio. Nunca son el único límite de un control. El límite de campos, selectores y casillas lo da `--line2` (R3).
- **Gráficas y pines leen los tokens en tiempo de dibujo.** Analítica ya lo hace con `getComputedStyle(el).getPropertyValue(...)` y un `MutationObserver` sobre `data-theme`. Ese patrón se extrae a `lib/theme-colors.ts` y lo usan la gráfica horaria, la gráfica de lecturas y los pines. Así no quedan colores literales en `.svelte` ni `.ts`, salvo los repliegues de `var()` en los estilos, que retira #22 (R12).
- Los diálogos usan `--panel` y `--backdrop`. Desaparecen los dos fondos literales de hoy (D-16).

### Contraste medido

Superficies medidas para el texto: `--bg`, `--content`, `--panel`, `--panel2`, `--hover` y `--selected`. La tabla da el mínimo sobre todas.

| Par | Oscuro (mín.) | Claro (mín.) | Umbral |
|---|---|---|---|
| `--text` | 14,27 | 15,68 | 4,5 |
| `--muted` | 5,81 | 6,09 | 4,5 |
| `--subtle` | 4,65 | 4,69 | 4,5 |
| `--accent` como texto | 11,74 | 13,96 | 4,5 |
| `--crit` | 8,82 | 7,63 | 4,5 |
| `--rel` | 10,60 | 6,65 | 4,5 |
| `--ord` | 10,71 | 6,23 | 4,5 |
| `--ok` | 11,42 | 6,36 | 4,5 |
| Severidad sobre su fondo (`--crit`/`--crit-bg`, rel, ord, ok) | 8,64 · 9,58 · 9,20 · 8,68 | 8,21 · 7,48 · 6,88 · 7,29 | 4,5 |
| `--on-accent` sobre `--accent` | 15,60 | 16,97 | 4,5 |
| `--text` sobre `--count-bg` | 10,01 | 13,46 | 4,5 |
| `--line2` frente a las seis superficies | 3,08 | 3,81 | 3 |
| `--invalid-border` frente a las seis superficies | 6,02 | 7,63 | 3 |
| `--focus` frente a las seis superficies | 5,81 | 6,09 | 3 |
| `--accent` (barra y anillo) frente a `--selected` · `--panel` | 11,74 · 14,86 | 13,96 · 17,72 | 3 |
| `--chart-line` frente a `--panel` | 14,86 | 10,44 | 3 |
| Pin: relleno frente a la tesela de prueba `#dce5d8` | 1,08–1,31 (no llega) | 6,11–7,48 | 3 |
| Pin: contorno `--pin-halo` frente a la tesela | 15,31 | 1,29 (cuenta el relleno) | 3 |
| Pin: relleno frente al contorno | 11,73–14,24 | 7,90–9,68 | 3 |

- **No exigen 3:1, por decorativos:**
  - `--line` frente a `--panel`: 1,20 / 1,27;
  - `--outline` frente a `--panel`: 1,40 / 1,48;
  - `--selected` frente a `--panel`: 1,27 / 1,27. La fila abierta se distingue por la barra de `--accent`, no por el fondo.
- **`--muted` no se usa sobre `--count-bg`:** daría 4,07 en oscuro. Los contadores llevan `--text`.
- **`--subtle` no se usa por debajo de 12 px** ni para información que no esté también en otro sitio.

## Tipografía

- **Familias:**
  - Inter, desde `@fontsource/inter` (400, 500 y 600; subconjunto latino), para toda la interfaz y las cifras;
  - IBM Plex Mono (400 y 600) solo para UUID e IDs cortos, rastreador, envío, fechas y horas, coordenadas, lecturas y códigos de API.
  - Se dejan de importar Plex Sans y Plex Mono 500 en `main.ts` (D-21). Con la opción (b) de la pregunta 1, Inter se sustituye por Plex Sans en todo lo que sigue.
- **Cifras:** `font-variant-numeric: tabular-nums` en KPIs, celdas numéricas, contadores, reloj y ejes.

| Token | Tamaño / interlínea | Uso |
|---|---|---|
| `--type-caption` (nuevo) | `0.75rem/1rem` (12 px), 500 | Etiquetas de severidad, píldoras, contadores, encabezados de grupo y de tabla |
| `--type-label` | `0.8125rem/1.125rem` (13 px) | Correo del bloque de sesión, metadatos y pie |
| `--type-ui` | `0.875rem/1.25rem` (14 px) | Cuerpo, navegación, botones, campos y celdas |
| `--type-reading` | `1rem/1.5rem` (16 px) | Texto de lectura del detalle y de la ayuda del Login |
| `--type-header` (nuevo) | `1.0625rem/1.5rem` (17 px), 600 | `h1` de la cabecera de sección y nombre de la marca |
| `--type-section` | `1.125rem/1.5rem` (18 px), 600 | `h2` de las tarjetas y títulos de diálogo |
| `--type-title` | `1.5rem/2rem` (24 px), 600 | `h1` del Login; título de evento y de panel en el muro |
| `--type-kpi` | `1.75rem/2.25rem` (28 px), 600, `letter-spacing: -0.02em` | Cifra de KPI (hoy 26 px en `.kpi-valor`, D-04) |
| `--type-wall-body` (nuevo) | `1.25rem/1.75rem` (20 px) | Texto del muro |
| `--type-wall-clock` (nuevo) | `3rem/1` (48 px), 600 | Reloj del muro |
| `--type-wall-kpi` | `3.5rem/1` (56 px), 600 | Cifra de KPI del muro (hoy 40 px) |

- **Escala admitida (R5):** 12, 13, 14, 16, 17, 18, 20, 24, 28, 48 y 56 px. Desaparece `--type-title-wide`, que solo usaba el muro.
- **Pesos:** 400, 500 y 600. No se usa 700.
- **`body`:** `var(--type-ui)` con Inter. Todo `font-size` y `line-height` va en `rem` o sin unidad, nunca en px (D-18).

## Geometría y movimiento

- **Radios:**
  - `--radius-shell` 14 px (nuevo): panel principal y diálogos;
  - `--radius-panel` 12 px (hoy 8): tarjetas, panel «Vistas» y panel de «Avisos»;
  - `--radius-control` 10 px (hoy 6): botones y contenedor de grupo segmentado;
  - `--radius-field` 8 px (nuevo): campos, selectores, elementos de navegación y avatar;
  - `--radius-label` 7 px (hoy 4): etiquetas, píldoras y botones dentro de un grupo segmentado;
  - `--radius-pill` 999 px (nuevo): contadores;
  - `50 %` solo para puntos (severidad, webhook) y pines.
- **Espaciado:** la escala `--space-*` de #20 más `--space-0-5` (`0.125rem`, 2 px) y `--space-5` (`1.25rem`, 20 px).
  - El panel principal tiene 24 px de relleno a ≥ 768 px.
  - Las tarjetas tienen 20 px en vertical y 24 px en horizontal (`22px 20px` en el diseño, redondeado a la escala).
  - Entre tarjetas hay 24 px a ≥ 768 px y 16 px por debajo.
- **Contenedor:** `--shell-gutter` sigue mandando el margen a ≤ 767 px (12, 16 desde 390). `--shell-width` deja de usarse; el token se conserva para #22.
- **Movimiento:**
  - `--motion-hover` 150 ms, `--motion-press` 90 ms y `--motion-panel` 200 ms, con `ease-out`;
  - solo se animan `color`, `background-color`, `border-color`, `opacity` y `box-shadow`;
  - el panel «Vistas» y el de «Avisos» aparecen con opacidad, sin desplazarse;
  - con `prefers-reduced-motion: reduce`, los tres tokens valen 0 ms, como hoy.

## Controles comunes

Catálogo de R16. Se implementa con clases globales en `app.css` (`.btn`, `.btn-primary`, `.btn-icon`, `.field`, `.segmented`, `.nav-item`, `.card`, `.tag`, `.count`), no con componentes, que son de #22. Las reglas nuevas no usan selectores por `aria-label` ni por texto (D-14).

| Control | Alto mín. | Radio | Fondo | Borde | Texto | Estados |
|---|---|---|---|---|---|---|
| Botón primario | 44 px | 10 | `--accent` | — | `--on-accent`, 14/500 | Puntero: opacidad 0,9. Deshabilitado: opacidad 0,5 |
| Botón secundario | 44 px | 10 | transparente | 1 px `--outline` | `--text`, 14/500 | Puntero: `--hover` |
| Botón de icono | 44 × 44 px | 10 | transparente | 1 px `--outline` | Icono de 18 px en `--text` | Con nombre accesible. Pulsado (`aria-expanded`/`aria-pressed`): `--selected` |
| Enlace en texto | — | — | — | — | `--text` subrayado | Exento de 44 px por ir en línea |
| Campo, selector, área de texto | 44 px | 8 | `--panel2` | 1 px `--line2` | `--text`; ayuda en `--subtle` | `aria-invalid="true"`: borde `--invalid-border` |
| Grupo segmentado | contenedor | 10 | `--panel2`, relleno de 4 px | — | — | Botones separados 4 px |
| Botón de grupo segmentado | 44 px | 7 | transparente | — | `--muted`, 14/500 | `aria-pressed="true"` o `aria-current="true"`: `--selected` y `--text` |
| Elemento de navegación | 44 px | 8 | transparente | — | `--text`, 14; icono de 18 px | `aria-current="page"`: `--selected` y 500. Puntero: `--hover` |
| Tarjeta | — | 12 | `--panel` | 1 px `--line` | Título `h2` 18/600 | — |
| Etiqueta de severidad | — | 7 | `--*-bg` | — | Color de severidad, 12/500, punto de 6 px | `data-severity` |
| Píldora de estado | — | 7 | transparente | 1 px `--outline` | `--text`, 12/500, icono de 12 px | — |
| Contador | 20 px | 999 | `--count-bg` | — | `--text`, 12/500 | — |
| Foco (todos) | — | — | — | contorno 2 px `--focus`, separado 2 px | — | Solo con `:focus-visible` |

- **Píldoras de atención (R4, C-04):**
  - «Sin atender»: círculo discontinuo;
  - «En progreso»: medio círculo;
  - «Resuelta»: marca de verificación en `--ok`.

  Mismo tamaño y peso en las tres.
- **Etiquetas de condición:** «Simulación», «Condición cerrada» (con su `title`) y «Pendiente de revisión» usan la píldora sin icono y conservan su texto exacto. Lo mismo el estado «Abierta · condición cerrada», que usa `r7-list.spec.ts`.
- **El indicador del webhook** pasa a texto con punto, sin caja que parezca un campo (C-10). Su `role="status"` no cambia (A-07 queda fuera de alcance).
- **Casillas del protocolo:** cuentan como objetivo de 44 px por su etiqueta, que ocupa la fila. Su tamaño propio no cambia (C-06 fuera de alcance).

## Estructura común (R7–R16)

### Shell

```
body (--bg)
└─ .app  ≥1280: rejilla [14.5rem | 1fr], relleno 8, separación 8
   ├─ header.app-sidebar            landmark banner (único)
   │   ├─ marca: TM · Gestor de Incidencias · TRACKER MÉXICO GPS
   │   ├─ nav «Vistas»: Monitoreo · Histórico · Analítica · Modo muro · [Administración]
   │   └─ (al pie) bloque de sesión
   └─ div.app-panel                 --content, borde 1 px --line, radio 14
       ├─ main#app-content
       │   ├─ div.section-header    mín. 60 px; h1 · webhook · Voz · Actualizar ahora · Avisos · Tema
       │   ├─ [aviso «Permisos insuficientes»]
       │   └─ contenido de la vista (tarjetas)
       └─ footer                    estado SSE · atajos (sin navegación)
```

- **Landmarks:**
  - un solo `banner`: la barra lateral, o la barra superior a < 1280 px;
  - la cabecera de sección es un `div` al principio de `main`, porque un segundo `header` sería otro `banner`;
  - el `footer` es el único `contentinfo`;
  - «Ir al contenido» sigue apuntando a `#app-content`.
- **Barra lateral (≥ 1280 px):**
  - `position: sticky; top: 8px; height: calc(100dvh - 16px)`; la navegación se desplaza dentro si no cabe;
  - la marca, con el logotipo de 32 px y el nombre de 17/600;
  - la navegación, con elementos separados 2 px;
  - el bloque de sesión, con la inicial (32 px, radio 8, `--selected`), «correo · rol» de 13 px recortado con elipsis (completo en `title`) y «Salir» como botón secundario con su texto visible.

    Sin sesión: «Vista pública · solo lectura» y «Iniciar sesión» como botón secundario a todo el ancho.
- **Barra superior (< 1280 px):**
  - la marca: solo el logotipo a ≤ 767 px;
  - el botón «Vistas», con icono de menú y texto visible;
  - el botón de sesión: «Iniciar sesión» o «Salir».

  El panel «Vistas» se abre bajo la barra, con `--panel`, radio 12, `--backdrop` detrás y la navegación en una columna. A ≤ 767 px añade el aviso público o «correo · rol».
- **Cabecera de sección:** el `h1` a la izquierda y las herramientas a la derecha.
  - A ≤ 767 px las herramientas pasan a una segunda fila si no caben. El estado del webhook va al final y se ajusta en varias líneas.
  - La cabecera de la página más la barra superior no superan 168 px (R12). Hoy suman 237 px.
- **Panel «Avisos»:** el mismo contenido de hoy, como tarjeta flotante de 360 px como máximo (a todo el ancho a ≤ 767 px). La modalidad es un grupo segmentado.
- **Pie:** una línea de 13 px en `--muted`, con el estado SSE a la izquierda y los atajos a la derecha.
- **Login y Modo muro** no montan `.app`: siguen con su propia raíz.

### Títulos de sección

| Ruta y ancho | `h1` de la cabecera | Títulos que bajan a `h2` o desaparecen |
|---|---|---|
| `/` a > 480 px | Monitoreo | «Cola de atención» sigue siendo `h2` |
| `/incidents/:id` | Monitoreo | El tipo de evento del detalle (`#detTitle`) pasa a `h2`; el `h2` oculto con el UUID no cambia |
| `/history` a > 480 px | Histórico | — |
| `/`, `/history` a ≤ 480 px | Guardia | El `h1` «Guardia» de `GuardMobile` desaparece |
| `/analytics` | Analítica de incidencias | El `h1` de la página desaparece |
| `/admin` y secciones | Administración | El `h1` de la página desaparece; las secciones siguen en `h2` |
| `/login` | Iniciar sesión (en la tarjeta, sin shell) | — |
| `/muro` | Centro de monitoreo (sin shell) | — |

- Desaparece el `h1.sr` «Tive · Gestor de Incidencias»: el `title` del documento ya nombra la app (A-24).
- Ningún otro encabezado de Analítica contiene «Analítica», porque `analytics.spec.ts` busca `heading` «Analítica» sin `exact`.

### Layouts por ancho

| Ancho | Shell | Monitoreo sin incidencia abierta | Con incidencia abierta |
|---|---|---|---|
| ≤ 480 | Barra superior; Guardia con su barra inferior | Guardia (R30) | Detalle solo, con «Volver al listado» (como hoy) |
| 481–767 | Barra superior; panel a todo el ancho | KPIs en 2 columnas, gráfica y cola en filas etiquetadas | KPIs, detalle a todo el ancho y contexto debajo |
| 768–1023 | Barra superior; panel encajado | KPIs en 3 columnas y gráfica; cola en filas etiquetadas mientras el contenedor mide < 46rem (hasta ≈ 805 px de ventana con letra de 16 px) y en tabla desde 46rem, según R20 | Igual que 481–767 |
| 1024–1279 | Barra superior; panel encajado | KPIs 3 × 2, gráfica y tabla | Igual que 481–767 (UI-04) |
| 1280–1919 | Barra lateral | KPIs 3 × 2, gráfica y tabla | KPIs; cola compacta de 320–380 px y detalle; contexto bajo el detalle |
| ≥ 1920 | Barra lateral | KPIs 6 × 1, gráfica y tabla | KPIs; cola, detalle y contexto en tres columnas |

- *Nota del leader (2026-12-10, no normativa):* la fila 768–1023 decía que el contenedor mide < 46rem en todo el tramo. La revisión de la fase 2 midió que la tabla aparece hacia los 805 px; R20 (umbral de 46rem) no cambia.
- Los cortes de rejilla de KPIs y de la cola son **consultas de contenedor** (`@container`), no de ventana. Así la cola junto al detalle usa filas etiquetadas sin código propio.
- La única consulta de ventana nueva es la de 1280 px (barra lateral). Las demás ya existen (480, 768, 1024, 1440, 1920).

## Mapeo del diseño a la app

| Elemento de la referencia | En la app | Decisión |
|---|---|---|
| Marca «Acme Inc.» | TM · Gestor de Incidencias · TRACKER MÉXICO GPS | Se conserva la marca actual |
| «Quick Create» | — | Se omite: no hay acción de crear (pregunta 7) |
| Botón de bandeja | — | Se omite: los avisos están en «Avisos» de la cabecera |
| Dashboard · Lifecycle · Analytics | Monitoreo · Histórico · Analítica | Mismas rutas de hoy |
| Projects · Team · grupo «Documents» | — | Se omiten. Modo muro y Administración (solo admin) van en la misma lista |
| Settings · Get Help · Search | — | Se omiten. La búsqueda vive en la cola (atajo «/») |
| Usuario con avatar y correo | Bloque de sesión (R9) | La inicial en lugar de la imagen |
| Plegar la barra lateral | «Vistas» a < 1280 px | Sin plegado en escritorio |
| `h1` de la cabecera | Título de sección | [Títulos de sección](#títulos-de-sección) |
| Enlace «GitHub» | Webhook · Voz · Actualizar ahora · Avisos · Tema | Herramientas que ya existen |
| 4 tarjetas con tendencia | 6 tarjetas de KPIs de #14, sin tendencia | Preguntas 3 y 4 |
| «Total Visitors» con periodo | «Incidencias por hora» de `GET /api/analytics` | Pregunta 5 |
| Pestañas con contador | «Vistas guardadas» con sus conteos | Mismo comportamiento (`aria-pressed`) |
| «Customize columns» · «Add section» | — | Se omiten |
| Tabla con casillas | Cola en tabla (R20), sin casillas | Pregunta 12 |
| Etiqueta de tipo · píldora de estado | Etiqueta de severidad · píldora de atención | R4 |
| «N of M row(s) selected» · filas por página · «Page X of Y» | Línea de criterio y «Siguiente» | La API pagina por cursor |
| Vacío con borde discontinuo | «Sin incidencias» | R21 |
| Inter desde Google Fonts | Inter desde paquete local | Sin peticiones externas (R5) |

## Monitoreo e Histórico (R17–R25)

### Tarjetas de KPI (R17, R18)

- **Se reutiliza `KpiStrip.svelte`** con otra rejilla: tarjetas separadas en lugar de una tira con bordes compartidos (C-31, A-25).
- **Cada tarjeta:**
  - la etiqueta, 14 px en `--muted`;
  - la cifra `strong.kpi-valor[data-testid="kpi-valor"]`, 28 px, Inter 600 y `tabular-nums`;
  - la línea de contexto, 13 px.

  El texto accesible sigue siendo «Etiqueta: valor».
- **Contexto:**
  - Críticas: «N sin atender» (`.kpi-nota`).
  - Más antigua sin atender: «meta [X min]» (`.kpi-meta`). Cuando `overTarget`, la cifra va en `--crit` y se añade «Fuera de meta» como etiqueta crítica en la posición de la insignia de tendencia del diseño. Va fuera de `.kpi-valor`, porque `console-triage-fixes.spec.ts` compara su texto exacto.
- **Rejilla:**
  - `container-type: inline-size` en la región;
  - 2 columnas; 3 desde `36rem`; 6 desde `72rem`.
- **Contenedor estrecho (< 36rem):** relleno compacto de 12 px en vertical y 16 px en horizontal, para no empujar la cola fuera de la primera vista en Histórico de Guardia más de lo que lo hace hoy la tira (C-13 queda fuera de alcance).
- **Sin tendencias.** Los estados «Cargando KPIs…» y de error no cambian.

### Gráfica «Incidencias por hora» (R19)

- **Componente nuevo `components/HourlyChart.svelte`.** Se extrae de la gráfica de Analítica y lo usan las dos vistas.
  - Recibe `hourly` y un alto: 260 px en Monitoreo y 216 en Analítica.
  - Dibuja un área con uPlot: `--chart-line` de 2 px y un degradado de `--chart-fill` a transparente.
  - Rejilla en `--line`, ejes en `--subtle` de 12 px, sin leyenda ni puntos.
  - Formatos de hora de México como hoy.
  - Pone `data-drawn-theme` con el tema con que se dibujó, para el test.
  - Debajo, la tabla oculta visualmente «Hora · Incidencias».
- **Carga en `Console.svelte`,** solo con `presentation === 'full'`, sin incidencia abierta y a más de 480 px:
  - `getAnalytics(new URLSearchParams({ period }))`, con `LatestRequest` para descartar respuestas obsoletas;
  - una sola petición en vuelo por señal SSE; si llegan varias señales durante una petición, se hace solo una más al terminar.
- **Textos, distintos de los de la cola** para no chocar en modo estricto con `r11-states` y `prototype-extras`:
  - región `section aria-label="Incidencias por hora"`, con `h2` «Incidencias por hora»;
  - subtítulo «Últimos 7 días · hora de México · todas las incidencias; no aplica los filtros de la cola»;
  - grupo `role="group" aria-label="Periodo de la gráfica"`, con «Hoy», «7 días» y «30 días»;
  - cargando: «Cargando gráfica…» (no contiene «Cargando…»);
  - vacío: «Ninguna incidencia en el periodo» (no contiene «Sin incidencias»);
  - error: «Gráfica no disponible», con el botón «Volver a cargar la gráfica». No contiene «Reintentar» ni «No se pudo cargar».
- **Estabilidad:** el contenedor reserva 260 px desde el primer render, con datos o sin ellos (R34).

### Cola (R20–R22)

- **Estructura (pregunta 12, opción a):**

  ```
  section «Lista de incidencias»  (container-type: inline-size)
  ├─ div.q-head[aria-hidden=true]   Severidad · Incidencia · Rastreador · Envío · Estado · Antigüedad
  └─ ul > li > a.q-row[aria-label=UUID][aria-current]
             ├─ span.row-top    (celda Severidad)
             ├─ span.cell …     (una por columna)
             └─ span.sr         UUID
  ```

  - `ul`, `li` y `a.q-row` comparten `grid-template-columns: subgrid` con `.q-head`. Las columnas son `minmax(7rem,auto) minmax(14rem,2fr) minmax(9rem,1fr) minmax(9rem,1fr) minmax(12rem,1.5fr) minmax(7rem,auto)`.
  - Filas de al menos 53 px, separadas por 1 px `--line`.
  - Encabezado de 44 px en `--panel2`, 12/500 en `--muted`.
- **Por debajo de 46rem de contenedor:** `.q-head` se oculta y cada `a.q-row` pasa a bloque con etiquetas visibles («Rastreador», «Envío») de 12 px, como hoy.
- **Marca de #21:** el CSS actual de `.q-row[aria-current='page']`, `.q-row.new-arrival` y su combinación se conserva sin cambios. Como la fila sigue siendo el enlace, los tests de #21 y #19 miden el mismo elemento.
- **Datos:** la columna «Tipo» desaparece de los metadatos. Rastreador y envío pasan a sus columnas, en Plex Mono. El tipo va en Inter 14/500.
- **Herramientas:** se reordenan en la cabecera de la tarjeta con el `h2` «Cola de atención» y el subtítulo «Severidad · antigüedad» (UI-08 fuera de alcance).
  - Primera fila: «Vistas guardadas» como grupo segmentado con contadores, y «Exportar Excel» a la derecha.
  - Segunda fila: la búsqueda (crece), «Filtrar por estado» y «Filtros avanzados» en Histórico, y la píldora «Nueva incidencia».
  - Debajo de las filas: la línea de criterio y «Siguiente».
  - El orden de tabulación sigue el visual.

### Detalle (R23, R24)

- **Layout:** `.console` pasa a dos áreas a ≥ 1280 px (`queue | detail`) y a tres a ≥ 1920 px.
  - Entre 481 y 1279 px con selección, `.col-queue` tiene `display: none` y el detalle ocupa `grid-column: 1 / -1`. Así desaparece la columna vacía (UI-04).
  - `.back-btn` sigue visible por debajo de 1280 px.
- **Tarjetas:** las del detalle pasan a `.card` (radio 12, relleno 20/24). Las acciones de la cabecera usan el catálogo: «Atender» primario; «Consultar en Tive» y «Resolver incidencia» secundarios.
- **A-10:** `.card-valor` deja de fijar `color`, y el estado tardío aplica `--crit` con una clase del propio componente.
- **Sensor:** «Elegir sensor» pasa a `.segmented`, con `aria-pressed` como hoy.
- **Gráfica de lecturas:** usa `lib/theme-colors.ts`. Se redibuja al alternar el tema con el mismo `MutationObserver` que Analítica.
- **Mapa de contexto (A-06, D-20):** el contenedor de Leaflet en `ContextPanel` crea su propio contexto de apilamiento (`isolation: isolate`), como ya hace `OpenAlertsMap`. La atribución y las coordenadas quedan por encima.

## Resto de pantallas (R26–R31)

| Pantalla | Cambia | Se conserva |
|---|---|---|
| Analítica (R26) | Tarjetas; «Periodo» como grupo segmentado de 44 px; 7 KPIs en tarjetas con rejilla 4 + 3 a ≥ 1024 px; `HourlyChart`; barras «Por tipo» y «Por severidad» con radio 7 y el color de cada severidad; Top 10 y Reincidentes con el estilo de la cola sobre `<table>` (que ya usan `adaptive-table`) | Datos, periodos, rango libre, notas, ceros, `role="list"` «KPIs» y tablas nativas con `cell` |
| Administración (R27) | Secciones como grupo segmentado horizontal que se ajusta en varias líneas; contenido en tarjetas; tablas con el estilo de la cola; «Volver al listado» secundario | Enlaces con `href` y `aria-current`, guardias, formularios y textos |
| Modo muro (R28, R29) | Paleta grafito; tarjetas; escala de sala ([tabla](#escala-del-modo-muro)); pines con contorno | Sin shell, cinco `.kpi` con `dd.mono` y `dd.hint`, una sola vista sin desplazamiento, OpenAlertsMap y la pantalla de sala |
| Guardia (R30) | Tarjetas de radio 12; etiqueta de severidad común (hoy `p.severity` con contorno); «Atender» primario y «Ver detalle» secundario, ambos de 44 px; pestaña activa en `--selected`; cabecera compacta | Pestañas, navegación inferior «Guardia móvil», aviso de críticas, «Más antigua sin atender», mapa, Histórico y Turno (`dl.shift`, `.shift-age`) |
| Login (R15, fase 1) | Sin shell; la marca una vez sobre la tarjeta, con «Vista pública · solo lectura» debajo; selector de tema arriba a la derecha; tarjeta de 440 px como máximo | Formulario, avisos, `next`, `main`, `h1` y «Volver al tablero público →» |
| Diálogos (R31) | `--panel`, borde `--line`, radio 14, título 18/600 y `--backdrop` | Anchos, etiquetas, foco inicial, Escape y retorno del foco |

### Escala del Modo muro

A 1920 × 1080:

| Elemento | Mínimo | Token |
|---|---|---|
| Cifra de KPI | 56 px | `--type-wall-kpi` |
| Reloj de México | 48 px | `--type-wall-clock` |
| `h1` «Centro de monitoreo» y títulos de panel | 24 px | `--type-title` |
| Tipo de evento en «Críticas abiertas» | 24 px | `--type-title` |
| Etiquetas de KPI, identificador, espera, estado, leyenda, eventos y conexión | 20 px | `--type-wall-body` |

- Se mantiene `grid-template-rows: auto auto minmax(…, 1fr) auto` para que el documento no se desplace. La lista de críticas conserva su desplazamiento interno (A-21 fuera de alcance; riesgo RD11).
- Por debajo de 1440 px, el muro usa la escala de escritorio.
- *Nota del leader (2026-12-11, no normativa):* las cinco cifras comparten tamaño, el del grupo de longitud de la más larga (`figureLength`, N2 de la fase 1). Con 9 caracteres o más en «Más antigua sin atender» (1000 h o más sin atender, por ejemplo `123456:06`), a 1920 px las cinco bajan a 48 px, por debajo del mínimo de 56 px de la tabla. Manda R33 (sin recortes). Es un caso extremo, aceptado en la revisión de la fase 3 (H10).

## Accesibilidad y responsive (R32–R34)

- **Se conserva de #20:** objetivos de 44 px, foco visible, `rem`, movimiento reducido, cero hallazgos axe `serious`/`critical`, reflujo a 320 px y CLS ≤ 0,10.
- **Orden de tabulación a ≥ 1280 px:**
  1. «Ir al contenido»;
  2. navegación;
  3. sesión;
  4. herramientas de la cabecera;
  5. contenido.
- **Orden de tabulación a < 1280 px:**
  1. «Ir al contenido»;
  2. «Vistas»;
  3. sesión;
  4. herramientas;
  5. contenido.
- **Margen de `r12-keyboard`:** a 360 px, en Histórico de Guardia, el test recorre como mucho 30 paradas hasta «Abiertas». Con la barra superior hay unas 14 paradas antes. Las herramientas no pueden crecer en paradas.
- **El panel «Vistas»** usa un `button` con `aria-expanded` y `aria-controls`, no `<details>`. Escape lo cierra y devuelve el foco; elegir una vista o hacer clic fuera también lo cierra.

  En `ui-redesign-a.spec.ts`, `getByText('Vistas', { exact: true })` sigue encontrando un único elemento, el botón. Por eso ningún otro texto visible es exactamente «Vistas».

## Ganchos que se conservan

Ningún test cambia por estos elementos; el implementer no los renombra.

- **Landmarks y regiones:**
  - `banner` con `navigation` «Vistas», un único `main` y un único `footer`;
  - regiones «Resumen del turno», «Cola de incidencias», «Lista de incidencias», «Detalle», «Detalle de la incidencia», «Contexto», «Acciones operativas», «Protocolo» y «Secciones de administración».
- **Clases e ids:** `a.q-row` (con `aria-label`, `aria-current` y `.row-top`), `.new-arrival`, `.kpi-valor` y `data-testid="kpi-valor"`, `.kpi-meta`, `.kpi-nota`, `.duo-count`, `.shift-age`, `.wall .kpi`, `dd.mono`, `dd.hint`, `#cola-buscar`, `.uplot`, `.back-btn` y `#app-content`.
- **Encabezados:** «Cola de atención», «Guardia», «Analítica de incidencias», «Iniciar sesión», «Centro de monitoreo», «Catálogo de severidad», «Auditoría», «Evolución por hora», «Resolver incidencia» y el `h2` oculto con el UUID.
- **Textos y nombres:**
  - Monitoreo, Histórico, Analítica, Modo muro, Administración, Vistas;
  - Actualizar ahora, «Cambiar a tema …», Avisos, Probar voz, Activar audio, Silenciada;
  - Vista pública · solo lectura, Iniciar sesión, Salir;
  - Siguiente, Reintentar, Cargando…, Sin incidencias, No se pudo cargar · Reintentar;
  - Nueva incidencia, Volver al listado, Atender, Ver detalle de …;
  - «Abiertas: N», «Abierta · condición cerrada»;
  - «En vivo (SSE)», «J/K»;
  - «Volver al tablero público →».

## Tests que cambian

Única lista de cambios de expectativa permitidos (R36). Cualquier otro cambio en `apps/web/tests/` existentes solo puede tocar selectores, y el reviewer lo justifica.

| Archivo · test | Hoy | Con #25 | Requisito |
|---|---|---|---|
| `ui-theme.spec.ts` · tokens (~L66–103) | Lee el CSSOM: `body` 14 px, `.chip` 6 px, `.panel` 8 px, `.sev` 4 px y `.kpi-valor` 26 px Plex Mono | Estilos computados de elementos: `body` 14 px; botón de grupo segmentado 7 px; tarjeta 12 px; etiqueta de severidad 7 px; `kpi-valor` 28 px Inter | R5, R6, R36 |
| `ui-theme.spec.ts` · fuentes | Plex Sans 400 y 600/700; Plex Mono 400 y 600 | Inter 400, 500 y 600; Plex Mono 400 y 600 | R5 |
| `ui-console.spec.ts` · «R1: franja de 6 KPIs y 3 columnas» (~L152–164) | `kpi-valor` 26 px. Sin selección, a 1280 px: Detalle y Contexto visibles con «Selecciona una incidencia de la cola para ver el detalle.» | `kpi-valor` 28 px. Sin selección: «Incidencias por hora» y la cola visibles; Detalle y Contexto ausentes. El título del test cambia a «R1: KPIs, gráfica y cola en escritorio» | R17, R19, R23 |
| `ui-paginas.spec.ts` (~L54) | Enlace «Monitoreo» en `footer` | Enlace «Monitoreo» en la navegación del `banner`; el `footer` no tiene enlaces | R8, R14 |
| `ops-readonly.spec.ts` (~L110) | `rgb(177, 192, 191)` (`--muted` de #20) | `rgb(161, 161, 170)` (`--muted` nuevo) | R1 |
| PNG de `screenshots/ui-redesign/` | Aspecto de #20 | Aspecto de #25, más los estados nuevos | R37 |
| PNG sueltos de `screenshots/` (`main-*`, `login-*`, `muro-*`…) que escribe `ui-a11y.spec.ts` | Aspecto de #20 | Se regeneran con el aspecto de #25 como efecto lateral. No forman parte de la matriz | — |

## Tests que siguen igual

Pasan sin cambiar expectativas ni selectores:

- **#20:**
  - `ui-redesign-a.spec.ts`, con sus flujos: menú «Vistas» a < 768 px, «7 días» de 44 px, muro, diálogo a 320 px y estabilidad con SSE. Solo cambian los PNG que escribe;
  - `ui-responsive.spec.ts`, `ui-extensions.spec.ts`, `ui-a11y.spec.ts`, `dashboard-a11y.spec.ts`, `analytics-a11y.spec.ts`;
  - `ui-login.spec.ts`, incluido `255,125,125`;
  - `r12-keyboard.spec.ts`.
- **#21 y #19:** `console-triage-fixes.spec.ts` y `prototype-extras-console.spec.ts`.
- **#24:** `tive-location-mapping.spec.ts`.
- **Funcionales:**
  - `r1-spa`, `r7-list`, `r8-detail`, `r10-live` y `r11-states`;
  - `auth-session`, `audible-alerts`, `dashboard-filters` y `dashboard-export`;
  - `analytics`, `admin-catalog`, `catalog-severity`, `reconciliation` y `audit-tive-live`;
  - `ops-actions`, `gap-webhook` y `alias-and-format`.
- **Unitarios** de `apps/web/src/lib/*.test.ts` y todos los de `apps/api`.

## Matriz de capturas

- **Ruta y nombres:** se regenera en su sitio `apps/web/tests/screenshots/ui-redesign/`, con los nombres de hoy (`<vista>-<ancho>x<alto>-<light|dark>.png`), más 16 estados nuevos (pregunta 10).

| Familia | Estados | Generador |
|---|---|---|
| Parte A: `analitica`, `admin-usuarios`, `admin-catalogo`, `admin-auditoria`, `admin-conciliacion`, `login`, `muro` × 6 tamaños × 2 temas | 84 | `ui-redesign-a.spec.ts` (sin cambios de flujo) |
| Login: `login-invalido-expirado-390x440-dark`, `login-dialogo-expirado-320x440-light` | 2 | `ui-redesign-a.spec.ts` |
| Parte B: `monitoreo-detalle` (6 × 2), `historico` (6 × 2), `guardia-{alertas,mapa,historico,turno}` (360x844 y 390x844 × 2), `cierre-guiado-{390,768,1440}` × 2 y `detalle-sin-ubicacion` (360x844 y 390x844 × 2) | 50 | `ui-redesign-b.spec.ts` (nuevo y versionado) |
| Nuevos: `monitoreo-resumen` en 768x1024, 1024x768, 1280x720, 1440x900 y 1920x1080 × 2 temas | 10 | `ui-redesign-b.spec.ts` |
| Nuevos: `monitoreo-detalle-1280x720` × 2 temas | 2 | `ui-redesign-b.spec.ts` |
| Nuevos: `vistas-abierto` en 390x844 y 1024x768 × 2 temas | 4 | `ui-redesign-b.spec.ts` |
| **Total** | **152** | |

- **Fixture común:** la de `ui-redesign-a.spec.ts` se extrae a `apps/web/tests/helpers/visual/fixture.ts` para que la usen los dos generadores. Incluye reloj fijo, datos anonimizados, SSE simulado, teselas locales, `document.fonts.ready` y movimiento reducido.
  - Es la misma ruta y el mismo nombre que planea #22 (fase 0), para que #22 los herede.
  - La fixture simula también `GET /api/analytics` en Monitoreo.
- **`verify()` en cada estado:** desbordes ≤ 1 px, axe sin `serious` ni `critical` (R32) y la captura de página completa.
- **Test `R37 (#25)`:** compara la lista de PNG de la carpeta con la de esta tabla.
- **Sin regresión visual automática:** las capturas son evidencia para el humano. La comparación automática de píxeles llega con #22.

## Fases y aprobación

| Fase | PR | Requisitos | Capturas que aprueba el humano |
|---|---|---|---|
| 1 · Tokens y estructura | `feat(ui-dashboard-redesign): tokens grafito y estructura común (fase 1)` | R1–R16, más R32–R36 sobre lo tocado | Matriz completa: todas las pantallas con la paleta y el shell nuevos; el interior de cada vista puede seguir con la disposición de #20 |
| 2 · Monitoreo | `feat(ui-dashboard-redesign): Monitoreo con tarjetas, gráfica y cola en tabla (fase 2)` | R17–R25, más R32–R36 | `monitoreo-*`, `historico-*`, `guardia-historico-*`, `detalle-sin-ubicacion-*`, `vistas-abierto-*` |
| 3 · Resto y cierre | `feat(ui-dashboard-redesign): Analítica, Administración, muro, Guardia y diálogos (fase 3)` | R26–R31, más R32–R37 completos | Matriz completa, de las 152 |

- **Cada fase** es un PR con su revisión. La fase solo se cierra cuando el humano aprueba las capturas. El leader anota la aprobación, con fase y fecha, en `progress/impl_ui-dashboard-redesign.md`.
- **Fase 1:** `ui-redesign-b.spec.ts` y la fixture común se crean en esta fase, antes de tocar estilos. La primera ejecución genera la línea de base con el aspecto de #20, para que el humano pueda comparar antes y después.
- **Estado de la feature:** sigue `in_progress` entre fases. Pasa a `done` tras la fase 3, con el reviewer y la aprobación de la matriz completa.

## Hallazgos del diagnóstico

Fuente: `progress/ui_diagnostico/`.

### Se resuelven de paso

| Hallazgos | Cómo | Requisito |
|---|---|---|
| UI-04 · A-04 · C-02 | El detalle ocupa todo el ancho entre 481 y 1279 px | R23 |
| A-03 · C-11 · UI-10 (margen) | Márgenes comunes, también en el detalle móvil | R13 |
| D-11 · C-32 · UI-15 (márgenes) | Panel principal con relleno común | R13 |
| A-16 · C-12 | Cabecera móvil de 168 px como máximo | R12 |
| A-17 · C-18 · UI-10 (doble barra) | Sin barra inferior del shell | R11 |
| A-24 · C-26 | Una sola navegación «Vistas» y un solo `h1` | R8, R10 |
| C-27 | Login sin chrome | R15 |
| A-09 · C-03 · UI-13 | Tabla densa, tipo una sola vez y monoespaciada solo para identificadores | R5, R20 |
| A-15 · D-04 · D-18 | Escala tipográfica en `rem`, con 12 px como mínimo | R5 |
| D-21 | Solo se cargan los pesos usados | R5 |
| C-04 | Píldoras de atención con igual peso | R4 |
| A-13 · C-22 · D-08 | Una sola etiqueta de severidad | R4 |
| D-06 · A-12 · C-24 | Seleccionado común; `--hover` distinto de `--panel2` | R2, R16 |
| D-05 · UI-16 · D-15 | Catálogo de controles y tarjetas con geometría común (los componentes siguen en #22) | R6, R16 |
| C-07 · A-19 | Sensor como grupo segmentado | R16, R24 |
| D-09 · A-11 · C-08 | Gráficas y pines con colores de token y redibujo al cambiar de tema | R1, R19, R24, R29 |
| A-10 | «Tiempo sin cerrar» en `--crit` | R24 |
| A-06 · D-20 (mapa de contexto) | Atribución por encima de Leaflet | R24 |
| A-05 · C-15 · UI-12 | Pines con contorno | R29 |
| A-08 · C-16 · UI-11 (escala) | Escala de sala en el muro | R28 |
| C-10 | Webhook sin aspecto de campo | R16 |
| C-25 | Vacío de la cola en recuadro discontinuo | R21 |
| C-28 · D-16 | Diálogos con el mismo fondo, borde y título | R31 |
| C-31 · A-25 | Tarjetas de KPI separadas y alineadas | R17 |
| D-02 | `ui-theme.spec.ts` sin CSSOM | R36 |
| D-14 (parcial) | Las reglas reescritas no usan selectores por `aria-label` | R16 |
| D-10 · D-17 (parcial) | Las reglas reescritas usan los tokens de movimiento y los cortes comunes | R6 |

### No se tocan

| Hallazgos | Motivo o destino |
|---|---|
| A-01 · UI-07, A-07, A-18, UI-03, UI-08, C-23, C-33, C-34, C-35, A-14 · C-17 · UI-14 | Texto y semántica, no estructura: feature de accesibilidad y texto |
| UI-05, UI-09 · C-14, UI-17 | Defectos de lógica: segunda feature de correcciones |
| A-21, C-21, C-09 | Modo muro: «+N más», 1024 px y teselas en oscuro |
| UI-10 (resto), C-13, C-06, C-19, C-20 | Guardia y cierre guiado: navegación dentro del detalle, primera vista de Histórico, casillas, acción final a 390 y atajos en móvil |
| A-23 | Rendimiento: división del código por ruta |
| D-01, D-03, D-07, D-12, D-13, D-19, D-22, A-20 · C-29, A-22, C-30 | Mantenibilidad del CSS y regresión visual: #22 |
| C-05 | Repeticiones en la cabecera del detalle: se conserva la información de #20 |

## Ajustes que necesitará la spec de #22

#25 no edita la spec de #22. Al cerrar la fase 3, `spec_author` redacta este ajuste y el humano lo aprueba antes de que #22 pase a `in_progress` (pregunta 11).

1. **Línea base:** el aspecto de referencia de la fase 0 es el de #25, no el de #20. Hay que añadir #24 y #25 a la precondición que impide generar referencias.
2. **Matriz (R1, R5, R7):** son 152 estados, no 136, con los nombres de [Matriz de capturas](#matriz-de-capturas). `ui-redesign-b.spec.ts` y `tests/helpers/visual/fixture.ts` ya existen: #22 los adopta y no los crea.
3. **R8:** `ui-theme.spec.ts` ya no lee el CSSOM y sus valores son los de #25. Queda solo la prueba de higiene, si #22 la mantiene.
4. **R10 y R11:**
   - los semánticos de la capa 2 incluyen `--content`, `--outline`, `--subtle`, `--count-bg`, `--chart-line`, `--chart-fill`, `--pin-halo` y `--backdrop`;
   - desaparecen como tokens nuevos de #22 `#2563eb` y los dos fondos de diálogo, que #25 ya retira;
   - las familias son Inter y Plex Mono.
5. **R12:** los repliegues y reglas muertas que #25 reescriba ya no existen. Hay que recontar.
6. **R14 y R15:**
   - radios 7, 8, 10, 12 y 14 px, más 999 px;
   - espaciado con 2 y 20 px;
   - tipografía con 12, 17, 20, 48 y 56 px. Desaparece `--type-title-wide`.

   Las listas de valores fuera de escala cambian.
7. **R17:** la tabla de migración de 18 reglas de botón se rehace a partir de las clases `.btn*` y `.segmented` de #25. Los presets bajan.
8. **R18:** SeverityBadge tiene un solo aspecto, la etiqueta de #25, sin variante `outline`, e incluye el uso en Modo muro.
9. **R19:** los tamaños y el fondo de Dialog salen de #25.
10. **R20:** cambian las cuentas de selectores por `aria-label`.
11. **R23:** cambian los valores fijados en tests: `ui-console` 28 px y `ops-readonly` `rgb(161, 161, 170)`.
12. **Fuera de alcance de #22:** salen los puntos de la fase 4 que #25 ya resuelve:
    - márgenes de la consola y hueco de 768–1279;
    - escala del muro y apariencia única de severidad;
    - selección y *hover*;
    - color de la gráfica, fondo de los diálogos y peso 700.
13. **`--road` y `--road2`:** #25 los conserva. Los retira #22 si no tienen uso.

## Archivos afectados

- **Estilos y fuentes:**
  - `apps/web/src/app.css`: tokens, escala, base, shell, catálogo de controles y `.q-row`;
  - `apps/web/src/main.ts`: fuentes;
  - `apps/web/package.json` y el lockfile: `@fontsource/inter`.
- **Shell:** `apps/web/src/App.svelte`, con el shell, el panel «Vistas», la cabecera de sección y el pie. Puede partirse en `components/shell/` (`Sidebar.svelte`, `SectionHeader.svelte`, `ViewsMenu.svelte`) si el implementer lo ve más claro.
- **Páginas:** `apps/web/src/pages/Console.svelte`, `Detail.svelte`, `Analytics.svelte`, `Admin.svelte`, `Wall.svelte`, `GuardMobile.svelte` y `Login.svelte`.
- **Componentes:**
  - `KpiStrip.svelte`, `ContextPanel.svelte`, `OpenAlertsMap.svelte`, `WebhookIndicator.svelte`, `GuidedCloseDialog.svelte`, `TiveLivePanel.svelte`, `AudioLogView.svelte`, `AuditLogView.svelte` y `AudioNotice.svelte`;
  - nuevo: `components/HourlyChart.svelte`.
- **Presentación:** nuevo `apps/web/src/lib/theme-colors.ts`, que lee los tokens de color en tiempo de dibujo y avisa al cambiar `data-theme`. No hay otro cambio en `lib/`.
- **Tests:**
  - nuevos: `apps/web/tests/ui-dashboard-redesign.spec.ts` (R1–R37), `apps/web/tests/ui-redesign-b.spec.ts` y `apps/web/tests/helpers/visual/fixture.ts`;
  - cambian los de [Tests que cambian](#tests-que-cambian) y los PNG de `screenshots/ui-redesign/`.
- **Documentación:** `docs/design/maqueta.md`, que señala esta spec como referencia vigente.
- **Sin cambios:** `apps/api/**`, `packages/**` y los contratos HTTP y SSE.

## Alternativas descartadas

- **Utilidades de Tailwind en el marcado.** Es decisión de #22. #25 escribe CSS con tokens, que #22 puede pasar a `@theme` sin cambio visual.
- **Capa de primitivos ahora.** Duplicaría la fase 1 de #22 y obligaría a renombrar dos veces.
- **Componentes base (Button, SeverityBadge, Dialog).** Son de #22. #25 deja el aspecto unificado en clases, que es lo que esos componentes envolverán.
- **Barra lateral desde 1024 px.** El contenido quedaría en 720 px: la cola pasaría a filas etiquetadas y el detalle se estrecharía. 1280 px ya es un corte de la app.
- **Barra lateral plegable en escritorio.** No responde a ninguna necesidad del turno y añade estado persistente.
- **Navegación inferior fija en móvil, como hoy.** Duplica la barra de Guardia (A-17).
- **Desplazamiento horizontal en tablas, como el diseño.** Contradice #20 R10 (pregunta 8).
- **`<table>` nativa para la cola.** Pregunta 12.
- **Acento verde petróleo.** Pregunta 2.
- **Tendencias con dos llamadas a Analítica.** Es una métrica nueva (pregunta 4).
- **Gráfica con los filtros de la cola.** `GET /api/analytics` solo acepta periodo o rango, así que haría falta cambiar la API.
- **Endpoint nuevo para Monitoreo.** Prohibido: la API no cambia.
- **Inter desde Google Fonts.** Haría peticiones externas desde la sala y depende de la red. Se usa un paquete local.
- **Un solo PR.** Demasiado grande para revisar capturas con criterio. Se divide en tres fases.

## Riesgos

| ID | Riesgo | Mitigación |
|---|---|---|
| RD1 | Volumen: casi todos los `.svelte` y `app.css` cambian; los PR son grandes | Tres fases, cada una con su PR y revisión; una sola feature en progreso; #24 fusionada antes de crear la rama |
| RD2 | Tests e2e acoplados a selectores y estilos (`.q-row`, `.kpi-valor`, `footer`, navegación en `banner`, «Vistas») | [Ganchos que se conservan](#ganchos-que-se-conservan); la fila sigue siendo el enlace; R36 limita los cambios a la tabla; suite completa en cada fase |
| RD3 | Colisiones de texto en modo estricto: «Sin incidencias», «Reintentar», «Cargando…», «Analítica», «Vistas» | Textos de la gráfica definidos en [Gráfica «Incidencias por hora»](#gráfica-incidencias-por-hora-r19); ningún otro texto visible igual a «Vistas»; ningún encabezado de Analítica más con «Analítica» |
| RD4 | Choque con #22: referencias, valores fijados, conteos y componentes | #22 no empieza hasta cerrar #25; [ajustes](#ajustes-que-necesitará-la-spec-de-22) aprobados por el humano; #25 no crea componentes base |
| RD5 | Carga en la API: la gráfica pide `/api/analytics` con cada señal SSE | Una petición en vuelo y una pendiente como mucho; solo sin incidencia abierta y a más de 480 px; el reviewer mide el tiempo de respuesta con 30 días en la base de prueba y lo anota |
| RD6 | Dependencia nueva de fuente: peso de descarga, licencia y saltos al cambiar la fuente | Paquete local, tres pesos y subconjunto latino; licencia OFL-1.1; la matriz espera `document.fonts.ready`; prueba de CLS (R34) |
| RD7 | Gráficas y pines que no siguen al tema | `lib/theme-colors.ts` y redibujo con `MutationObserver`; tests R19, R24 y R29 alternan el tema |
| RD8 | Barra lateral `sticky` que deja de fijarse si un ancestro tiene `overflow` | Test R7 con desplazamiento de 1000 px |
| RD9 | `subgrid` y consultas de contenedor | Chromium los soporta, y es el único navegador del proyecto; sin JS para el layout |
| RD10 | Pérdida de accesibilidad de #20 | axe en cada estado de la matriz y suites de accesibilidad sin cambios |
| RD11 | Con la escala nueva caben menos críticas en el muro, y la lista se desplaza sin aviso (A-21) | El KPI «Críticas» da el total; validación en la sala (pregunta 9); A-21 en una feature posterior |
| RD12 | Las capturas de la parte B no se pueden reproducir hoy | `ui-redesign-b.spec.ts` versionado desde la fase 1, con su línea de base de #20 |
| RD13 | El presupuesto de 30 tabulaciones de `r12-keyboard` | Barra superior con pocas paradas; el test no cambia |
| RD14 | Las teselas reales tienen colores distintos de la de prueba (agua, parques) | El contorno oscuro de 2 px da contraste sobre cualquier tesela clara |

## Enmienda 1: cola paginada y filtros sin cambio de ruta

> Pedida por el humano el 2026-12-11. Los requisitos son R38–R47, y las modificaciones están en [requirements.md § Enmienda 1](requirements.md#enmienda-1-2026-12-11-cola-paginada-y-filtros-sin-cambio-de-ruta). Se implementa como fase 4.
> Esta sección describe la opción recomendada de cada pregunta E1. Las líneas citadas son las de `d8e2d88`.

### Diagnóstico

**Paginación**

| Dónde | Qué hace hoy |
|---|---|
| `apps/api/src/dashboard/infrastructure/dashboard.routes.ts:56` → `application/list-incidents.use-case.ts:19-37` → `infrastructure/drizzle-dashboard-repository.ts:132-219` | `GET /api/dashboard/incidents`: `limit` de 1 a 100 (25 por defecto); `ORDER BY opened_at DESC, id DESC` y `LIMIT limit + 1` para saber si hay siguiente; sin total |
| `apps/api/src/dashboard/domain/dashboard-cursor.ts` | Cursor opaco en base64url con `openedAt`, `id`, `status` y `fh`, la huella de los filtros, que incluye `actorUserId`. Un cursor de otro filtro da `400` |
| `apps/api/src/incidents/{infrastructure/operator.routes.ts,infrastructure/drizzle-operator-store.ts,application/operations-cursor.ts}` | Paginan `GET /api/incidents/:id/operations`, no la cola. El brief del leader los citaba por error |
| `Console.svelte:102-117` | `listParams()` pide `limit=25` y `cursor` |
| `Console.svelte:176-204` | `load(cursor, append)` pide la lista y, después, los KPIs y los conteos de las vistas en cada llamada |
| `Console.svelte:259-263`, `:825-827` | `more()`: «Siguiente» añade la página siguiente (`append`) |
| `Console.svelte:255-257`, `:461-473` | «Reintentar» y cada cambio de `reloadToken` (señal SSE o «Actualizar ahora») llaman a `load(null, false)`: la lista vuelve a las 25 primeras filas |
| `Console.svelte:425-447` | `loadCounts()`: un `GET /api/dashboard/kpis` por vista, con `openCount` (abiertas y en progreso) |
| `Console.svelte:371-388` | J: siguiente fila, con vuelta a la primera (`% ids.length`). K: anterior, sin vuelta |
| `components/AuditLogView.svelte:10-77`, `:150-153` | Precedente: pila de cursores y `nav` «Páginas de auditoría» con «Anterior» y «Siguiente» |
| `reference/dashboard-design.dc.html:141-150` | La referencia sí trae paginación: «Rows per page» (10/20/30), «Page 1 of 1» y botones de icono de 36 px |

**Filtros**

| Dónde | Qué hace hoy |
|---|---|
| `Console.svelte:130-132` | `basePath()`: `/history` solo si `pathname === '/history'`; si no, `/` |
| `Console.svelte:134-147`, `:206-208` | `currentPath()` y `syncUrl()`. Lo llaman `setFilter`, `setView`, `applyFilters`, `clearFilters` (`:210-236`) y el Enter de la búsqueda (`:673-678`) |
| `Console.svelte:750`, `:756` | `href` y clic de la fila: `/incidents/:id`, sin consulta |
| `Console.svelte:379`, `:387` | J/K: `/incidents/:id`, sin consulta |
| `Console.svelte:337`, `:580` | Selección automática y píldora de #19: `/incidents/:id` + `window.location.search` |
| `Console.svelte:853` | «Volver al listado» fuera de Guardia: `onNavigate('/')` |
| `App.svelte:614-627` | Detalle: otra instancia de `Console` con `history={false}` (`:623`). Abrir una incidencia recarga la cola desde cero, con la consulta de la URL del detalle |
| `App.svelte:634-642` | Lista: su propia instancia de `Console`, con `history={isHistoryPath()}` |
| `App.svelte:200-206`, `:340`, `:349` | `sectionTitle()` y `aria-current` de «Vistas»: el detalle siempre es Monitoreo |
| `App.svelte:54-69`, `lib/mobile-guard.ts:27-33` | A ≤ 480 px, `navigate()` guarda `guardReturn` y Guardia pasa la navegación de su Histórico por `guardHistoryChange` |

- **Historia:** `basePath()` es de `ea280fc`. El clic y J/K sin consulta vienen de #11 y #19; la fase 2 conservó los mismos destinos en `e85e2b9` y `0563b1d`.

### Paginación (R38–R43)

#### Modelo

- **Pila de cursores**, como en `AuditLogView.svelte`. Empieza en `[null]`. La página N es la longitud de la pila, y su cursor es el último elemento.

  | Evento | Pila | Petición |
  |---|---|---|
  | «Siguiente» | añade el `nextCursor` de la página actual | Solo la lista |
  | «Anterior» | quita el último | Solo la lista |
  | Cambio de consulta o de sección | vuelve a `[null]` | Lista, KPIs y conteos, como hoy |
  | Señal SSE, «Actualizar ahora», «Reintentar» | no cambia | Lista con el último cursor; KPIs y conteos como hoy |
  | Página N ≥ 2 recargada y vacía | quita el último y repite | Solo la lista |
  | `400` al pedir una página | vuelve a `[null]` | Solo la lista |

- **`load()` se parte en dos:** la recarga completa, igual que hoy pero con el cursor de la página actual, y el cambio de página, que solo pide la lista. Las dos descartan respuestas tardías con `requestId`, como hoy.
- **Mientras carga,** una bandera hace que otra pulsación de «Anterior» o «Siguiente», o una J o K en el borde, no pida nada.
- **Módulo opcional:** la pila puede ir en `lib/queue-pages.ts`, con funciones puras y unitarios (R35 modificado).
- **Conjunto de claves:** la página N + 1 empieza justo después de la última fila que el operador vio en la página N, aunque lleguen altas. No hay duplicados.
  - La fila que las altas empujan fuera de la página 1 no aparece en la página 2 ya pedida.
  - Reaparece al volver a la 1 y pedir otra vez la 2 (RE2).

#### Dónde vive la página (R41)

- **A > 480 px, `App.svelte` monta una sola `Console`** para `/`, `/history` y `/incidents/:id`:
  - con `selectedId={detailId()}`;
  - dentro de `{#key queueSection()}`.

  Así la página, los filtros y las filas siguen al abrir y cerrar el detalle, y cambiar de sección vuelve a montar la cola en la página 1.
- **La recarga por consulta (`Console.svelte:461-473`)** compara la consulta normalizada, es decir, los nueve parámetros de la cola. Ni `section` ni el orden cuentan. Abrir el detalle con la misma consulta no recarga la cola.
  - De paso, la incidencia abierta ya no espera a que llegue la cola, y desaparece el salto de H6 al abrir desde la lista.
- **A ≤ 480 px no cambia:** Guardia y el detalle solo siguen con sus instancias.

#### Pie de la cola (R38–R40)

```
div.q-foot                                   flex, wrap, separación 8/12 px
├─ p.active-criterion[role=status]           «Página 2 · 25 en lista · vista Críticas»
└─ nav[aria-label="Páginas de la cola"]      margin-left: auto; solo con más de una página
    ├─ button.btn   ‹ Anterior
    └─ button.btn   Siguiente ›
```

- **Botones:** `.btn` secundarios de R16:
  - 44 px, borde `--outline`, fondo transparente y `--hover` al pasar el puntero;
  - el chevron es de 16 px, con `aria-hidden` y el trazo de la referencia (`m15 18-6-6 6-6` y `m9 18 6-6-6-6`);
  - separados 8 px.
- **Deshabilitados:**
  - en los extremos, `disabled`;
  - mientras carga, `aria-disabled="true"`, para no perder el foco;
  - `app.css:262` ya da la opacidad 0,5 en los dos casos.
- **Por contenedor:**

  | Contenedor | Pie |
  |---|---|
  | Tabla (≥ 46rem: Monitoreo e Histórico desde unos 805 px, sin detalle) | Una línea, con el criterio a la izquierda y la navegación a la derecha |
  | Filas etiquetadas (< 46rem: de 481 a unos 805 px, y la cola de 320–380 px junto al detalle) | El criterio en una línea y, si no cabe, la navegación debajo, alineada a la derecha |
  | Guardia · Histórico (360 y 390 px) | Igual que en filas etiquetadas. Los dos botones caben en una línea (≈ 225 px) |

- **Temas:** solo usa tokens que ya existen; nada nuevo en la [tabla de contraste](#contraste-medido). El estado deshabilitado está exento del contraste mínimo (WCAG 1.4.3).
- **«Página N» solo va en la línea de criterio.** Es la región viva que ya existe. Una segunda región `status` en «Lista de incidencias» rompería el modo estricto de `R21 (#25)`.

#### Foco (R39)

- **Tras cambiar de página con los botones,** el foco pasa a la primera `a.q-row`, que se trae a la vista con `scrollIntoView({ block: 'nearest' })`, instantáneo con movimiento reducido. Es el mismo patrón de la fila de J/K en R23.
- **Solo la barra lateral de ≥ 1280 px es `sticky`** (`app.css:775`), y queda a un lado de la cola: la fila no queda tapada en ningún ancho.
- **J y K** no mueven el foco: cambian la selección, como hoy.

#### Tiempo real (R42)

- La recarga por `reloadToken` pide la página actual, no la 1.
- La selección visual de #19 no cambia: `decideVisualSelect` recibe `visibleInQueue: false` para un alta que no está en la página visible, y la decisión acaba en «Nueva incidencia».

#### J/K en el borde (R43)

- **`onKeydown`:**
  - si la fila abierta es la última y hay `nextCursor`, pide la página siguiente y, al llegar, navega a su primera fila;
  - K es simétrico.
- **Al final de la última página,** J deja de dar la vuelta: desaparece el `% ids.length`.

#### Dónde aplica

| Vista | Paginación |
|---|---|
| Monitoreo, Histórico y Guardia · Histórico | Sí: los tres usan la cola de `Console`. Guardia la monta con `presentation="history-only"` |
| Guardia · Alertas | No: `loadOpenIncidents` recorre todas las páginas de abiertas y en progreso |
| Modo muro y Analítica | No |
| Auditoría | Ya pagina |

### Filtros sin cambio de ruta (R44–R47)

#### Rutas

- **`queuePath()`** es `basePath()` más la consulta. `basePath()` deja de leer `window.location.pathname` y usa la sección de la cola: `/history` con `history` y `/` sin él.
  - En Guardia · Histórico, `guardHistoryChange` ya convierte `/history?…` en `/?…&guard=historico` (`lib/mobile-guard.ts:27-33`). `r12-keyboard.spec.ts` no cambia.
- **`incidentPath(id)`** es `/incidents/<id>`, más la consulta y, con `history`, `section=history`.
- **`currentPath()`:**
  - con una incidencia abierta y `presentation === 'full'`, devuelve `incidentPath(selectedId)`;
  - si no, `queuePath()`.
- **Usan `incidentPath()`:**
  - el `href` y el clic de la fila (`:750`, `:756`);
  - J/K (`:379`, `:387`);
  - la selección automática (`:337`) y la píldora (`:580`).
- **«Volver al listado»** (`:853`) usa `queuePath()`. En Guardia sigue `onDetailBack`.
- **Módulo opcional:** las dos funciones pueden ir en `lib/queue-url.ts`, con unitarios (R35 modificado).

#### Sección

- **`App.svelte` añade `queueSection()`:**
  - a más de 480 px, devuelve `history` en `/history` y en `/incidents/:id?section=history`, y `monitor` en el resto;
  - la usan la prop `history` de `Console`, `sectionTitle()` (`:200-206`) y el `aria-current` de «Monitoreo» e «Histórico» (`:340`, `:349`).
- **`section` no es un filtro:** `parseSearch()` lo ignora y nunca llega a la API.
- **Un valor desconocido** se ignora, y el detalle queda en Monitoreo.

#### Ejemplos

| Desde | Acción | Hoy | Con la enmienda |
|---|---|---|---|
| `/history?status=resolved` | Clic en una fila | `/incidents/A`, en Monitoreo y con la cola sin filtros | `/incidents/A?status=resolved&section=history`, en Histórico |
| `/incidents/A?status=resolved&section=history` | «Críticas» | — | `/incidents/A?status=resolved&view=critical&section=history` |
| `/?view=critical` | Clic en la fila A y, después, «Todas» y «Críticas» | `/incidents/A`, con la cola en «Todas»; después, «Críticas» lleva a `/?view=critical`, sin detalle | `/incidents/A?view=critical`; después, `/incidents/A` y otra vez `/incidents/A?view=critical`, siempre con el detalle |
| `/incidents/A?view=critical`, a 1024 px | «Volver al listado» | `/` | `/?view=critical`, en la misma página |
| `/` | J | `/incidents/A` | `/incidents/A` (igual) |

### Ganchos nuevos

- `nav` «Páginas de la cola», con los botones «Anterior» y «Siguiente», dentro de la región «Lista de incidencias».
- El parámetro `section=history` en la URL del detalle.
- **Se conservan:**
  - el nombre «Siguiente»;
  - un solo `role="status"` en «Lista de incidencias»;
  - el `href` `/incidents/:id` exacto de `a.q-row` en Monitoreo sin filtros;
  - los de [Ganchos que se conservan](#ganchos-que-se-conservan).

### Tests que cambian (enmienda 1)

Se añaden a [Tests que cambian](#tests-que-cambian) para R36.

| Archivo · test | Hoy | Con la enmienda 1 | Requisito |
|---|---|---|---|
| `ui-dashboard-redesign.spec.ts` · «R21 (#25): herramientas de la cola…» (~L1593) | `toHaveText('2 en lista')`, con una página siguiente simulada | `toHaveText('Página 1 · 2 en lista')`. La posición de «Siguiente» no cambia | R21, R39 |
| `ui-redesign-b.spec.ts` · «R37 (#25): la carpeta de capturas coincide con la matriz» (~L95) | 152 estados | 164, con los 12 de [Capturas nuevas (enmienda 1)](#capturas-nuevas-enmienda-1) | R37 |

- **Siguen igual, aunque toquen lo que cambia:**
  - `r7-list.spec.ts`: con una sola página no hay «Siguiente»;
  - `r11-states.spec.ts` y `dashboard-filters.spec.ts`;
  - `ui-console.spec.ts`: J/K desde `/`, sin consulta;
  - `console-triage-fixes.spec.ts` y `prototype-extras-console.spec.ts` (#19 R4 y R5, con URL exacta desde `/`);
  - `r12-keyboard.spec.ts`: Guardia · Histórico;
  - `ui-responsive.spec.ts` y `r1-spa.spec.ts`;
  - `R8`, `R10`, `R20`, `R23` y `R35 (#25)`. `R35 (#25)` abre el detalle con `page.goto`, así que la instancia única no cambia sus rutas.
- **Los 152 PNG actuales no cambian:** la fixture responde `nextCursor: null` y abre el detalle por URL directa, sin `section`.

### Capturas nuevas (enmienda 1)

| Familia | Estados | Qué muestra |
|---|---|---|
| `monitoreo-pagina-2` en 768x1024, 1280x720 y 1440x900 × 2 temas | 6 | Página 2 de 3, sin detalle, con «Anterior» y «Siguiente» habilitados. Filas etiquetadas a 768 px, tabla a 1280 y 1440 |
| `historico-detalle-pagina-2-1440x900` × 2 temas | 2 | Detalle abierto desde Histórico en la última página: `h1` «Histórico», la cola junto al detalle con sus herramientas, la fila marcada y «Siguiente» deshabilitado |
| `guardia-historico-pagina-2` en 360x844 y 390x844 × 2 temas | 4 | Guardia · Histórico en la página 2, con el pie en dos líneas |
| **Total** | **12** (matriz de 164) | |

- **Generador:** `ui-redesign-b.spec.ts`. En esos estados, una ruta propia de `/api/dashboard/incidents` responde la página 1 con `nextCursor` y las siguientes según el cursor.
  - Se llega a la página 2 pulsando «Siguiente», y se captura con `verify()`.
  - La fixture común no cambia para los demás estados.

### Fase 4 y aprobación

| Fase | PR | Requisitos | Capturas que aprueba el humano |
|---|---|---|---|
| 4 · Enmienda 1 | `feat(ui-dashboard-redesign): cola paginada y filtros sin cambio de ruta (fase 4)` | R38–R47, más R8, R10, R20, R21, R25 y R32–R37 sobre lo tocado | Los 12 estados nuevos, y la matriz completa de 164 sin cambios en los otros 152 |

- **Empieza tras fusionar la fase 3** en `TIV-25-ui-dashboard-redesign`, en la sub-rama `TIV-25-fase-4`.
- **Cierre:** la feature pasa a `done` tras la fase 4, con el reviewer y la aprobación humana anotada en `progress/impl_ui-dashboard-redesign.md`.
- **Ajuste de #22:** en el punto 2 de [Ajustes que necesitará la spec de #22](#ajustes-que-necesitará-la-spec-de-22), la matriz pasa de 152 a 164 estados.

### Archivos afectados (fase 4)

- `apps/web/src/pages/Console.svelte`: pila de cursores, pie, línea de criterio, rutas de la cola y del detalle, J/K y recarga de la página actual.
- `apps/web/src/App.svelte`: una sola `Console` a más de 480 px, con `{#key}` por sección; `queueSection()`, título y «Vistas».
- Nuevos y opcionales: `apps/web/src/lib/queue-pages.ts` y `apps/web/src/lib/queue-url.ts`, con sus `*.test.ts`.
- **Tests:**
  - `apps/web/tests/ui-dashboard-redesign.spec.ts`: R38–R47 y el cambio de R21;
  - `apps/web/tests/ui-redesign-b.spec.ts`: los 12 estados y el recuento de R37.
- **Sin cambios:**
  - `apps/api/**` y `packages/**`;
  - `GuardMobile.svelte` y `Detail.svelte`;
  - `lib/mobile-guard.ts`, `lib/arrival-select.ts` y `lib/shortcuts.ts`;
  - la fixture común `tests/helpers/visual/fixture.ts`.

### Alternativas descartadas (enmienda 1)

- **Total con los conteos de los KPIs.** Cuentan solo abiertas y en progreso (pregunta E1-3).
- **Página en la URL.** Pregunta E1-4.
- **Ruta anidada `/history/incidents/:id`.** Pregunta E1-7.
- **Guardar la pila en `history.state`** en lugar de mantener la instancia de `Console`.
  - Recuperaría la página al volver con «Atrás» a otra consulta.
  - A cambio, obliga a escribir el estado en cada `navigate()` y a volver a pedir la cola al abrir el detalle.
- **Cerrar el detalle al filtrar.** Pregunta E1-6.
- **Una segunda región viva para «Página N».** Habría dos `status` en la lista.
- **Paginación también sobre la tabla.** La referencia solo la pone debajo. Además, tras el cambio de página el foco va a la primera fila, y el operador empieza a leer arriba.

### Riesgos (enmienda 1)

| ID | Riesgo | Mitigación |
|---|---|---|
| RE1 | La instancia única de `Console` cambia cuándo se recargan la cola, los KPIs y la gráfica | Tests R41 y R42; las suites de #19 (R4, R5), #21 y `R23 (#25)` sin cambios; `R35 (#25)` mide las rutas con `page.goto` |
| RE2 | Con altas, una fila puede quedar entre la página 1 recargada y la 2 pedida antes | Propiedad documentada: sin duplicados, y la fila reaparece al volver a la 1 y pedir la 2. R42 lo prueba con un alta en la página 1 |
| RE3 | Pulsaciones o J/K repetidas durante la carga | Bandera de carga; R38 y R43 cuentan las peticiones |
| RE4 | Cursor rechazado (`400`) si cambia la sesión con «Mías» | Vuelta a la página 1 (R42) |
| RE5 | `section` en enlaces antiguos o con otro valor | Se ignora; Monitoreo |
| RE6 | Choque con la fase 3 en `App.svelte` (diálogo de sesión, R31) y en `ui-dashboard-redesign.spec.ts` | La fase 4 empieza después de fusionar la fase 3, en una sub-rama nueva |
| RE7 | El presupuesto de 30 tabulaciones de `r12-keyboard` | La navegación va después de las filas y no añade paradas antes de «Abiertas» ni de la fila |

## Enmienda 2 · Identidad de Tracker México GPS

Para R1–R3 prevalece la [tabla de R48–R50](requirements.md#enmienda-2--paleta-tracker-méxico-gps-2026-12-14). Las variables se resuelven en la raíz por tema y los componentes reutilizan los tokens semánticos. La matriz mantiene los 164 estados de la fase 4. Los 152 estados de referencia admiten los cambios de color de la enmienda aprobada. Los cambios de geometría siguen acotados por la enmienda 1.
