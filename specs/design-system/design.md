---
feature: "design-system"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[design-system]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Base: [inventario del design system](../../progress/ui_diagnostico/03_inventario_design_system.md) §3 y §4 (allí la feature figura como «#21»). Escala aprobada: [#20 §Sistema visual](../ui-redesign/design.md).
> Los fragmentos son ilustrativos. Los nombres nuevos son propuestas: el implementer puede ajustarlos si respeta las reglas de nombres de §2.2.

## Principio

Las fases 0, 1, 2, 3 y 5 **no cambian ni un píxel**. Primero se construye una red que detecta cualquier diferencia (fase 0). Después cada fase reordena el código y demuestra que la red no ve nada. Así el refactor queda separado de las decisiones de diseño: el humano solo revisa capturas cuando cambian, y eso solo pasa en las features de la fase 4.

| Fase | PR sugeridos | Requisitos | Cambia `apps/web/src` | Cambia referencias |
|---|---|---|---|---|
| 0 · Red de seguridad | F0a (control de diseño, `ui-theme` y higiene de pruebas) · F0b (matriz, huellas, PNG y manifiesto) | R1–R9 | Solo `@source not` en `app.css` (§1.8) | Las crea, una vez y después de #21 y #23 |
| 1 · Tokens | F1 | R10–R13 | `app.css` y repliegues | No |
| 2 · Adopción | F2a (Console, Detail) · F2b (GuardMobile, ContextPanel, GuidedCloseDialog, KpiStrip) · F2c (resto y reglas de `app.css`) | R14–R16 | `<style>` | No |
| 3 · Componentes | F3a Button · F3b SeverityBadge · F3c Dialog y selectores (R20) | R17–R20 | Componentes y páginas | No |
| 5 · Reglas | F5 | R21, R22 | No | No |

R23 y R24 se comprueban en cada PR.

**Orden con otras features** (decisión del humano, 2026-12-09): #21 → #23 `alias-and-format` → #22.

- **#23** deja el alias `@/` (→ `apps/web/src`), con un hook de resolución que Node carga con `--import` en todas sus invocaciones, y deja el código formateado con Oxfmt (comillas simples, punto y coma y 120 columnas), con `pnpm fmt:check` en `./init.sh`.
- **#22 no reformatea nada:** parte de ese estado. Las referencias visuales y la línea base del control se toman sobre el código ya formateado, así que el formateo masivo nunca aparece como diferencia de #22.
- **Archivos de #22:** todo archivo nuevo o modificado importa `apps/web/src` con `@/` y pasa `fmt:check` (R24).

## 1. Fase 0 — Red de seguridad (R1–R9)

### 1.1 Estructura

```
apps/web/
├── playwright.config.ts              ← updateSnapshots 'none', snapshotPathTemplate, globalSetup y globalTeardown
├── scripts/
│   ├── design-lint.ts                ← control de diseño (CLI y funciones exportadas)
│   ├── design-lint.test.ts           ← unitarios con fragmentos (R9)
│   ├── design-lint.repo.test.ts      ← control sobre src/ contra la línea base (R9, R15, R22)
│   ├── design-lint.baseline.json     ← línea base y lista de fuera de escala
│   ├── visual-update.ts              ← orden explícita: genera referencias, doble pasada y manifiesto (R6, R7)
│   ├── tests-hygiene.test.ts         ← sin page.screenshot({path}) ni CSSOM en tests (R7, R8)
│   ├── tailwind-bridge.test.ts       ← fase 1 (R13)
│   └── design-docs-sync.test.ts      ← fase 5 (R21)
└── tests/
    ├── helpers/visual/               ← fixture compartida, huella, interacción, tokens, entorno y guardia de hashes
    ├── ui-redesign-a.spec.ts         ← 86 estados: compara en vez de escribir
    ├── ui-redesign-b.spec.ts         ← nuevo: 50 estados de la parte B
    ├── design-system-interaction.spec.ts
    ├── design-system-tokens.spec.ts
    ├── design-system-selftest.spec.ts ← autopruebas de sensibilidad (R2–R5)
    ├── visual/
    │   ├── manifest.json
    │   ├── tokens.fase0.json
    │   ├── huellas/<estado>.json
    │   └── interaccion/<ancho>-<tema>.json
    └── screenshots/ui-redesign/*.png ← referencias PNG, en su ruta actual
```

`apps/web/package.json`:

- `test` añade `scripts/**/*.test.ts` a la invocación de `node --test` que ya carga el hook de resolución de #23. Así el control entra en `pnpm test` y en `./init.sh` sin tocar el harness.
- `visual:update` ejecuta `scripts/visual-update.ts` con la misma invocación de Node, hook incluido.
- `tsconfig.json` incluye `scripts/**/*.ts` para el typecheck, con el `paths` de `@/` que deja #23.
- **Importaciones.** Los helpers, specs y scripts nuevos importan `apps/web/src` con `@/` (por ejemplo, `import type { IncidentSummary } from '@/lib/types.ts'`). Entre archivos de `tests/` se usan rutas relativas de un nivel como máximo. Si `@/` no resuelve en Playwright o en `node --test`, es un defecto de #23 y se devuelve al leader.

### 1.2 Matriz de estados (R1)

- **Parte A.** `ui-redesign-a.spec.ts` conserva sus pasos, R-ids de #20 y comprobaciones (desbordamiento y axe). Su `verify()` deja de escribir PNG y llama a las comparaciones de §1.3 y §1.6.
- **Parte B.** `ui-redesign-b.spec.ts` es nuevo y genera los 50 estados. La fixture se extrae a `tests/helpers/visual/fixture.ts`. Reúne la de `ui-redesign-a.spec.ts` (reloj, SSE, teselas e interceptación de `/api/**`) y el *stub* de `ui-extensions.spec.ts`, porque no hay API ni Postgres.

  | Estado | Ruta y preparación | Viewports |
  |---|---|---|
  | `monitoreo-detalle` | Consola con una incidencia seleccionada, con ubicación y telemetría | Los 6 de la matriz |
  | `historico` | Histórico con filtros por defecto. A 360 y 390, por la pestaña de Guardia | Los 6 |
  | `guardia-{alertas,mapa,historico,turno}` | Guardia móvil en cada pestaña | 360×844 y 390×844 |
  | `cierre-guiado` | Sesión de monitorista, detalle abierto y diálogo de cierre abierto | 390×844, 768×1024 y 1440×900 |
  | `detalle-sin-ubicacion` | Detalle con `location: null` | 360×844 y 390×844 |

- **Paridad con #20.** Se reproduce lo más fielmente posible lo que muestran hoy los PNG: ruta, rol, datos visibles y tema. Las diferencias inevitables, como el alto de `cierre-guiado`, que el nombre no fija, o datos que el script original no dejó registrados, se listan en `progress/impl_design-system.md` (R1).
- **Coherencia.** Un test recorre `tests/screenshots/ui-redesign/` y `tests/visual/huellas/` y exige que coincidan con la lista de estados declarada en `helpers/visual/states.ts`.

### 1.3 Huella estática (R2)

- **Recorrido.** Un `page.evaluate` recorre `document.documentElement` en orden de documento. Omite `head`, `script`, `style`, `link`, `meta` y `template`. Un nodo entra si `getClientRects().length > 0`, o si `display` no es `none` (`html` y `body` siempre).
- **Clave.** Se construye con `etiqueta:índice`, donde el índice cuenta desde 1 entre los hermanos de la misma etiqueta. Ejemplo: `html>body:1>div:1>main:1>section:2>button:3`. Los pseudoelementos añaden `::before`, `::after`, `::backdrop` o `::placeholder`.
- **Propiedades.** Lista cerrada en `helpers/visual/properties.ts` y copiada en cada referencia. Se guardan tal como las devuelve `getComputedStyle`.
  - Color y fondo: `color`, `background-color`, `background-image`, `background-position`, `background-size`, `background-repeat`, `color-scheme`.
  - Borde: `border-{top,right,bottom,left}-{width,style,color}` y los cuatro `border-*-radius`.
  - Contorno y sombra: `outline-{width,style,color,offset}`, `box-shadow`, `text-shadow`.
  - Tipografía: `font-family` (normalizada, ver abajo), `font-size`, `font-weight`, `font-style`, `font-variant-numeric`, `font-feature-settings`, `line-height`, `letter-spacing`, `text-transform`, `text-decoration-line`, `text-decoration-color`, `text-align`, `white-space`, `overflow-wrap`, `word-break`, `text-overflow`, `vertical-align`, `list-style-type`.
  - Caja: `display`, `box-sizing`, `padding-*`, `margin-*`, `min-width`, `min-height`, `max-width`, `max-height`, `overflow-x`, `overflow-y`, `container-type`.
  - Posición: `position`, `top`, `right`, `bottom`, `left`, `z-index`, `float`, `isolation`.
  - Flex y grid: `flex-direction`, `flex-wrap`, `flex-grow`, `flex-shrink`, `flex-basis`, `order`, `align-items`, `align-self`, `align-content`, `justify-content`, `justify-items`, `justify-self`, `row-gap`, `column-gap`, `grid-template-columns`, `grid-template-rows`, `grid-template-areas`, `grid-column`, `grid-row`, `grid-auto-flow`.
  - Efectos: `opacity`, `visibility`, `transform`, `filter`, `backdrop-filter`, `mix-blend-mode`, `clip-path`.
  - Interacción: `cursor`, `pointer-events`, `accent-color`.
  - SVG: `fill`, `stroke`, `stroke-width`.
  - Tablas: `border-collapse`, `border-spacing`, `table-layout`.
  - Movimiento: `transition-property`, `transition-duration`, `transition-timing-function`, `transition-delay`, `animation-name`, `animation-duration`.
  - Pseudoelementos: además, `content`.
- **Caja.** `getBoundingClientRect()` más `scrollX` y `scrollY`, sin redondear. Chromium es determinista con la misma entrada; R6 lo comprueba.
- **`font-family`.** Se guarda la primera familia, sin comillas y en minúsculas (pregunta 3). Si el humano elige la variante estricta, se guarda la lista completa y la fase 1 crea dos tokens por familia.
- **Formato.** Un archivo por estado. Los estilos se guardan internados: una tabla de registros distintos y una línea por nodo, con `[clave, índice de estilo, x, y, ancho, alto]`. Con una línea por nodo, un diff de git es legible. Se estima menos de 10 MB en total sin comprimir; si se pasa, se aplica la mitigación de §Riesgos.
- **Comparación.** Informa de hasta 50 diferencias por estado, con clave, propiedad, esperado y obtenido, y del total. Los nodos que faltan o sobran también son diferencias.

### 1.4 Huella de interacción (R3)

Se ejecuta a 390×844 y 1440×900, en ambos temas, con `reducedMotion: 'no-preference'`. Así cubre las transiciones que la huella estática, tomada con movimiento reducido, no ve.

- **Técnica por estado.**
  - Reposo: ratón en (0, 0) y `blur()`.
  - Puntero encima: `hover()`.
  - Foco por teclado: pulsar `Shift` y después `focus()`. Así Chromium aplica `:focus-visible`.
  - Pulsado: `mouse.move` al centro, `mouse.down()`, lectura, salida del control con `mouse.move` y `mouse.up()` fuera. Como no hay clic, no se dispara la acción.
  - Deshabilitado y seleccionado: el control se busca en el estado en que ya lo está.
  - Se espera a que terminen las transiciones con `getAnimations()` antes de leer.
- **Catálogo** (`helpers/visual/interaction-catalog.ts`): cada entrada lleva vista, localizador por rol y nombre, y estados aplicables.

  | Patrón | Instancias mínimas |
  |---|---|
  | Botones de acción | Una por fila de la tabla de migración de §4.2 |
  | Interruptores | Chip de estado y de «Nueva incidencia» (Consola), píldora de vista, periodo (Analítica), pestaña de sensor (Detalle) y modo de audio |
  | Navegación | Enlace de «Vistas» en cabecera y pie, pestaña de Guardia, sección de Administración y salto al contenido |
  | Cola | Fila en reposo, seleccionada (#21) y `new-arrival` |
  | Formularios | `input`, `select` y `textarea` en Login, Administración y cierre guiado, incluido `aria-invalid` |
  | Enlaces | `button.linklike` y un enlace de texto |

### 1.5 Instantánea de tokens (R4)

- **Qué tokens.** La lista sale del texto de `app.css`: cada `--nombre:` definido fuera de `@theme`. Para cada uno se lee `getComputedStyle(document.documentElement).getPropertyValue()`.
- **Contextos:** 2 temas × 6 anchos × 2 preferencias de movimiento.
- **Archivo.** Se guarda una vez en `tests/visual/tokens.fase0.json`.
- **Retirados.** El test lleva la lista de tokens retirados aprobados (pregunta 6). Si un token se retira o cambia de valor fuera de esa lista, falla.

### 1.6 Capturas PNG (R5)

- **Comparación:** `expect(page).toHaveScreenshot([...ruta])` con `{ fullPage: true, animations: 'disabled', caret: 'hide', maxDiffPixels: 0, threshold: 0, scale: 'css' }`.
- **Configuración.** `snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}'`, para que las referencias sean los PNG actuales y no haya duplicados.
- **Entorno.** `helpers/visual/environment.ts` calcula el identificador: versión de `@playwright/test`, `browser.version()`, `os.platform()` y `os.arch()`. Si no coincide con el del manifiesto, la comparación PNG se omite con `test.info().annotations` y un aviso en consola (pregunta 5). La alternativa con Docker se describe en §Alternativas.
- **Las 22 capturas de la raíz.** Las escriben `ui-a11y`, `audit-tive-live`, `ui-extensions` y `prototype-extras-console`.
  - Si son deterministas (R6), pasan a `toHaveScreenshot` sobre el mismo archivo.
  - Si no, la prueba las adjunta al informe (`testInfo.attach`) en vez de escribirlas en el repositorio. El manifiesto anota la causa.

### 1.7 Generación, determinismo y protección de referencias (R6, R7)

`pnpm --filter @tive/web visual:update` ejecuta `scripts/visual-update.ts`:

1. Lee `feature_list.json` y aborta si #21 o #23 no están en `done`.
2. Ejecuta `vite build`.
3. Primera pasada: escribe las referencias, con `UPDATE_VISUAL_REFERENCES=1` y `--update-snapshots=all` sobre las specs visuales.
4. Segunda pasada: compara contra lo recién escrito.
5. Si hay diferencias, informa del nodo o la captura y no escribe el manifiesto. Hay que corregir la causa o anotar la exclusión.
6. Escribe `manifest.json` con el commit (`git rev-parse HEAD`), el hash del árbol (`git rev-parse HEAD:apps/web/src`), la fecha, el entorno, los estados y las exclusiones con su causa.

En una ejecución normal:

- `playwright.config.ts` fija `updateSnapshots: 'none'`.
- Los helpers solo escriben con `UPDATE_VISUAL_REFERENCES=1`.
- `globalSetup` guarda el SHA-256 de cada archivo de `tests/visual/` y `tests/screenshots/`. `globalTeardown` lo recalcula y lanza un error si algo cambió.

### 1.8 Tailwind, Oxfmt y archivos de referencia

- **Tailwind.** Tailwind 4 escanea los archivos del proyecto en busca de candidatos. Las huellas en JSON contienen palabras como `flex`, `grid` o `hidden`, que generarían utilidades. En F0b se añade a `app.css` `@source not "../tests/visual";` y `@source not "../scripts";`. Son carpetas nuevas, así que el CSS compilado no cambia respecto a hoy. La huella de F0 ya se toma con esa exclusión.
- **Oxfmt.** `apps/web/tests/visual/**` se añade a los patrones ignorados de la configuración de Oxfmt que crea #23 (`.oxfmtrc.json`). Oxfmt partiría las líneas de nodo a 120 columnas, lo que haría las huellas mucho más grandes y los diffs ilegibles. Los PNG no son texto.
- **Línea base.** `design-lint.baseline.json` sí se formatea: `--write-baseline` llama a `oxfmt` sobre el archivo después de escribirlo, para que `pnpm fmt:check` pase sin excepciones.

### 1.9 `ui-theme.spec.ts` sin CSSOM (R8)

Se sustituye el bloque que recorre `document.styleSheets` por lecturas de `getComputedStyle`. Las expectativas son las mismas:

| Elemento | Propiedad | Valor esperado |
|---|---|---|
| `body` | `font-size` | `14px` |
| `.panel` | `border-top-left-radius` | `8px` |
| `button.chip:not(.pill)` | `border-top-left-radius` | `6px` |
| `.sev` (desde F3, `[data-severity]` de SeverityBadge) | `border-top-left-radius` | `4px` |
| `[data-testid="kpi-valor"]` | `font-size` | `26px` |
| `[data-testid="kpi-valor"]` | `font-family` | Empieza por `"IBM Plex Mono"` |

El localizador de la severidad cambia en F3, pero la expectativa no.

`tests-hygiene.test.ts` busca `styleSheets`, `cssRules` y `cssText` en `tests/` y espera 0.

### 1.10 Control de diseño (R9, R15, R22)

- **Script sin dependencias.** `scripts/design-lint.ts` es TypeScript que ejecuta Node 26 directamente.
- **Análisis de cada `.svelte`.** Separa `<style>`, `<script>` y marcado, y quita los comentarios. El CSS se recorre con un tokenizador mínimo:
  - selectores y contexto `@media`, `@container` o `@supports`;
  - declaraciones separadas por `;` fuera de paréntesis y cadenas.
- **Colores fuera del CSS.** En marcado y TS solo se buscan:
  - en valores de `style`, `fill`, `stroke`, `color` y `stop-color`;
  - en literales de cadena que sean un color completo o contengan una función de color.

  Así no cuentan `href="#…"` ni los selectores `#id`.
- **Categorías:**

  | ID | Qué cuenta | Ámbito | Tipo final | Se cierra en |
  |---|---|---|---|---|
  | `C-COLOR` | Literal de color | `.svelte` y `.ts` de `src`; `app.css` fuera de los primitivos | Cerrada | F1 |
  | `C-PRIM-DUP` | Dos primitivos con el mismo valor | `app.css` | Cerrada | F1 |
  | `C-FALLBACK` | `var(--token-global, …)` con repliegue | `src` | Cerrada | F1 |
  | `C-THEME-ALIAS` | Alias de `@theme` con literal, con un nombre que consume Preflight o con nombre de un semántico | `app.css` | Cerrada | F1 |
  | `C-ALIAS-READ` | Nombre de alias de `@theme` leído fuera de `app.css` | `src` y `tests` | Cerrada | F1 |
  | `C-VAR-UNDEF` | `var(--x)` sin definición en `app.css` ni en el mismo componente | `src` | Cerrada | F1 |
  | `C-SPACE` | `padding`, `margin`, `gap` o `inset` literal igual a un `--space-*` | Estilos de `src` | Cerrada | F2 |
  | `C-RADIUS` | Radio literal de 4, 6 u 8 px | Estilos | Cerrada | F2 |
  | `C-TYPE` | Tamaño o interlínea literal igual a la escala de #20 | Estilos | Cerrada | F2 |
  | `C-FAMILY` | Familia tipográfica literal | Estilos, salvo la definición del token | Cerrada | F2 |
  | `C-TOUCH` | `44px` en `min-height`, `min-width`, `inline-size`, `block-size`, `width`, `height` o `flex-basis` | Estilos | Cerrada | F2 |
  | `C-Z` | `z-index` literal | Estilos | Cerrada | F2 |
  | `C-TYPE-PX` | `font-size` o `line-height` en px | Estilos | Cerrada | F2 (si se aprueba la pregunta 4) |
  | `C-SEV-UPPER` | Clase `sev-[A-Z]` o `toUpperCase()` en un atributo `class` | `.svelte` | Cerrada | F3 |
  | `C-ARIA-SEL` | Selector `[aria-label…]` | Estilos | Cerrada | F3 |
  | `T-SPACE-OFF` | Espaciado fuera de 4, 8, 12, 16, 24, 32 y 40, salvo 0 | Estilos | Trinquete | — |
  | `T-TYPE-OFF` | Tamaño de letra fuera de la escala de #20 | Estilos | Trinquete | — |
  | `T-RADIUS-OFF` | Radio fuera de 4, 6 y 8, salvo 0 y 50 % | Estilos | Trinquete | — |
  | `T-DURATION` | Duración literal | Estilos | Trinquete | — |
  | `T-CONTEXT` | Literal igual a un token dependiente del contexto y no sustituido (R14) | Estilos | Trinquete | — |
  | `T-MEDIA` | Media query fuera de 390, 768, 1024, 1280, 1440 y 1920, con máximos en `X−0.02px` | Estilos | Trinquete | — |

- **Línea base** (`design-lint.baseline.json`):
  - un mapa `categoría → { tipo: 'cerrada' | 'trinquete', cierraEn }`;
  - la lista de entradas `{ categoría, archivo, selector, propiedad, valor, pasoCercano }`.

  En F0 todas las categorías con apariciones empiezan con trinquete. Cada fase pasa a `cerrada` las que deja a 0, y el control impide reabrirlas.
- **Código formateado.** La línea base se mide en F0 sobre el código que dejó formateado #23. El selector de cada entrada se guarda con los espacios normalizados (uno solo, sin espacios junto a `>`, `,` ni `+`), y la identidad de la entrada no incluye la línea. Así, reformatear no cambia la identidad de las entradas.
- **Orden de regeneración:** `node scripts/design-lint.ts --write-baseline`, con el hook de #23 si el script importa con `@/`, y después `oxfmt` sobre la línea base (§1.8). Solo se admite que la línea base baje. El reviewer comprueba en el diff que no se añaden entradas.
- **Salida:** `archivo:línea  categoría  valor  (selector · propiedad)`.

## 2. Fase 1 — Tokens en capas (R10–R13)

### 2.1 Capas en `app.css`

```
@import "tailwindcss";
@source not …                         (§1.8)
:root { primitivos }                  1 · paleta cruda: cada valor de color una vez
:root, [data-theme="dark"] { … }      2 · semánticos por tema, con var() a primitivos (nombres actuales)
[data-theme="light"] { … }
:root { escalas }                     2 · semánticos sin tema: space, radius, type, family, z, touch, shell, motion
@media … { --shell-gutter }           (sin cambios)
@media (prefers-reduced-motion) …     (sin cambios)
::backdrop { … }                      (solo si hace falta, ver §Riesgos RS7)
@theme inline { alias }               3 · puente a Tailwind
reglas globales                       (sin cambios en F1)
```

```css
/* Ilustrativo */
:root { --p-ink-950: #10171a; --p-ink-900: #182226; --p-blue-600: #2563eb; --p-scrim-ink-60: rgb(16 23 26 / 60%); }
:root, [data-theme="dark"] { --bg: var(--p-ink-950); --panel: var(--p-ink-900); --map: var(--p-ink-900); }
:root { --chart-series: var(--p-blue-600); --backdrop-session: var(--p-scrim-ink-60);
        --type-label-size: 0.8125rem; --type-label-leading: 1.125rem;
        --type-label: var(--type-label-size)/var(--type-label-leading); }
@theme inline { --color-*: initial; --color-panel: var(--panel); --font-ui: var(--family-sans); }
```

- **Primitivos.** Nombre `--p-<tono>-<paso>`. Los valores repetidos entre tokens comparten un primitivo:
  - en oscuro, `--map` = `--panel`, `--road` = `--line` y `--on-accent` = `--bg`;
  - en claro, `--hover` = `--panel2` = `--map`, `--road` = `--panel` y `--road2` = `--line`.

  `--invalid-border` oscuro (`#ff7d7d`) tiene su propio primitivo. El claro sigue siendo `var(--crit)`.
- **Semánticos.** Mantienen los nombres y valores actuales (R4). `--focus: var(--accent)` no cambia. `--type-*` pasa a componerse a partir del par tamaño e interlínea, con el mismo valor resultante.
- **Tokens nuevos (R11) y valores esperados:**

  | Token | Valor | Hoy está en |
  |---|---|---|
  | `--family-sans` | `"IBM Plex Sans", system-ui, sans-serif` | `body` (`app.css` ~L95) |
  | `--family-mono` | `"IBM Plex Mono", ui-monospace, monospace` | `.mono` y `.kpi-valor` |
  | `--type-label-size` / `--type-label-leading` | `0.8125rem` / `1.125rem` | `--type-label` |
  | `--type-ui-size` / `-leading` | `0.875rem` / `1.25rem` | `--type-ui` |
  | `--type-reading-size` / `-leading` | `1rem` / `1.5rem` | `--type-reading` |
  | `--type-section-size` / `-leading` | `1.125rem` / `1.5rem` | `--type-section` |
  | `--type-title-size` / `-leading` | `1.5rem` / `2rem` | `--type-title` |
  | `--type-title-wide-size` / `-leading` | `1.75rem` / `2.25rem` | `--type-title-wide` |
  | `--type-kpi-size` / `-leading` | `1.75rem` / `2rem` | `--type-kpi` |
  | `--type-wall-kpi-size` / `-leading` | `2.5rem` / `2.75rem` | `--type-wall-kpi` |
  | `--z-map` / `--z-map-label` | `0` / `1` | `OpenAlertsMap.svelte` ~L168–169 |
  | `--z-guard-nav` | `2` | `GuardMobile.svelte` ~L259 |
  | `--z-bottom-nav` | `10` | `app.css` ~L469 |
  | `--z-menu` | `50` | `app.css` ~L435 |
  | `--z-skip` | `60` | `app.css` ~L454 |
  | `--backdrop-session` | `rgb(16 23 26 / 60%)` | `app.css` ~L555 |
  | `--backdrop-guided` | `rgb(0 0 0 / 58%)` | `GuidedCloseDialog.svelte` ~L243 |
  | `--chart-series` | `#2563eb` en ambos temas | `Detail.svelte` ~L411 |

### 2.2 Reglas de nombres y puente `@theme`

- **Fuera de los espacios de Tailwind.** Los semánticos nuevos no usan prefijos de Tailwind: `--color-*`, `--font-*`, `--text-*`, `--leading-*`, `--tracking-*`, `--breakpoint-*`, `--spacing*`, `--shadow-*`, `--ease-*` ni `--animate-*`. Por eso se llaman `--family-*` y `--type-*-size`. Los `--radius-*` actuales ya están en un espacio de Tailwind. Se conservan (decisión 3), pero **no se declaran en `@theme`**: sería una autorreferencia (`--radius-control: var(--radius-control)`). Por eso no hay utilidades de radio.
- **Variables de Preflight.** No se definen `--font-sans`, `--font-mono` ni `--default-*`. Preflight las lee en `html` y en `code`, `kbd`, `samp` y `pre`, así que cambiarían la familia computada de `html` (R2).
- **Contenido de `@theme inline`:**
  - colores, con `--color-*: initial` seguido de un alias por token semántico de color (`--color-panel`, `--color-panel2`, `--color-muted`, `--color-crit-bg`…);
  - familias: `--font-ui` y `--font-data`;
  - tamaños: `--text-<rol>` y `--text-<rol>--line-height`, que apuntan a `--type-<rol>-size` y `-leading`;
  - espaciado: `--spacing: var(--space-1)`, que vale lo mismo que el valor por defecto de Tailwind;
  - breakpoints: `--breakpoint-*: initial`, más los seis cortes (24.375, 48, 64, 80, 90 y 120 rem).

  Los reinicios `initial` solo se mantienen si R2 no muestra diferencia. Si la muestran, se quitan y se anota.
- **No se puentean** el movimiento, `z-index`, `--shell-*` ni `--touch-target`.
- **Riesgo R2 del inventario** (variables de `@theme` que no se emiten):
  - todos los valores viven en `:root` sin capa, que siempre se emite;
  - con `inline`, cada utilidad lleva `var(--semántico)` directamente;
  - nadie lee los alias fuera de `app.css` (`C-ALIAS-READ`).

  Que Tailwind emita o no un alias no cambia nada.

### 2.3 Verificación del puente (R13)

- **CSS compilado.** `tailwind-bridge.test.ts` lee el CSS de `dist/assets/`, que genera el `pretest` (`vite build`). Comprueba que cada token primitivo y semántico de `app.css` tiene su definición.
- **Compilación de candidatos.** El mismo test compila `app.css` con `compile()` del paquete `tailwindcss`, dependencia directa de `apps/web`. `loadStylesheet` resuelve `tailwindcss` con `import.meta.resolve`.
  - **Candidatos fijos:** `bg-panel`, `bg-panel2`, `text-muted`, `text-crit`, `border-line`, `border-line2`, `font-ui`, `font-data`, `text-label`, `text-kpi`, `p-3`, `gap-2`, `tablet:flex`, `wall:grid`.
  - **Esperado:** `background-color: var(--panel)`, `color: var(--muted)`… Además, `font-size: var(--type-label-size)` con su `line-height`, `calc(var(--spacing) * 3)` y `@media (width >= 48rem)`.
- **Clases de las plantillas.** Se compila con todos los nombres de clase que aparecen en las plantillas (extraídos por `design-lint.ts`). Solo se admiten utilidades de la lista permitida (`sr-only`).
- **Si la API de compilación no fuera estable** en 4.3.5: un `vite build` de una página de sonda solo para el test, en un directorio temporal.

### 2.4 Repliegues y reglas muertas (R12)

- **CSS.** Se quitan los repliegues de `var(--on-accent, …)`, `var(--crit, …)`, `var(--rel, …)` y `var(--ord, …)` en Detail, GuidedCloseDialog, GuardMobile y OpenAlertsMap.
- **TS.** Se quitan los colores de `cssPin('--crit', '#d83242')` y similares (OpenAlertsMap ~L36–39) y de `cssVar('--muted', '#9aa4b2')` y `cssVar('--line', '#252c36')` (Detail ~L388–389). Los lectores devuelven el valor del token tal cual.
- **Gráfica de Lecturas.** La serie lee `--chart-series` por el mismo lector que ya usa Detail (~L362). El trazo resultante es la misma cadena `#2563eb`.
- **Fondos de diálogo.** `::backdrop` usa `var(--backdrop-session)` y `var(--backdrop-guided)`. Ver §Riesgos RS7.
- **Reglas sin efecto.** Las tres de R12 se borran. Si la huella cambia en algún estado, se restauran y se anota.

## 3. Fase 2 — Adopción de tokens (R14–R16)

- **Equivalencias** (independientes del contexto):

  | Literal | Token |
  |---|---|
  | 4, 8, 12, 16, 24, 32 y 40 px; `.25`, `.5`, `.75`, `1`, `1.5`, `2` y `2.5rem` en espaciado | `--space-1`, `-2`, `-3`, `-4`, `-6`, `-8` y `-10` |
  | 4, 6 y 8 px en `border-radius` | `--radius-label`, `--radius-control` y `--radius-panel` |
  | 13, 14, 16, 18, 24, 28 y 40 px de letra, y sus interlíneas | `--type-<rol>-size` y `--type-<rol>-leading` |
  | Familias Plex | `--family-sans` y `--family-mono` |
  | 44 px en dimensiones de control | `--touch-target` |
  | Cada `z-index` | `--z-*` de §2.1 |

- **Rol tipográfico.** Cuando dos roles comparten tamaño (KPI y título de escritorio, ambos de 28 px), se elige el token por rol: un KPI usa `--type-kpi-size`. El valor computado es el mismo.
- **Tokens dependientes del contexto.** Hay tres casos.
  - **Duraciones de 90, 150 o 200 ms.** Con movimiento reducido, `--motion-*` vale 0 ms. Se sustituyen solo donde el componente ya anula la transición con movimiento reducido. Si no, la huella estática, que se toma con movimiento reducido, mostraría `0s` en lugar de `90ms`. Es el caso de `transition-duration: 90ms` en botones sin bloque de movimiento reducido.
  - **`--shell-gutter`.** Cambia con el ancho. Un literal de 16 px no equivale a él.
  - **Colores.** Ya son tokens.

  Si una sustitución da cualquier diferencia, se revierte y la entrada se anota como `T-CONTEXT` o `T-DURATION`.
- **Forma de la declaración.** `font: 600 var(--type-title) 'IBM Plex Sans', sans-serif` pasa a `font: 600 var(--type-title) var(--family-sans)`, y `font-size: 13px` pasa a `font-size: var(--type-label-size)`. No se convierte una forma en la otra.
- **`rem` (R16).** Se aplica a los valores que quedan sin token, con `px / 16` exacto, por ejemplo `15px` → `0.9375rem`.
- **Orden por archivo.** Primero los que concentran literales, con un PR por grupo:

  | PR | Archivos | Motivo |
  |---|---|---|
  | F2a | `Console.svelte`, `Detail.svelte` | 0 tokens de escala; más de 80 declaraciones con px cada uno |
  | F2b | `GuardMobile`, `ContextPanel`, `GuidedCloseDialog`, `KpiStrip` | Generación anterior a #20 |
  | F2c | `AudioNotice`, `TiveLivePanel`, `AudioLogView`, `WebhookIndicator`, `OpenAlertsMap`, reglas de `app.css`, `Admin`, `Analytics`, `Wall`, `Login`, `AuditLogView` y `App` | Restos y archivos ya tokenizados |

  Dentro de cada PR, archivo a archivo: sustitución, huella, PNG y línea base.

## 4. Fase 3 — Componentes base (R17–R20)

### 4.1 `components/ui/` y reglas de composición

```
apps/web/src/components/ui/
├── Button.svelte
├── SeverityBadge.svelte
└── Dialog.svelte
```

- **Svelte 5.**
  - Props tipadas con `$props()` sobre `svelte/elements` (`HTMLButtonAttributes`, `HTMLAnchorAttributes` y `HTMLDialogAttributes`).
  - `class` y `...rest` se aplican al elemento raíz, con clases en forma de lista (`class={[…]}`).
  - El contenido llega por `children`, que es un snippet.
  - El elemento variable se crea con `<svelte:element>`, que no añade envoltorio.
  - Las importaciones usan `@/`: por ejemplo, `import { severityLabel } from '@/lib/types.ts'` y `import Button from '@/components/ui/Button.svelte'` en las páginas (R24).
- **Preajustes de aspecto.** Cada aspecto que hoy difiere es un preajuste (`look`) con nombre. Sus reglas viven en el `<style>` del componente y se seleccionan con `data-look`. Los preajustes reproducen exactamente las reglas actuales y la fase 4 los irá eliminando al consolidar.
- **Prohibido: propiedades `--x` en el componente** (`<Button --pad="…">`). Svelte envuelve el componente en `<svelte-css-wrapper style="display: contents">`. Eso cambia el árbol (R2) y rompe selectores de hijo directo como `.actions > *` de Guardia.
- **Posición desde el padre.** Hoy el padre fija `justify-self`, `flex` o `grid-area` con selectores con alcance, como `.recon-card button` o `.actions > *`. Esos selectores dejan de coincidir cuando el elemento lo renderiza otro componente, porque lleva el hash de alcance del hijo. Se sustituyen por una clase que se pasa en `class` y un selector con ancestro con alcance: `.recon-card :global(.recon-run)`. Solo se admiten propiedades de colocación (márgenes, `flex`, `grid-*`, `justify-self`, `align-self`, `order`). El aspecto pertenece al componente.
- **Reglas que hoy alcanzan a botones e interruptores a la vez,** como `:is(.an-controls, .admin-main, .login-page, .session-dialog) button`. Se dividen: lo que aplica a botones de acción pasa a un preajuste de Button, y lo que aplica a interruptores, campos o selectores se queda en su sitio, con un selector que ya no alcanza a Button. La huella de interacción vigila que el resultado sea idéntico.
- **Nombres de clase que usan las pruebas** y que no cambian: `.q-row`, `.new-arrival`, `.wall`, `.kpi`, `.panel`, `.uplot`, `.leaflet-*` y `data-testid="kpi-valor"`.

### 4.2 Button (R17)

- **API:**
  - `variant: 'primary' | 'secondary' | 'link'`;
  - `look?: string`, el preajuste de la tabla siguiente;
  - `href?: string`: si existe, renderiza `<a>`;
  - `type`, `disabled` y cualquier atributo de `button` o `a`;
  - `class`, `children`.
- **Tabla de migración.** Los selectores se buscan por nombre; las líneas son orientativas.

  | Archivo | Selectores que desaparecen | Variante y preajuste |
  |---|---|---|
  | `app.css` | `.ghost`, `.ghost:hover` y la parte de `.nav-btn:hover, .ghost:hover` que toca `.ghost` | `secondary` · `ghost` (borde `--line`) |
  | `app.css` | `.login-btn`, `.session-exit` (compartida) | `primary` · `header-login`; `secondary` · `header-exit` |
  | `app.css` | `button.linklike` | `link` |
  | `app.css` y `Detail.svelte` | `.back-btn` (incluido el `@media (min-width: 1280px)` que la oculta) | `secondary` · `back` |
  | `app.css` | La parte de botones de `:is(.an-controls, .admin-main, .login-page, .session-dialog) button`, su `:disabled`, `…:is(button[type="submit"], .primary-action)` y `.session-dialog button[type='submit']` | `secondary` · `form`; `primary` · `form` |
  | `AudioNotice.svelte` | `.notice-close` y sus estados | `secondary` · `notice` |
  | `ContextPanel.svelte` | `.context button` y sus estados y bloques `@media` | `secondary` · `context` |
  | `GuidedCloseDialog.svelte` | `button`, `button:hover`, `button:active`, `button.primary`, `button.primary:hover` y `button:disabled` | `secondary` · `dialog`; `primary` · `dialog` |
  | `GuardMobile.svelte` | La parte de botones de `.actions > *, button` y sus estados, `button.attend`, `button.attend:hover` y `button:disabled` | `secondary` · `guard` (también `<a>` en `.actions`); `primary` · `guard` |
  | `Console.svelte` | `.export-btn` | `secondary` · `export` |
  | `Detail.svelte` | `.resolve-btn`, `.attend-btn` (incluido `kbd` interior y `:disabled`), `.ops-card button` y `.duo-card form button[type='submit']` | `secondary` · `resolve`, `ops`; `primary` · `attend`, `card-submit` |

- **No migran:** `.chip`, `.pill`, `.periodo button`, `.lect-card button` (pestañas de sensor), los modos de audio, `.q-row` ni los enlaces de navegación (`nav a`).
- **Comprobación.** `R17 (#22)` busca los selectores de la tabla como texto en `apps/web/src` y espera 0. Si una regla se divide (por ejemplo, la de contenedores), su resto queda con un selector distinto que no figura en la tabla.

### 4.3 SeverityBadge (R18)

- **API:**
  - `severity: AlertSeverity | null`;
  - `appearance: 'filled' | 'outline'`;
  - `as: 'span' | 'p'` (por defecto `span`);
  - `fallback?: string`: el texto para una severidad nula, que hoy depende de la vista;
  - `class`, `...rest`.
- **Raíz.** Emite `data-severity={severity}` en minúsculas y muestra `severityLabel(severity)`. Las mayúsculas siguen viniendo de `text-transform`, así que el nombre accesible no cambia.
- **Usos:**

  | Vista | Hoy | Después |
  |---|---|---|
  | Consola, fila y franja (~L586, ~L635) | `` class={`sev sev-${…toUpperCase()}`} `` | `filled` |
  | Detalle, cabecera (~L461) | Igual | `filled` |
  | Administración · Catálogo (~L239) | Igual, con `SEVERITY_LABELS` | `filled` |
  | Analítica, leyenda (~L211–213) | `sev sev-CRITICA`… con `aria-hidden="true"` y texto fijo | `filled`, con `aria-hidden` por `rest` |
  | Guardia, tarjeta (~L161) | `<p class="severity" data-severity>` | `outline`, `as="p"`, `fallback="Severidad no disponible"` |

- **Reglas.** `.sev`, `.sev::before` y `.sev-*` salen de `app.css`; `.severity*` sale de `GuardMobile.svelte`. Los preajustes se seleccionan con `[data-severity='critica']` y equivalentes.

### 4.4 Dialog (R19)

- **API:**
  - `size: 'session' | 'guided'`, el preajuste con los valores actuales: 27.5 rem frente a 48 rem, y relleno, borde y fondo de pantalla de cada uno;
  - `open` u `onopen`;
  - `oncancel`;
  - `labelledby`;
  - `class`, `...rest`, `children`.
- **Apertura.** Un `{@attach}` llama a `showModal()` al montarse. Sustituye a `use:showSessionDialog` (`App.svelte` ~L58 y ~L331) y a la llamada de `GuidedCloseDialog.svelte` (~L91).
- **Foco y cierre.** El retorno del foco y el manejo de Escape siguen donde están hoy, en quien abre el diálogo, a menos que su paso a Dialog sea idéntico según los e2e.
- **Alcance de los estilos.** Los selectores de `GuidedCloseDialog.svelte` que tienen `dialog` como ancestro, como `dialog form` o `dialog::backdrop`, dejarían de coincidir: el compilador de Svelte los descartaría como no usados, porque el `<dialog>` ya no está en su plantilla. Se reescriben con una clase en el primer elemento interior, o pasan al preajuste `guided`. El diálogo de sesión conserva `class="session-dialog panel"`, que se pasa en `class`, y sus reglas globales de `app.css` siguen coincidiendo.

### 4.5 Selectores por `aria-label` (R20)

| Selector actual | Archivo | Sustituto propuesto |
|---|---|---|
| `nav[aria-label='Vistas']` (8 selectores) | `app.css` | `.views-nav` en ambos `nav` de `App.svelte` |
| `nav[aria-label='Guardia móvil']` (2) | `app.css` | `.guard-nav` |
| `[aria-label='Resumen del turno']` (2) | `KpiStrip.svelte` | `.kpi-strip` |
| `[aria-label='Avisos de la consulta']` | `TiveLivePanel.svelte` | `.live-notices` |
| `[aria-label='Analítica']` | `Analytics.svelte` | `.analytics-page` |
| `[aria-label='Detalle de la incidencia']` | `Detail.svelte` | `.detail-region` |

Un selector de atributo y uno de clase pesan lo mismo (0,1,0), así que el orden de la cascada no cambia.

### 4.6 Qué va en `<style>` y qué en Tailwind

| Caso | Dónde | Motivo |
|---|---|---|
| Valores de color, tipo, espaciado, radio, movimiento y `z-index` | Solo en `app.css`, como primitivos y semánticos | Una única fuente |
| Estilo interno de un componente, sus estados y su reflujo | `<style>` con `var(--semántico)` | Es como se trabaja hoy, y el alcance de Svelte evita fugas |
| Patrones compartidos | `components/ui/`, o una clase global documentada (`.panel`, `.adaptive-table`, `.mono`) | Evita repetir reglas |
| Colocar un componente base desde el padre | Clase en `class` y `ancestro :global(.clase)`, solo con propiedades de colocación | El aspecto es del componente |
| Ajustar el aspecto de un componente base | Un preajuste dentro del componente | Sin selectores globales hacia el interior ni `--x` en el componente |
| Utilidades de Tailwind | Solo las de la lista permitida (`sr-only`) | El CSS sin capa gana a `@layer utilities` (R3 del inventario) |
| Prohibido | `dark:`, `@apply`, valores arbitrarios `[…]`, selectores por `aria-label`, leer alias de `@theme`, redefinir variables de Preflight y `:global` salvo para Leaflet, uPlot o la colocación anterior | Evita contradicciones y acoplamiento al texto |

## 5. Fase 5 — Reglas (R21, R22)

- **`docs/design-system.md`.** Índice propuesto:
  1. Principios: tokens antes que valores, sin utility-first, cambios visuales solo con aprobación.
  2. Capas y catálogo de tokens: una tabla con token, capa, valor oscuro, valor claro y uso.
  3. Reglas de nombres y espacios de Tailwind (§2.2).
  4. Tabla de §4.6.
  5. Componentes base: API, preajustes y cuándo usarlos.
  6. Control de diseño: categorías, cómo leer la salida y cómo regenerar la línea base.
  7. Referencias visuales: qué protegen, cómo se generan (`visual:update`) y quién aprueba su actualización.
  8. Pendiente para la fase 4: enlace a las entradas con trinquete de la línea base.
- **`docs/conventions.md`.** Añade una sección «Estilos y design system» que enlaza el documento.
- **`design-docs-sync.test.ts` (R21).** Extrae los tokens de `app.css` (primitivos y semánticos, fuera de `@theme`) y los de la tabla del catálogo, y exige que coincidan. También exige que cada ID de categoría del control aparezca en el documento.

## Estrategia de referencias

| Momento | Huellas, tokens y manifiesto | PNG | Quién aprueba |
|---|---|---|---|
| Hasta el cierre de #21 | No existen | #21 regenera las que ya escriben sus specs | Humano, en #21 |
| #23 | No existen | Su criterio exige capturas idénticas tras el formateo | Humano, en #23 |
| F0b, tras #21 y #23 | Se crean con `visual:update` (doble pasada) sobre el código formateado | Se fijan como referencias; las de la parte B se regeneran con la prueba nueva | Humano, en las diferencias con #20 que lista R1 |
| F1, F2, F3 y F5 | Congeladas | Congeladas | Nadie: cualquier diferencia hace fallar el PR (R23) |
| Features de la fase 4 | Se actualizan solo para los estados del lote | Igual, con el antes y el después en el PR | Humano, por lote |

## Archivos afectados

`apps/web` es la capa de presentación. No tiene `domain`, `application` ni `infrastructure`, y la API no se toca.

| Archivo | Cambio | Fase |
|---|---|---|
| `apps/web/playwright.config.ts` | `updateSnapshots`, `snapshotPathTemplate`, `globalSetup` y `globalTeardown` | F0 |
| `apps/web/package.json`, `apps/web/tsconfig.json` | Scripts `test` y `visual:update`, con el hook de #23; incluir `scripts/` | F0 |
| `.oxfmtrc.json` (lo crea #23) | Ignorar `apps/web/tests/visual/**` | F0 |
| `apps/web/scripts/*` | Control de diseño, línea base, `visual-update` y tests de higiene, puente y docs | F0, F1, F5 |
| `apps/web/tests/helpers/visual/*` | Fixture, estados, huella, interacción, tokens, entorno y guardia | F0 |
| `apps/web/tests/ui-redesign-a.spec.ts` | Compara en lugar de escribir | F0 |
| `apps/web/tests/ui-redesign-b.spec.ts`, `design-system-*.spec.ts` | Nuevos | F0 |
| `apps/web/tests/ui-theme.spec.ts` | Sin CSSOM | F0 |
| `apps/web/tests/{ui-a11y,audit-tive-live,ui-extensions,prototype-extras-console}.spec.ts` | Comparar o adjuntar en lugar de escribir | F0 |
| `apps/web/tests/visual/**`, `apps/web/tests/screenshots/**` | Referencias | F0 |
| `apps/web/src/app.css` | `@source not` (F0); capas y puente (F1); adopción (F2); reglas que pasan a componentes y selectores (F3) | F0–F3 |
| `apps/web/src/pages/*.svelte`, `apps/web/src/components/*.svelte`, `apps/web/src/App.svelte` | Repliegues (F1), adopción (F2) y uso de componentes base (F3) | F1–F3 |
| `apps/web/src/components/ui/{Button,SeverityBadge,Dialog}.svelte` | Nuevos | F3 |
| `docs/design-system.md`, `docs/conventions.md` | Reglas | F5 |

## Alternativas descartadas

- **Migrar a utility-first.** Descartada por la decisión 2. Hay unas 1.424 declaraciones con alcance, y el CSS sin capa gana a las utilidades.
- **Renombrar los tokens a `--color-*`.** Descartada por la decisión 3. Hay 308 usos, más 4 lecturas desde JS y tests que fijan valores computados.
- **Solo comparación de PNG.** No señala el elemento ni la propiedad, depende del suavizado de fuentes y no ve las transiciones ni los estados de interacción.
- **Solo huella de estilos.** No ve el contenido de los lienzos: la serie de uPlot y las teselas.
- **`toHaveScreenshot` con tolerancia.** Un umbral mayor que 0 dejaría pasar justo los cambios de 1 px que este refactor podría introducir.
- **Docker de Playwright como única forma de ejecutar** las pruebas visuales (pregunta 5). Es robusto entre equipos, pero añade una imagen, su descarga y que `./init.sh` levante el contenedor. Queda como mejora si el entorno único no basta.
- **Tokens de transición para los valores fuera de escala** (pregunta 1). Darían nombre a valores pendientes de decidir.
- **`@theme static` como única fuente de todos los tokens.** Los semánticos cambian por tema y `--shell-gutter` cambia con media queries, y `@theme` no admite ni selectores ni media queries.
- **Stylelint u otra dependencia** para el control. Las reglas son pocas y específicas, y un script sin dependencias se prueba con `node:test` como el resto del repo.
- **Vitest y Testing Library** para probar los componentes. Serían dependencias nuevas. La huella y los e2e ya prueban los componentes en sus usos reales.
- **Los nueve componentes del inventario en esta feature.** Ver la pregunta 2 y el riesgo R10 del inventario.
- **Mover las reglas globales a `@layer components`.** Perderían frente al CSS de los componentes, que no tiene capa, y cambiaría la cascada.

## Riesgos

| ID | Riesgo | Mitigación |
|---|---|---|
| RS1 | La parte B no tiene generador versionado y sus PNG no se pueden reproducir igual (alto de `cierre-guiado` y datos del script original) | R1: prueba nueva, diferencias listadas y revisión humana antes de fijar referencias |
| RS2 | Alcance de Svelte: las reglas del padre dejan de coincidir con los elementos que renderiza un componente base, y el compilador descarta selectores con ancestros que ya no están en la plantilla | §4.1 y §4.4: colocación con `:global` bajo un ancestro con alcance y reescritura de selectores. `svelte-check` sin avisos de CSS no usado. La huella lo detecta |
| RS3 | Propiedades `--x` en un componente añaden `svelte-css-wrapper` | Prohibido (§4.1, §4.6) |
| RS4 | Tokens dependientes del contexto: `--motion-*` vale 0 ms con movimiento reducido y `--shell-gutter` cambia con el ancho | §3: solo si la huella no cambia; si cambia, `T-CONTEXT` o `T-DURATION` |
| RS5 | El atajo `font:` reinicia `font-variant-numeric` y `font-feature-settings` | No convertir entre atajo y propiedades sueltas (R14); ambas propiedades están en la huella |
| RS6 | Unificar las listas de familia cambia `font-family` computado | Pregunta 3: normalizar a la primera familia y confiar en los PNG |
| RS7 | `::backdrop` no hereda las propiedades personalizadas en navegadores antiguos | Chromium las hereda del elemento de origen desde la versión 122, y Playwright 1.65 trae una posterior. Si la huella muestra el fondo transparente, se definen `--backdrop-*` sobre `::backdrop` en `app.css` |
| RS8 | Riesgo R2 del inventario: variables de `@theme` no emitidas | §2.2: valores en `:root` y alias `inline` que no lee nadie; R13 lo comprueba |
| RS9 | Redefinir `--font-sans` o `--font-mono` cambia lo que aplica Preflight | Prohibido (`C-THEME-ALIAS`); la huella incluye `html` |
| RS10 | Tailwind escanea los JSON de referencia y genera utilidades | `@source not` en F0 (§1.8); R13 comprueba las clases de las plantillas |
| RS11 | Una prueba antigua sobrescribe una referencia y la comparación pasa siempre | R7: no se escribe con `page.screenshot({ path })` y la guardia de hashes lo detecta |
| RS12 | Los PNG difieren entre equipos (rasterizado o fuentes de respaldo del sistema) | Entorno en el manifiesto, PNG omitido fuera de él y huellas siempre (pregunta 5) |
| RS13 | Tamaño de las huellas en git | Estilos internados, un archivo por estado y una línea por nodo. Si superan los 10 MB, excluir de la huella los nodos interiores de Leaflet y uPlot, que ya cubre el PNG, y anotarlo en el manifiesto |
| RS14 | Estados de interacción inestables (`:focus-visible`, clic al soltar el ratón) | Técnica de §1.4 y doble pasada (R6) |
| RS15 | Regla de una sola feature en progreso: #22 es larga y bloquea otras | Pregunta 7: PR por fase, cada uno revisado |
| RS16 | Las reglas por contenedor alcanzan a botones e interruptores | §4.1: se dividen; la huella de interacción cubre ambos |
| RS17 | El formateo de #23 se mezcla con las diferencias de #22 o desplaza la línea base, y Oxfmt reescribe los JSON generados | Precondición #23 `done`; referencias y línea base tomadas sobre el código formateado; selector normalizado sin línea en la identidad; `tests/visual/**` ignorado por Oxfmt; `fmt:check` en cada PR (R24) |
| RS18 | `@/` no resuelve en algún proceso nuevo de #22 (`node --test` de `scripts/`, `visual:update` o Playwright) | Se usa la misma invocación con hook que deja #23. Un fallo de resolución es un defecto de #23 y se devuelve al leader |
| R1–R10 del inventario | R1 → R8. R2 → RS8. R3 → §4.6. R4: no se quita `@import "tailwindcss"`. R5 → R23 y pregunta 8. R6 → nombres de clase conservados (§4.1). R7 → los lectores JS siguen leyendo nombres semánticos. R8 queda fuera de alcance (A-06). R9 → precondiciones (#21 y #23). R10 → plan por PR | — |
