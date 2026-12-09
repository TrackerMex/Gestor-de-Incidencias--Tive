# Inventario del design system — frontend web (diagnóstico 03)

> Diagnóstico de solo lectura para preparar la feature #21 `design-system`. Rama `chore-ui-skills`, 2026-12-09.
> Criterios: skills `tailwind-design-system` y `svelte-core-bestpractices`, y la escala aprobada en `specs/ui-redesign/design.md` §Sistema visual.
> Las rutas de código son relativas a `apps/web/src/`, salvo que se indique otra raíz.
> **Medido** = sale de un script, de una captura o de un conteo reproducible (el método está en §0). **Opinión** = juicio de diseño, señalado como tal.
> **Nota sobre el número de feature.** Mientras se redactaba este informe, `feature_list.json` (cambio sin commit, no hecho por este diagnóstico) asignó el **#21 a `console-triage-fixes` (TIV-21)**. Donde este documento dice "#21 `design-system`", debe leerse "la feature de design system", con el siguiente ID libre. `console-triage-fixes` toca `app.css:276`, Detail y Console; ver R9.

## Resumen

1. **El sistema existe a medias.** `app.css` define 48 tokens: 23 de color por tema, el alias `--focus` y 24 de escala. Esos tokens reproducen la escala aprobada en #20, pero 9 no se usan nunca. Solo 5 de los 16 componentes con `<style>` usan tokens de escala; los otros 11, entre ellos Console y Detail, concentran 179 de los 193 literales de espaciado (90 de esos 193 están fuera de la escala). Además, 84 de los 93 `font-size` del proyecto están en px.
2. **La inconsistencia visible está en los patrones, no en los colores.** Hay 18 reglas de botón base repartidas en 7 archivos, 6 tratamientos distintos de "seleccionado", 3 apariencias de etiqueta de severidad, 2 diálogos, 8 paddings de panel y 14 tamaños de letra frente a los 7 de #20. Los colores sí están en tokens: los 13 hex de los `<style>` son fallbacks de `var()` que nunca se aplican. Solo 3 colores vivos están fuera de token: `#2563eb` en la gráfica de Detail y los fondos de 2 diálogos.
3. **Tailwind 4 está importado pero casi no se usa.** Aporta Preflight y una sola utilidad (`sr-only`, 1 de ~470 clases en plantillas). No hay `@theme`. Los tokens se pueden puentear a `@theme` sin cambiar el aspecto, y la escala de espaciado ya coincide con `--spacing: 0.25rem`.
4. **Hay que resolver algo antes de tocar CSS.** Ningún test compara capturas: se escriben con `page.screenshot({ path })` y se sobrescriben. Además, `tests/ui-theme.spec.ts:55-91` lee el texto de las reglas en el CSSOM, así que fallará en cuanto `.chip`, `.sev` o `.kpi-valor` usen tokens, aunque el aspecto no cambie.
5. **Propuesta para #21, en 5 fases.** (0) red de seguridad: comparación de estilos computados y de píxeles; (1) tokens primitivos → semánticos → `@theme`; (2) adopción de tokens sin cambio visual; (3) componentes base de Svelte; (4) consolidación visual por lotes, cada uno aprobado por un humano. Tailwind se queda como Preflight + puente de tokens; no se migra a utility-first.

---

## 0. Cómo se midió

| Paso | Herramienta | Qué produce |
|---|---|---|
| Orientación | `graphify outline`, `graphify importers`, `graphify query` | 17 `.svelte` (App, 9 en `components/`, 7 en `pages/`); `app.css` se importa en `main.ts:8`; `theme.svelte.ts` pone `data-theme` en `<html>` |
| Parser de CSS | `extract.py` | Recorre `app.css` y cada `<style>`: quita comentarios, respeta paréntesis y conserva el contexto `@media`/`@container`. **1,844 declaraciones**: 78 definiciones de token, 342 reglas en `app.css` y 1,424 en componentes. Se validó con una muestra manual de 20 declaraciones. |
| Tokens y escalas | `analyze.py` | Para cada `--x`: valor por tema y número de `var(--x` en `.svelte`, `.css` y `.ts` (sin tests). Conteo por valor de tamaño, interlínea, peso, espaciado, radio, sombra, z-index, transición, anchos y bloques `@media` |
| Valores sueltos | `analyze2.py` | Hex, `rgb()`, `hsl()`, `oklch()` y nombres de color en CSS, plantillas y TS; px por valor y propiedad; resumen por archivo |
| Clases | `analyze3.py` | Clases de `class="…"`, `class={…}` y `class:`. Se clasifican en **propias** (existe una regla `.x` en algún CSS), **Tailwind** (patrón de utilidad sin regla propia) o **sin regla** |
| Patrones | `patterns.py`, `analyze4.py` | Reglas agrupadas por patrón (botón, chip, panel…), espaciado normalizado a px frente a la escala 4/8/12/16/24/32/40, fallbacks en `var()`, selectores con `aria-label` y clases definidas en más de un archivo |
| Capturas | Lectura visual de 3 PNG aprobados; muestreo de píxeles con un decodificador PNG en Python | Desfases de márgenes y color real de la pestaña activa de Guardia |
| Tests | Python sobre `apps/web/tests/*.ts` | Uso de `toHaveScreenshot`, `toHaveCSS`, `getComputedStyle` y selectores por clase |

- Los scripts están en `/tmp/claude-1000/s/880479300233/scratchpad/`, que es temporal y se borra. El método queda descrito aquí para poder repetirlo.
- **Límites.** No hay `node_modules` ni en la raíz ni en `apps/web`, así que no se compiló el CSS ni se levantó la app. Lo que depende del CSS que genera Tailwind (variables emitidas, utilidades incidentales) se basa en la documentación de Tailwind v4 y va marcado como *no verificado*.
- **Versiones** (`pnpm-lock.yaml`): tailwindcss 4.3.5, @tailwindcss/vite 4.3.5, svelte 5.60.2, vite 6.4.6.
- **Discrepancia con el brief.** El brief habla de "~270 clases de Tailwind". Medido: 243 nombres de clase distintos en plantillas y ~470 apariciones. De esos nombres, 228 tienen regla CSS propia y 1 es utilidad de Tailwind (`sr-only`, `pages/GuardMobile.svelte:178`). Otros 6 no tienen ninguna regla: `placeholder` en Console:625, `voice-label`, `user-meta`, `atajos`, `audit-search-btn` y `an-full`. Los ~13 restantes son restos del parser al leer template strings. La cifra de 270 casi seguro cuenta nombres de clase propios, no utilidades.

---

## 1. Inventario

### 1.1 Volumen por archivo

Medido con `extract.py` y `analyze2.py`. "px" y "rem literal" cuentan declaraciones que contienen al menos uno; "var() escala" cuenta declaraciones con `var(--space|radius|type|touch|shell|motion…)`.

| Archivo | Líneas `<style>` | Declaraciones | Con px | Con rem literal | Con var() de escala | Con var() de color |
|---|---:|---:|---:|---:|---:|---:|
| `app.css` (global) | 593 | 342 (+78 tokens) | 58 | 6 | 44 | 83 |
| `pages/Detail.svelte` | 388 | 236 | 80 | 0 | **0** | 34 |
| `pages/Console.svelte` | 387 | 234 | 81 | 2 | **0** | 27 |
| `components/ContextPanel.svelte` | 160 | 98 | 36 | 0 | **0** | 14 |
| `pages/GuardMobile.svelte` | 44 | 126 | 29 | 13 | **0** | 24 |
| `components/GuidedCloseDialog.svelte` | 35 | 109 | 23 | 18 | **0** | 22 |
| `pages/Wall.svelte` | 59 | 109 | 6 | 14 | 23 | 16 |
| `pages/Analytics.svelte` | 43 | 101 | 5 | 5 | 25 | 18 |
| `pages/Admin.svelte` | 33 | 77 | 3 | 5 | 28 | 13 |
| `components/OpenAlertsMap.svelte` | 19 | 71 | 13 | 16 | **0** | 8 |
| `components/KpiStrip.svelte` | 84 | 51 | 17 | 0 | **0** | 11 |
| `pages/Login.svelte` | 18 | 47 | 1 | 3 | 16 | 9 |
| `components/AudioNotice.svelte` | 76 | 46 | 15 | 0 | **0** | 10 |
| `components/TiveLivePanel.svelte` | 73 | 44 | 13 | 0 | **0** | 4 |
| `components/AudioLogView.svelte` | 52 | 30 | 7 | 0 | **0** | 3 |
| `components/WebhookIndicator.svelte` | 43 | 28 | 9 | 0 | **0** | 3 |
| `components/AuditLogView.svelte` | 7 | 17 | 0 | 2 | 4 | 1 |
| `App.svelte` | — | — | — | — | — | — |
| **Total componentes** | **1,521** | **1,424** | | | | |

Se ven dos generaciones de CSS. Admin, Analytics, Wall, Login y AuditLogView se escribieron con la escala de #20. Los 11 archivos marcados con **0** no usan ni un token de escala, aunque sí usan los tokens de color.

### 1.2 Tokens de color

Medido con `analyze.py`. "Usos" = apariciones de `var(--x` en `.svelte`, `.css` y `.ts`. "JS" = lecturas con `getPropertyValue('--x')`. Los contrastes se calcularon con la fórmula WCAG 2.x.

| Token | Oscuro | Claro | Usos | Archivos | Observación medida |
|---|---|---|---:|---:|---|
| `--bg` | `#10171a` | `#f2f5f4` | 1 | 1 | Solo en `body` (`app.css:93`) |
| `--panel` | `#182226` | `#ffffff` | 20 | 10 | |
| `--panel2` | `#202d31` | `#e8efed` | 13 | 8 | |
| `--hover` | `#253439` | `#e8efed` | 25 | 8 | **En claro vale lo mismo que `--panel2`**, así que el hover no cambia de color en superficies `--panel2`: `.chip` (`app.css:140` → hover en Console:819) y `.queue-search` (Console:778 → hover en 792) |
| `--line` | `#38484b` | `#cfdad7` | 39 | 14 | #20 lo define como "divisor decorativo". Contraste sobre `--panel`: 1.70:1 y 1.43:1. Aun así se usa como borde de controles: `.ghost` (11 usos) y `.chip` (8) |
| `--line2` | `#7e9497` | `#637775` | 21 | 7 | "Borde funcional" en #20: 5.07:1 y 4.74:1 |
| `--text` | `#f0f4f3` | `#172321` | 21 | 9 | |
| `--muted` | `#b1c0bf` | `#435552` | 62 | 17 | +4 lecturas desde JS (OpenAlertsMap:39, Analytics:94-95, Detail:388) |
| `--accent` | `#73dbc4` | `#005f52` | 29 | 10 | +1 lectura desde JS (Analytics:91) |
| `--on-accent` | `#10171a` | `#ffffff` | 11 | 6 | En oscuro coincide con `--bg` |
| `--selected` | `#21413b` | `#e4f2ef` | 7 | 5 | |
| `--focus` | `var(--accent)` | — | 1 | 1 | Alias, definido en `:root` (`app.css:84`) |
| `--invalid-border` | `#ff7d7d` | `var(--crit)` | 2 | 1 | `tests/ui-login.spec.ts:56` fija `255,125,125` |
| `--crit` / `--crit-bg` | `#ffb4b4` / `#431d24` | `#831d27` / `#fce8e6` | 22 / 2 | 9 / 2 | 8.64:1 y 8.21:1 (coincide con #20). +1 lectura desde JS |
| `--rel` / `--rel-bg` | `#f8d685` / `#392d16` | `#6a4600` / `#fff0ce` | 16 / 3 | 11 / 3 | 9.58:1 y 7.48:1. +1 lectura desde JS |
| `--ord` / `--ord-bg` | `#a5e8d5` / `#16382f` | `#145c49` / `#e2f3ee` | 6 / 1 | 4 / 1 | 9.20:1 y 6.88:1. `--ord-bg` solo en `.sev-ORDINARIA` |
| `--ok` / `--ok-bg` | `#c3eea6` / `#294025` | `#315a12` / `#edf7df` | 5 / 1 | 5 / 1 | `--ok-bg` solo en `.tag-cond` (Console:1033) |
| `--map` | `#182226` | `#e8efed` | 1 | 1 | Duplica `--panel` en oscuro y `--panel2` en claro |
| `--road` | `#38484b` | `#ffffff` | **0** | 0 | Sin uso |
| `--road2` | `#586d70` | `#cfdad7` | **0** | 0 | Sin uso |

En total, 308 `var()` de color más 1 de `--focus`. El tema oscuro es el predeterminado (`:root, [data-theme="dark"]`, `app.css:4`; `index.html` y `theme.svelte.ts:30`).

### 1.3 Tokens de escala (sin color)

| Token | Valor | Usos | Dónde se usa | Observación medida |
|---|---|---:|---|---|
| `--space-1…10` (1, 2, 3, 4, 6, 8, 10) | 0.25–2.5rem | 16 / 36 / 28 / 23 / 3 / 4 / 1 | `app.css`, Admin, Analytics, Wall, Login, AuditLogView | `--space-10` solo dentro de `--shell-gutter` |
| `--radius-control` | 6px | 6 | `app.css`, Admin, Login | Hay además 20 literales `6px` |
| `--radius-panel` | 8px | 7 | `app.css`, Admin, Analytics, Wall | Hay además 6 literales `8px` |
| `--radius-label` | 4px | **0** | — | Hay 6 literales `4px` |
| `--type-label` 13/18 · `--type-ui` 14/20 · `--type-reading` 16/24 | — | **0 / 0 / 0** | — | Hay 37 declaraciones de 13px, 8 de 14px y 3 de 16px escritas a mano |
| `--type-section` 18/24 | — | 4 | AuditLogView, Admin, Analytics, Wall | |
| `--type-title` 24/32 · `--type-title-wide` 28/36 | — | 4 / 3 | Admin, Analytics, Login, Wall | |
| `--type-kpi` 28/32 | — | **0** | — | Los KPI reales usan 26px (KpiStrip:128) y 28px literal (Analytics:296) |
| `--type-wall-kpi` 40/44 | — | 1 | Wall:148 | |
| `--shell-gutter` | 12→16→24→32→40 (390/768/1440/1920) | 4 | solo `app.css` | Console tiene sus propios márgenes (D-11) |
| `--shell-width` | `min(1840px, 100% − 2·gutter)` | 6 | `app.css`, Admin, Analytics, Login, Wall | Console:662 repite `max-width: 1840px` |
| `--touch-target` | 44px | 11 | `app.css`, Admin, Login | Hay además 31 literales `44px` (26 % pasa por el token) |
| `--motion-hover` / `--motion-press` / `--motion-panel` | 150 / 90 / 200ms | 1 / **0** / **0** | `app.css:394` | Los componentes usan `120ms` en 18 declaraciones y `90ms` en 6 |

**Tokens sin ningún uso (9):** `--road`, `--road2`, `--radius-label`, `--type-label`, `--type-ui`, `--type-reading`, `--type-kpi`, `--motion-press`, `--motion-panel`.
**Valores repetidos entre tokens (6):** en oscuro, `--map` = `--panel`, `--road` = `--line` y `--on-accent` = `--bg`; en claro, `--hover` = `--panel2` = `--map`, `--road` = `--panel` y `--road2` = `--line`.
**Formato de `--type-*`:** cada token guarda `tamaño/interlínea`, así que solo sirve dentro del shorthand `font:`. Ese shorthand reinicia la familia tipográfica, y por eso hay que repetir `'IBM Plex Sans', sans-serif` en cada uso (12 de los 16 literales de familia, §1.5).

### 1.4 Escalas reales

#### Tamaño de letra

Medido: 93 declaraciones de `font-size` y 12 de `font:` con token, normalizadas a px (1rem = 16px).

| px | Usos | Dónde (muestra) | En la escala de #20 |
|---:|---:|---|---|
| 10 | 1 | ContextPanel:201 (`.map-osm`) | no |
| 11 | 7 | `app.css:217` (`.sev`), `:316` (`kbd`); ContextPanel:192, 252; Console:970, 1026, 1033 | no |
| 12 | 19 | `app.css:119` (`th`), 183; KpiStrip:124, 137; Console:863, 977, 1009; Detail:665, 669, 792…; GuardMobile:238, 260 | no |
| 13 | 37 | `app.css:127` (`td`), 167, 346, 416, 427; AudioNotice:49, 95; Console:768…; Admin:330 y Analytics:285 como `.8125rem` | sí (label) |
| 14 | 8 (+`body`) | `app.css:96`, 178; Console:802, 886, 982; Detail:848; GuardMobile:241, 253 | sí (ui) |
| **15** | **8** | ContextPanel:232; GuidedCloseDialog:250; TiveLivePanel:131; Console:746; Detail:818, 829, 899, 912 | **no** (títulos de tarjeta) |
| 16 | 3 | Admin:336, Login:78, Wall:135 | sí (reading) |
| 18 | 5 | AuditLogView:135, Admin:326, Analytics:299, Wall:134 (token); GuidedCloseDialog:245 (literal) | sí (section) |
| 22 | 2 | Detail:675, GuardMobile:231 | no |
| 24 | 4 | Admin:325, Analytics:284, Login:76, Wall:133 | sí (title) |
| **26** | 2 | `app.css:329` y KpiStrip:128 (`.kpi-valor`) | **no** (#20: KPI 28) |
| 28 | 6 | Admin:354, Analytics:296, :323, GuardMobile:234, Login:87, Wall:183 | sí |
| 32 | 2 | Detail:945 (`.card-valor`), Wall:141 (reloj) | no |
| 40 | 1 | Wall:148 | sí (wall-kpi) |

- **14 tamaños distintos** frente a los 7 valores de #20 (13, 14, 16, 18, 24, 28, 40). **41 de 105 declaraciones (39 %) quedan fuera de la escala.**
- Unidades: 84 en px, 9 en rem y 12 por token. #20 pide "aplicar tamaños relativos para conservar el zoom".
- Valores casi iguales que deberían ser uno solo (opinión): 11/12 → un único "micro/meta"; 15 → 14 o 16; 22 → 24; 26 → 28 (como pide #20); 32 → un "display" único para cifras destacadas del detalle y el reloj del muro.
- La cifra destacada (KPI) aparece en **5 tamaños**: 26 (KpiStrip), 28 (Analytics, GuardMobile), 32 (Detail), 40 (Wall), más el reloj del muro a 32.

#### Interlínea, peso y tracking

| Propiedad | Valores (usos) | Observación medida |
|---|---|---|
| `line-height` | 18px (6), 20px (5), 24px (3), 28px (2), 32px (1), 1.2 (2), 1.15 (1), 1.25rem (1), 2rem (1) | 9 valores en 3 unidades distintas, más los 12 que llegan por el shorthand |
| `font-weight` | 600 (36 + 12 en shorthand), 500 (6), 700 (1, `app.css:166` `.brand-mark`), 400 (1) | #20 fija Plex Sans 400/500/600; `main.ts:4` carga también 700 |
| `letter-spacing` | -0.01em (2), 0.02em (1), 0.06em (1) | |
| Familia | "IBM Plex" escrito a mano en 16 declaraciones (4 en `app.css`, 12 en componentes) | No hay token de familia |

#### Espaciado (padding, margin, gap)

Medido con `analyze4.py`. Cada valor de un shorthand se cuenta por separado y se descartan los `0`; `calc()`, `env()` y `clamp()` se excluyen.

| Clase de valor | Apariciones | Archivos |
|---|---:|---|
| `var(--space-*)` / `var(--shell-gutter)` | 104 | `app.css` 32, Analytics 22, Admin 21, Wall 17, Login 9, AuditLogView 3 |
| Literal **dentro** de la escala (4/8/12/16/24/32/40) | 103 | Console, Detail, GuardMobile… |
| Literal **fuera** de la escala | **90** | Console 18, Detail 16, GuidedCloseDialog 11, GuardMobile 10, ContextPanel 7, KpiStrip 6, `app.css` 5, OpenAlertsMap 5, TiveLivePanel 4, WebhookIndicator 3, AudioNotice 2, AudioLogView 1, Analytics 1, Wall 1 |

Valores fuera de escala (px y usos): 1 (6), 2 (3), 2.4=.15rem (2), 3 (2), 3.2=.2rem (1), 5 (2), 5.6=.35rem (4), **6 (19)**, 6.4=.4rem (3), 7.2=.45rem (3), 8.8=.55rem (2), 9.6=.6rem (3), **10 (14)**, 10.4=.65rem (5), 11.2=.7rem (2), **14 (10)**, 18 (2), **20 (7)**.

Grupos casi iguales (opinión sobre cómo agruparlos): {5, 5.6, 6, 6.4} → 4 u 8 · {8.8, 9.6, 10, 10.4, 11.2} → 8 o 12 · {14} → 12 o 16 · {18, 20} → 16 o 24. Los valores de 1–3px son filetes y desplazamientos ópticos; tiene sentido aceptarlos como excepciones en px.

Además hay 64 valores `0` en `margin*`, 35 en `padding*` y unos 10 `list-style: none`. Buena parte repite lo que Preflight ya hace (§1.7).

#### Radios, sombras, z-index y movimiento

| Escala | Medido | Observación |
|---|---|---|
| `border-radius` | 6px (20 literales + 6 token), 8px (6 + 7), 4px (6 + 0), 50%/999px (7), 3px (1, ContextPanel:199), 2px (1, Detail:960), 0 (1) | El token cubre 13 de 47 radios no circulares (28 %). `999px` en `.views-pills .pill` (Console:826) es la única píldora de la app |
| Sombras | 4 `box-shadow`, todas indicadores interiores de acento: anillo de 2px (`app.css:278`, Console:867), barra izquierda de 3px (Admin:332), barra superior de 2px (GuardMobile:262). 4 `filter: brightness(1.08)` como hover del botón primario (GuidedCloseDialog:269, Detail:726, 884, GuardMobile:257) | No hay elevación con sombra: la UI es plana y usa bordes |
| `z-index` | 0 y 1 (OpenAlertsMap:168-169), 2 (GuardMobile:259), 10 (`app.css:469`), 50 (`app.css:435`), 60 (`app.css:454`) | 6 valores, cada uno usado una vez y sin escala. OpenAlertsMap aísla Leaflet (`isolation: isolate`, :167); el mapa de ContextPanel (:176-183) no lo hace |
| Transiciones | 120ms (18 declaraciones), 140ms (2: GuidedCloseDialog:260, Console:790), 150ms (token, 1), 90ms (6 literales que equivalen a `--motion-press`), `transition: none` (7) | `prefers-reduced-motion` aparece en **10 bloques**, uno por archivo. El token `app.css:489` lleva los movimientos a 0ms, pero no sirve porque los componentes no usan los tokens |

#### Breakpoints y media queries

Medido: **44 bloques** `@media`/`@container`.

| Condición | Bloques | Dónde |
|---|---:|---|
| `min-width: 390px` | 1 | `app.css:87` |
| `max-width: 479.98px` / `480px` / `min-width: 481px` | 1 / 1 / 1 | TiveLivePanel:185 / GuidedCloseDialog:271 / GuardMobile:266 — **el mismo límite escrito de 3 formas**: a 480px exactos, TiveLivePanel ya aplica escritorio y los otros dos siguen en móvil |
| `min-width: 768px` / `max-width: 767.98px` | 5 / 5 | `app.css`, Admin, Analytics, Wall / `app.css` (3), Console, Wall |
| `768–1023.98px` | 1 | Console:688 |
| `max-width: 900px` | 1 | Detail:804 |
| `min-width: 1024px` | 6 | `app.css`, Admin (2), Analytics, Login, Wall |
| `1024–1439.98px` | 1 | Console:678 |
| `min-width: 1200px` | 1 | Analytics:319 |
| `min-width: 1280px` / `max-width: 1279.98px` | 1 / 2 | `app.css:523` / `app.css:335`, Console:1039 |
| `max-width: 1400px` | 1 | Detail:763 |
| `min-width: 1440px` | 3 | `app.css:89`, Console:703, Wall:187 |
| `min-width: 1920px` | 2 | `app.css:90`, Console:713 |
| `@container (max-width: 37rem)` | 1 | `app.css:537` |
| `prefers-reduced-motion: reduce` | 10 | `app.css`, AudioNotice, ContextPanel, GuidedCloseDialog, OpenAlertsMap, WebhookIndicator, Console, Detail, GuardMobile, Wall |

Los cortes canónicos, que coinciden con las capturas y con `--shell-gutter`, son 390, 768, 1024, 1280, 1440 y 1920. Quedan fuera 480 (en 3 grafías), 900, 1200 y 1400: 6 bloques.

#### Anchos fijos

Medido: 97 combinaciones de propiedad y valor con número. Las relevantes:

- `min-width: 0`: 85 veces.
- Objetivo táctil en literal: 31 veces (`min-height: 44px` ×19, `min-width: 44px` ×6 y similares).
- Columnas de Console: `minmax(260–320px, 300–380px)` en Console:683, 693, 708 y 718.
- Alturas de mapa: 240px ×2 (ContextPanel:178, 182).
- Alturas de gráfica: 216px en CSS (Analytics:300) y en JS (Analytics:87, 100), y 220 en JS (Detail:406).
- `max-width: 1840px` en Console:662.
- Columna `dt` de 130px (TiveLivePanel:162).

### 1.5 Valores fuera de tokens

#### Colores literales

Medido con `analyze2.py`: **22 colores literales**, de los cuales 18 son hex, 2 son `white` y 2 son `rgb()`.

| Grupo | Ubicación | Estado |
|---|---|---|
| 13 dentro de `<style>`, todos como **fallback de `var()`** | `var(--on-accent, #ffffff)` en Detail:720, 738, 876 · `var(--on-accent, white)` en GuidedCloseDialog:268 y GuardMobile:256 · `var(--crit, #d83242)` en OpenAlertsMap:174 y GuardMobile:233 · `var(--rel, #c27809)` y `var(--ord, #657c9a)` en OpenAlertsMap:175-176 · `var(--crit, #ff7d7d)`, `var(--rel, #f2b648)`, `var(--crit, #b42318)` y `var(--rel, #8a4b00)` en GuardMobile:246-249 | Nunca se aplican, porque los tokens siempre existen. Si alguno llegara a aplicarse, `#ffffff` sobre `--accent` oscuro daría 1.66:1 |
| 6 fallbacks en el script | OpenAlertsMap:36-39 (`cssPin('--crit', '#d83242')`…, más `#65717d`); Detail:388-389 (`#9aa4b2`, `#252c36`) | Solo se aplicarían si `getPropertyValue` devolviera vacío. Entre los 19 fallbacks (CSS y TS) hay 11 valores distintos y **9 no pertenecen a la paleta actual**: son restos de la anterior a #20 (solo `#ffffff` y `#ff7d7d` existen hoy como token) |
| **1 vivo, fuera de paleta** | Detail:411 `stroke: '#2563eb'` (serie de la gráfica de Lecturas) | Contraste 3.14:1 sobre `--panel` oscuro y 5.17:1 sobre el claro. No depende del tema, mientras que la gráfica de Analytics usa `--accent` (Analytics:91). Se ve en `monitoreo-detalle-1920x1080-dark.png` |
| **2 vivos, fondo de diálogo** | `app.css:555` `rgb(16 23 26 / 60%)` (sesión) · GuidedCloseDialog:243 `rgb(0 0 0 / .58)` (cierre guiado) | Dos fondos distintos para el mismo patrón, ninguno con token |

Además, GuardMobile:248-249 (`:global([data-theme="light"]) .severity…`) da el mismo valor calculado que la regla base, porque ambas resuelven a `var(--crit)` y `var(--rel)`. Son 2 reglas muertas.

#### px sueltos

Medido: 441 valores en px dentro de declaraciones que no son tokens.

- Los más frecuentes: 1px (68, casi todos bordes), 6px (42: radios y huecos), 12px (42: tamaño de letra y padding), 8px (35), 13px (35, todos de letra), 44px (31, objetivo táctil) y 4px (29).
- El resto de valores tipográficos y de espaciado fuera de escala está en las tablas de §1.4.

#### La severidad, codificada de 4 maneras

| Convención | Dónde |
|---|---|
| Clase con sufijo en MAYÚSCULAS, generada con `toUpperCase()` en la plantilla o el script | `.sev-*` (`app.css:234-247`; plantillas Console:586, 635, Detail:461, Admin:239) · `.pin-*` y `.ring-*` para Leaflet (`app.css:290-312`; ContextPanel:69, 97, 103) |
| `data-severity` en minúsculas | AudioNotice:53-59, OpenAlertsMap:174-176, GuardMobile:246-249 |
| `data-tone` | Wall:149-151 (`critica`/`relevante`/`ok`) |
| Clases propias de cada componente | KpiStrip `.kpi-crit` / `.kpi-rel` (:131, 134) · Analytics `.seg-*` (:308-310) · Detail `.ev-dot-*` (:1003-1012) · Wall `.critical-list` (:159-160) · GuardMobile `.warning` / `.unattended` (:233) |

### 1.6 Patrones repetidos entre componentes

Medido con `patterns.py` (reglas agrupadas por selector y propiedades). La columna de propuesta es opinión.

| Patrón | Implementaciones | Diferencias medidas | Propuesta |
|---|---|---|---|
| **Botón secundario** | 11 reglas en 7 archivos: `app.css:206` `.ghost` (11 usos en plantillas) y `app.css:578` (controles de Analytics, Admin, Login y sesión); AudioNotice:85; ContextPanel:256; GuidedCloseDialog:265; GuardMobile:251-255; Console:850 `.export-btn`; Detail:695 `.resolve-btn`, 749 `.back-btn`, 920 `.ops-card button`, 928 `.lect-card button` | Borde `--line` (`.ghost`) frente a `--line2` (el resto). Padding: `0 12px`, `0 14px`, `.45rem .7rem`, `.45rem .65rem` y `--space-2 --space-3`. Letra de 13px, 14px o heredada. 4 tienen efecto al pulsar (`translateY(1px) scale(.985)`) y el resto no. Transición de 120ms, 140ms o ninguna. Las pestañas de Lecturas no tienen padding horizontal y el texto queda pegado: "TemperaturaHumedad" en `monitoreo-detalle-1920x1080-dark.png` | Componente `Button` con `variant` y `size` |
| **Botón primario** | 7 reglas en 4 archivos: `app.css:426` `.login-btn`, `:563` (envío del diálogo de sesión), `:584` (`.primary-action`); GuidedCloseDialog:268; Detail:711 `.attend-btn`, 870 (envío de las tarjetas); GuardMobile:256 `button.attend` | 4 usan `brightness(1.08)` al pasar el puntero y 3 no tienen hover. Peso 600 en 6 de 7 | La misma `Button variant="primary"` |
| **Chip, filtro o pestaña** | `app.css:136` `.chip` sobrescrita en Console:808; Console:826 `.pill` (radio de 999px); Analytics:290 `.periodo button`; Detail:928-936 (pestañas de sensor) | 3 geometrías distintas: radio 6px, píldora y pestaña sin padding | `Button` con `pressed`, o `ToggleGroup` |
| **Estado seleccionado** | 9 reglas, **6 tratamientos**: (a) solo borde de acento: `.chip[aria-current=true]` (`app.css:144`), `label.selected` (GuidedCloseDialog:255) · (b) fondo `--selected`, borde `--line2` y peso 600: Console:835, Detail:936 · (c) fondo `--selected` y borde de acento: Analytics:290 · (d) fondo `--selected` y barra inferior: `app.css:396-401` · (e) fondo `--panel2` y barra superior: GuardMobile:262 · (f) fondo `--selected` y barra izquierda de 3px: Admin:332. Además `.q-row[aria-current=true]` (`app.css:276`) nunca coincide, como ya señaló UI-06 de Codex | El atributo también varía: `aria-current="true"`, `aria-current="page"`, `aria-pressed` o clases `.selected`, `.admin-active`, `.nav-current`. `app.css:485-487` asigna `--selected` a la pestaña activa de Guardia, pero en la captura gana GuardMobile:262: el píxel muestreado da `#202d31` en oscuro y `#e8efed` en claro, que son `--panel2` | 1 tratamiento para seleccionar dentro de un grupo y 1 para la navegación |
| **Etiqueta o tag** | `.sev` (`app.css:213`: 3px 8px, radio 4, 11px, mayúsculas, punto) · `.severity` (GuardMobile:245: 3px 8px, radio 4, 12px, sin fondo ni punto) · `.tag-sim` / `.tag-cond` (Console:1026/1033: 1px 6px, radio 4, 11px) · `kbd` (`app.css:314`: 1px 6px, 11px) · `.map-coords` (ContextPanel:186: 4px 8px, 11px) · `.map-osm` (ContextPanel:196: 1px 6px, radio **3px**, **10px**) | 3 geometrías y 3 tamaños | `SeverityBadge` y `Tag` |
| **Punto de estado** | `.sev::before` de 6px; `.tl-dot` de 8px, **idéntico** en ContextPanel:275 y Detail:996; `.wh-dot` de 8px (WebhookIndicator:64); puntos de leyenda de .65, .75 y .9rem (OpenAlertsMap:173-175) | 2 tamaños más los de la leyenda | `StatusDot` |
| **Panel o tarjeta** | `.panel` (`app.css:130`, radio de 8px y sin padding) más 8 combinaciones de padding: 12 (GuardMobile:232, Wall `--space-3`), 16 (Analytics y Admin, `--space-4`), 12×14 (Detail:769), 12×16 (Detail:784), 14×20 (KpiStrip:68), 14/14/12 (Console:737), 16×18 (ContextPanel:170), 16×20 (Detail:810, 891, 903; TiveLivePanel:123) | Radio de 8px en todas salvo Detail `.card` y `.ubic-card`, que usan **6px**. `.card` se llama igual en Detail y GuardMobile y se ve distinta | `.panel` con modificador de padding (ver §3.3) |
| **Encabezado de sección** | 15px/600 en 8 sitios (ContextPanel:231, TiveLivePanel:130, Console:745, Detail:817, 828, 898, 911, GuidedCloseDialog:250) · `--type-section` 18/24 en 4 · 18/24 literal en GuidedCloseDialog:245 · 16px en Admin:336 y Wall:135 · 22/28 en Detail:675 y GuardMobile:231 | 5 tamaños para el mismo rol. Además, los envoltorios `.queue-head`, `.duo-head`, `.admin-header` y `.an-head` repiten el mismo flex | `SectionHeader` con snippets `meta` y `actions` |
| **Tabla y lista de pares clave/valor** | `th` y `td` globales (`app.css:115-128`: th 12px con 8/12, td 13px con 10/12) superpuestos a `.adaptive-table` (`app.css:530-552`) · `dl` en `.live-dl` (TiveLivePanel:149), `.recon-dl` (Admin:345) y `.summary dl` (Wall:144) · `.field` y `.field-label` duplicados en Console:1001-1009 y GuardMobile:242-244 | Dos sistemas de tabla superpuestos y 4 listas clave/valor distintas | `.adaptive-table` como única tabla; componente o clase `KeyValue` |
| **Diálogo** | `.session-dialog` (`app.css:554-563`: 27.5rem, padding `--space-4`, fondo `rgb(16 23 26/60%)`) · GuidedCloseDialog:242-243 (48rem, padding `clamp(.9rem,3vw,1.5rem)`, fondo `rgb(0 0 0/.58)`, borde `--line2`) | Distinto ancho, padding, fondo y borde | `Dialog` con `size` |
| **Aviso con barra lateral** | AudioNotice:40 (4px), GuidedCloseDialog:262 (.25rem), GuardMobile:233 (4px), Wall:160 (**3px**) · cajas con fondo de estado: Login:82-84, Admin:339 | 3px frente a 4px | `Notice` con `tone` |
| **Vacío y texto secundario** | `.log-empty` (AudioLogView:61), `.an-kpi-nodata` (Analytics:285), `.panel.placeholder` (Console:625, sin regla propia), `.hint` (Wall:142), `.live-hint` (TiveLivePanel:144). El par `color: var(--muted)` + tamaño pequeño aparece en **34 reglas**: 16 con 13px, 13 con 12px, 2 con 11px, 2 con .8125rem y 1 con 10px | Sin patrón común | Utilidad `.text-meta` y componente `EmptyState` |
| **Ocultación visual** | `.sr` (`app.css:148`, 9 usos), `sr-only` de Tailwind (GuardMobile:178), `thead` con `clip-path` (`app.css:539`), `.skip-content` (`app.css:455`) | 3 implementaciones | Una sola: `sr-only` |
| **Movimiento reducido** | 10 bloques `@media (prefers-reduced-motion)`, 7 de ellos con `transition: none` | | Una regla global a partir de los tokens `--motion-*` |

### 1.7 Tailwind frente a CSS con scope

**Medido**

- `@import "tailwindcss"` en `app.css:1`. En `src/` no hay ningún `@theme`, `@apply`, `@layer`, `@utility`, `@custom-variant`, `@reference` ni `@source` (grep).
- Utilidades de Tailwind en plantillas: 1 (`sr-only`). Tampoco hay utilidades con valores arbitrarios (`[...]`) ni variantes (`md:`, `dark:`). Así que **no conviven Tailwind y CSS con scope en el mismo elemento**: no hay contradicciones directas.
- Ninguna clase propia choca con el nombre de una utilidad estática de Tailwind (se cruzaron las 228 clases propias con la lista de utilidades estáticas).
- El aspecto aprobado **depende de Preflight**. Las pestañas de Detail, sin padding porque Preflight lo pone a 0 en `button`, y los títulos que fijan su tamaño a mano porque Preflight hereda el de `h1`–`h6`, son evidencia de ello. Aun así se repiten a mano 64 márgenes 0, 35 paddings 0 y unos 10 `list-style: none`.

**Según la documentación de Tailwind v4 (no verificado sin compilar)**

- Preflight vive en `@layer base`. Todo el CSS del proyecto (`app.css` y los `<style>` de Svelte) está fuera de capas y **siempre gana a cualquier capa, sea cual sea la especificidad**. Si se empiezan a usar utilidades (`@layer utilities`) sobre elementos que ya tienen la misma propiedad en `<style>`, la utilidad perderá sin avisar. Es el principal riesgo de mezclar ambos enfoques.
- Por defecto Tailwind v4 solo emite las variables de `@theme` que se usan. Una variable movida a `@theme` que solo se lee desde un `<style>` de Svelte podría no emitirse; `@theme static` fuerza la emisión. Riesgo R2.
- Usar `@apply`, `--theme()` o `@variant` dentro de un `<style>` de Svelte exige `@reference "…/app.css"` en cada bloque.
- Tailwind también escanea las palabras de los `.ts` y de los tests y genera utilidades como `hidden` o `block` si aparecen. Es peso sin efecto, porque ninguna clase propia choca con ellas, pero no se pudo medir sin compilar.

**¿Se pueden conectar los tokens a `@theme` sin cambiar el aspecto?** Sí (opinión respaldada por la documentación):

- Colores: `@theme inline { --color-panel: var(--panel); … }`. Con `inline`, las utilidades referencian `var(--panel)` directamente, así que siguen el `data-theme`. No cambia ninguna regla existente.
- Espaciado: el `--spacing: 0.25rem` por defecto de Tailwind da `p-1`=4, `p-2`=8, `p-3`=12, `p-4`=16, `p-6`=24, `p-8`=32 y `p-10`=40, **la misma escala que `--space-*`**, incluso con la misma numeración. El riesgo es que también habilita `p-1.5`, `p-2.5`, `p-3.5` y `p-5`, justo los valores fuera de escala que hay hoy; hace falta una regla que los prohíba.
- Radios, tipo, fuentes y breakpoints entran en los espacios de nombres `--radius-*`, `--text-*` (con `--text-*--line-height`), `--font-*` y `--breakpoint-*`. Definir `--font-mono` cambia la mono por defecto que Preflight aplica a `code`, `kbd`, `samp` y `pre`. Medido: no hay `code`, `pre` ni `samp`, y `kbd` (7 usos) ya declara su fuente en `app.css:315`, así que el impacto esperado es nulo, pero hay que confirmarlo en la Fase 1.
- El tema funciona con `[data-theme]` en `<html>`, no con `.dark`. Con tokens semánticos que cambian por tema, la variante `dark:` sobra. Recomendación: no definirla.

### 1.8 Prácticas de Svelte 5 que afectan a los estilos

Medido con grep sobre los `.svelte`. Svelte 5.60.2 admite `class={[…]}` (desde 5.16) y `{@attach}` (desde 5.29).

| Práctica | Medido | Opinión |
|---|---|---|
| Runes y API moderna | `$props()` en 15 archivos; 0 `export let`, 0 `on:`, 0 `<slot>`, 0 `<svelte:component>` | Bien |
| Componentes base visuales | **0**. Los 9 de `components/` son widgets de dominio | Es la causa de fondo de §1.6 |
| Props de variante | `room` (OpenAlertsMap:10 → `class:room`), `presentation` (Console:25 → `.single-pane`), `tone` derivado (WebhookIndicator:20) | Buen patrón; generalizarlo |
| Composición desde el padre | Ningún componente acepta `class` ni `...rest`. En su lugar, `app.css` estiliza el interior de los componentes: `:is(.shell-bar, .wall-status) .wh-pill span…` (`app.css:590-591`), `.kpi-valor` (`app.css:328` y KpiStrip:127), `.q-row` (`app.css:265` y Console:957), `.chip`, `.back-btn`… Medido: **10 clases** están definidas en `app.css` y además en un componente, y otras 9 se repiten entre componentes (`.card`, `.cards`, `.field`, `.field-label`, `.tl-dot`, `.unattended`, `.kpi-nota`, `.mono` en 4 archivos) | La skill recomienda propiedades CSS personalizadas (`<WebhookIndicator --wh-wrap="wrap">`) o una prop `density`/`layout` |
| Clases dinámicas | `class:` 19 veces; `class={[…]}` u objeto 0; template strings 12, por ejemplo `` `sev sev-${x.toUpperCase()}` `` ×4 | Pasar a la forma clsx (`class={['sev', …]}`) y meter la severidad en un componente |
| Estilos en línea | 4 líneas con `style={…}` de string: anchos de barras (Analytics:187 y 208 ×3, Detail:529) y color (WebhookIndicator:31 `background: var(--ok)`). La directiva `style:` no se usa | `style:width={…}` o `style:--pct`; el color, mejor por clase o por `data-tone` |
| `:global` | 5 usos: ContextPanel:289 y 309 (`.pin-pulse` de Leaflet), Wall:169 (teselas de Leaflet), GuardMobile:248-249 (reglas muertas) | Reservarlo para librerías de terceros |
| Snippets | 2, ambos en App (`globalNav` :223, `history` :366), y bien usados | Usarlos para `actions` y `meta` en `SectionHeader` |
| Acciones | `use:showSessionDialog` (App:331) | `{@attach}` cuando exista `Dialog` |
| Selectores atados al texto visible | **53 declaraciones** con `[aria-label='…']` sobre 6 textos: `Vistas` 24, `Avisos de la consulta` 10, `Resumen del turno` 9, `Analítica` 4, `Detalle de la incidencia` 4, `Guardia móvil` 2 | Cambiar el texto rompe el estilo; usar clase o `data-*` |
| Lectores de tokens en JS | `getComputedStyle` en OpenAlertsMap:29, Detail:362 y Analytics:84. Solo Analytics redibuja al cambiar `data-theme` (MutationObserver, :103). Detail:388-389 y los pines de OpenAlertsMap:35-40 leen una vez | Inferencia por lectura de código, no comprobada en el navegador: tras cambiar de tema con el detalle o el mapa abiertos, ejes y pines conservan los colores del tema anterior |

---

## 2. Hallazgos

Prioridades (opinión): **P0** bloquea #21 si no se resuelve antes; **P1** alto impacto en mantenibilidad o en consistencia visible; **P2** medio; **P3** bajo. La evidencia está medida (método en §0); la recomendación es opinión. Las referencias UI-xx remiten a `04_revision_codex.md`.

| ID | P | Hallazgo | Evidencia | Recomendación |
|---|---|---|---|---|
| D-01 | **P0** | **No hay regresión visual automática.** Las capturas se escriben y no se comparan, así que un refactor de CSS "sin cambio de aspecto" no tiene red | 0 usos de `toHaveScreenshot` en `apps/web/tests`. 18 llamadas a `page.screenshot({ path })` en 5 specs, por ejemplo `tests/ui-redesign-a.spec.ts:124`, que genera las 136 de `ui-redesign/` en un bucle. 158 PNG versionados (136 en `ui-redesign/`). Lo único que se verifica es desbordamiento, axe y 3 `toHaveCSS` | Fase 0: comparar estilos computados y píxeles antes de tocar CSS |
| D-02 | **P1** | **Un test depende del texto de las reglas CSS.** Al tokenizar `.chip`, `.sev` o `.kpi-valor`, o al moverlas a `@layer`, falla aunque el aspecto no cambie | `tests/ui-theme.spec.ts:72-90`: recorre `sheet.cssRules` del nivel superior y comprueba que `cssText` contenga `border-radius: 6px`, `4px`, `26px` e `IBM Plex Mono` | Reescribirlo con `getComputedStyle` sobre elementos (Fase 0) |
| D-03 | **P1** | **Dos generaciones de CSS.** Los tokens de escala solo se usan en 5 archivos | 102 usos de tokens de escala en componentes, todos en Admin, Analytics, Wall, Login y AuditLogView. 11 componentes no tienen ninguno (§1.1) y acumulan 179 de los 193 literales de espaciado. Coincide con UI-15 | Fase 2: adoptar los tokens archivo por archivo, empezando por Console y Detail |
| D-04 | **P1** | **Escala tipográfica fragmentada** | 14 tamaños distintos, 41 de 105 declaraciones fuera de la escala de #20 y 4 de los 8 tokens de tipo sin uso. Las cifras destacadas usan 26, 28, 32 y 40. Los títulos de tarjeta usan 15px (8 veces), que no existe en #20. El formato `tamaño/interlínea` obliga a usar `font:` y a repetir la familia 12 veces (§1.4) | Tokens con tamaño e interlínea separados (`--text-*` y `--text-*--line-height`); los valores fuera de escala, primero como tokens de transición y después a consolidar (Fase 4) |
| D-05 | **P1** | **No hay un botón base: 18 reglas** con bordes, paddings, tamaños y estados distintos | §1.6, filas de botón secundario y primario. `.ghost` usa `--line`, con 1.43:1 en claro y 1.70:1 en oscuro, por debajo del 3:1 que #20 pide para límites funcionales; los demás secundarios usan `--line2` (≥4.7:1). Las pestañas de sensor no tienen padding (captura de 1920 en oscuro). Coincide con UI-16 | Componente `Button` (§3.3); decidir el color del borde secundario (pregunta 5) |
| D-06 | **P1** | **"Seleccionado" se ve de 6 maneras y el hover desaparece en claro** | 9 reglas y 6 tratamientos (§1.6). La regla de `app.css:485-487` no tiene efecto en la pestaña activa de Guardia (píxel muestreado `#202d31`/`#e8efed` = `--panel2`). En claro, `--hover` = `--panel2` (`app.css:36-37`), así que `.chip` y `.queue-search` no cambian al pasar el puntero. La fila de la cola nunca coincide con su selector (UI-06) | Un tratamiento para seleccionar en un grupo y otro para navegación; un `--hover` claro distinto de `--panel2` (cambio visual: Fase 4) |
| D-07 | P2 | **Espaciado fuera de escala** | 90 literales fuera de 4/8/12/16/24/32/40. Los más repetidos son 6px (19), 10px (14), 14px (10) y 20px (7), con equivalentes en rem de .35 a .7 (§1.4) | Fase 2 tokeniza los valores que ya están en la escala; Fase 4 agrupa los demás con aprobación |
| D-08 | P2 | **La severidad tiene 3 apariencias y 4 formas de codificarse** | `.sev` con relleno, `.severity` de Guardia con contorno y sin fondo, y texto plano en el muro. Clases en MAYÚSCULAS generadas en 5 sitios, `data-severity` en minúsculas en 3, `data-tone` y clases propias por componente (§1.5) | `SeverityBadge` con `appearance` para conservar las 3 apariencias sin cambio visual; una sola convención, `data-severity` en minúsculas |
| D-09 | P2 | **Colores fuera de token** | 19 fallbacks que nunca se aplican y vienen de la paleta anterior (13 en CSS y 6 en TS); 2 reglas muertas en GuardMobile:248-249. Vivos: `#2563eb` (Detail:411, 3.14:1 sobre el panel oscuro y ajeno al tema) y 2 fondos de diálogo en `rgb()` (§1.5) | Fase 1: borrar los fallbacks y las reglas muertas (sin cambio visual) y tokenizar `--chart-series` y `--backdrop` con sus valores actuales. Unificarlos, en Fase 4 |
| D-10 | P2 | **Tokens sin uso o redundantes y movimiento desconectado** | 9 tokens sin uso y 6 valores repetidos (§1.3). `--motion-hover` vale 150ms, pero los componentes usan 120ms (18 veces) y 90ms (6). Hay 10 bloques de movimiento reducido | Eliminar `--road` y `--road2`; conectar `--motion-*` y dejar una sola regla de movimiento reducido |
| D-11 | P2 | **Console no usa el contenedor común: los márgenes no se alinean con el shell** | Console:658-720 redefine `max-width: 1840px` (:662) y sus márgenes por ancho. A 1920px, el logo del shell está en x≈40 y la franja de KPI en x≈80 (`monitoreo-detalle-1920x1080-dark.png`). A 390px, el detalle de una columna queda al ras, sin margen (`monitoreo-detalle-390x844-dark.png`, `.single-pane .console { padding: 0 }` en Console:721-722). Coincide con UI-10 y UI-15. El muro sí está alineado (`--shell-width`) | Que todas las páginas usen `--shell-width` y `--shell-gutter` (Fase 4, con cambio visual; coordinarlo con UI-04 y UI-10) |
| D-12 | P2 | **Tailwind solo aporta Preflight y una utilidad**, y no hay `@theme` | §1.7: 1 utilidad, 0 directivas. `.sr` propia (9 usos) duplica `sr-only` (1); 3 implementaciones de ocultación visual | Decidir el papel de Tailwind (pregunta 2). Propuesta: Preflight + puente `@theme` + `sr-only`, sin utility-first |
| D-13 | P2 | **CSS global que estiliza el interior de componentes y clases homónimas con significados distintos** | 10 clases definidas en `app.css` y en un componente (`wh-pill`, `wh-dot`, `kpi-valor`, `q-row`, `chip`, `back-btn`, `an-controls`, `admin-main`, `login-page`, `wall-status`). `.card` en Detail (radio 6, fondo `--panel2`) frente a GuardMobile (radio 8, fondo `--panel`). `th` y `td` globales sobre `.adaptive-table` | Mover cada regla a su componente o exponer propiedades personalizadas; prefijar o eliminar las clases homónimas |
| D-14 | P2 | **Selectores atados a textos visibles** | 53 declaraciones con `[aria-label='…']` (§1.8). Cambiar "Vistas" deja sin estilo la navegación (24 declaraciones) | Sustituirlos por clases o `data-*` en la Fase 3 |
| D-15 | P2 | **Paneles y tarjetas sin geometría común** | 8 combinaciones de padding; las tarjetas de Detail usan radio de 6px frente a los 8px de #20 para paneles (§1.6) | `.panel` con `--panel-pad` (§3.3); unificar en la Fase 4 |
| D-16 | P2 | **Dos diálogos distintos** | Ancho, padding, fondo y borde diferentes (`app.css:554-563` frente a GuidedCloseDialog:242-243) | Componente `Dialog` con `size` |
| D-17 | P3 | **Breakpoints atípicos** | 6 bloques fuera de los cortes canónicos: 480 en 3 grafías (TiveLivePanel:185, GuidedCloseDialog:271, GuardMobile:266), 900 (Detail:804), 1200 (Analytics:319) y 1400 (Detail:763) | Usar solo 390, 768, 1024, 1280, 1440 y 1920, con `X−0.02px` como límite superior |
| D-18 | P3 | **Tipografía en px** pese a que #20 pide tamaños relativos | 84 de 93 `font-size` en px; interlíneas mezcladas en px, rem y sin unidad | Pasar a rem en la Fase 2: con raíz de 16px el resultado es idéntico píxel a píxel |
| D-19 | P3 | **Svelte: sin componentes base ni composición** | §1.8: sin prop `class` ni `...rest`, 19 `class:`, 12 template strings, 4 `style={…}` de string, 1 `use:`. Lectores de tokens en JS que no reaccionan al cambio de tema (inferencia) | Componentes base con `class` y `...rest`, clsx, `style:` y un helper compartido `themeColor()` que reaccione a `data-theme` |
| D-20 | P3 | **z-index sin escala y Leaflet sin aislar en ContextPanel** | 6 valores, uno por uso. OpenAlertsMap:167 aísla Leaflet y ContextPanel:176-183 no. Hipótesis no comprobada en el navegador: los paneles de Leaflet (z 400–1000 según `leaflet.css`) podrían quedar por encima del menú de audio y sitio (z 50) | Tokens `--z-*` e `isolation: isolate` en todo contenedor de Leaflet |
| D-21 | P3 | **Pesos fuera de #20** | Plex Sans 700 cargado (`main.ts:4`) y usado una vez (`app.css:166`); Plex Mono 500 cargado (`main.ts:6`), con uso no medido | Usar 600 en el logo y dejar de cargar 700 (cambio visual mínimo: Fase 4) |
| D-22 | P3 | **Vacíos y texto secundario sin patrón** | 5 variantes de vacío y 34 reglas con "atenuado + tamaño pequeño" (§1.6) | Utilidad `.text-meta` y componente `EmptyState` |

---

## 3. Arquitectura objetivo

Todo este apartado es propuesta (opinión). Los fragmentos son ilustrativos, no código para pegar.

### 3.1 Capas de tokens

```
Primitivos (paleta cruda de #20, por tono y paso)    → solo se usan en app.css
  └─ Semánticos por tema (los nombres actuales)      → los usan los <style> y el JS
       └─ Puente @theme (alias de Tailwind)          → utilidades opcionales
            └─ Tokens de componente (--panel-pad…)   → dentro de cada componente base
```

- **Conservar los nombres semánticos actuales** (`--panel`, `--muted`, `--crit`…). Tienen 308 usos, los tests comprueban valores calculados y 4 lecturas desde JS dependen de esos nombres. Renombrar a `--color-*` solo añadiría ruido; los nombres de Tailwind se resuelven como alias.
- Los **primitivos** sirven para quitar los 6 valores repetidos y para nombrar el fondo de los diálogos, que hoy no tiene token. Ningún componente los referencia directamente.
- Las escalas que no son de color (espaciado, radio, tipo, movimiento, z) se definen una sola vez en `:root`, que siempre se emite. `@theme` solo apunta a ellas, para evitar el riesgo R2.

```css
/* app.css — fragmento ilustrativo */
@import "tailwindcss";

:root {                                   /* 1. Primitivos (#20) */
  --p-ink-950: #10171a; --p-ink-900: #182226; --p-ink-850: #202d31;
  --p-ink-700: #38484b; --p-ink-500: #7e9497; --p-ink-050: #f0f4f3;
  --p-teal-300: #73dbc4; --p-teal-800: #005f52; /* … */
}
:root, [data-theme="dark"] {              /* 2. Semánticos: mismos nombres */
  --bg: var(--p-ink-950); --panel: var(--p-ink-900); --panel2: var(--p-ink-850);
  --line: var(--p-ink-700); --line2: var(--p-ink-500); --accent: var(--p-teal-300);
  --backdrop: rgb(16 23 26 / 60%);        /* hoy suelto en app.css:555 */
  --chart-series: #2563eb;                /* hoy suelto en Detail:411; decidir en Fase 4 */
}
:root {                                   /* escalas: siempre emitidas */
  --text-label: 0.8125rem; --text-label--line-height: 1.125rem;
  --text-card-title: 0.9375rem;           /* 15px: token de transición (D-04) */
  --font-sans: "IBM Plex Sans", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;
  --motion-hover: 120ms; --z-dropdown: 50;
}
@theme inline {                           /* 3. Puente: sin valores nuevos */
  --color-bg: var(--bg); --color-panel: var(--panel); --color-panel-2: var(--panel2);
  --color-muted: var(--muted); --color-accent: var(--accent);
  --color-crit: var(--crit); --color-crit-bg: var(--crit-bg); /* … */
  --radius-label: 4px; --radius-control: 6px; --radius-panel: 8px;
  --breakpoint-*: initial;
  --breakpoint-xs: 24.375rem; --breakpoint-md: 48rem; --breakpoint-lg: 64rem;
  --breakpoint-xl: 80rem; --breakpoint-2xl: 90rem; --breakpoint-wall: 120rem;
}
```

### 3.2 Escalas objetivo

| Escala | Objetivo | Paso desde hoy |
|---|---|---|
| Tipo | Roles de #20: label 13/18, ui 14/20, reading 16/24, section 18/24, title 24/32, title-wide 28/36, kpi 28/32, wall-kpi 40/44. Nuevos, a aprobar: `micro` 11/16 para etiquetas en mayúsculas y `display` 32/40 para el reloj y las cifras del detalle | Fase 1: tokens para todos los valores actuales, incluidos 12, 15, 22 y 26 como tokens de transición. Fase 4: agruparlos (pregunta 3) |
| Espaciado | 4, 8, 12, 16, 24, 32, 40 (`--space-*` = `--spacing` × n). En px solo 1px y 2px para filetes | Fase 2: 103 literales que ya están en la escala pasan a token. Fase 4: los 90 fuera de escala |
| Radio | label 4, control 6, panel 8; círculo 50% | Fase 2: 32 literales a token. Fase 4: 2px y 3px → 4; píldora de 999px → 6 (pregunta 3) |
| Borde | `--line` solo como divisor; `--line2` para cualquier límite de control | Fase 4: `.ghost` y `.chip` (D-05) |
| Indicadores | `--indicator: 2px` (barra o anillo de selección y foco), `--notice-bar: 4px` | Fase 4: la barra de 3px pasa a 4 |
| Movimiento | `--motion-hover` 120ms, `--motion-press` 90ms, `--motion-panel` 200ms; una única regla de movimiento reducido | Fase 2 (las transiciones no salen en las capturas) |
| z-index | `--z-map: 0`, `--z-map-overlay: 1`, `--z-bottom-nav: 10`, `--z-dropdown: 50`, `--z-skip: 60`; Leaflet siempre aislado | Fase 2 |
| Breakpoints | 390 · 768 · 1024 · 1280 · 1440 · 1920, con máximos `X−0.02px`. En `<style>`, media queries literales con esos valores (las variables CSS no funcionan dentro de `@media`); un lint impide otros | Fase 4: los 6 bloques atípicos |
| Contenedor | Todas las páginas usan `--shell-width` y `--shell-gutter` | Fase 4: Console y el detalle de una columna |

### 3.3 Componentes base (`components/ui/`)

| Pieza | API (Svelte 5) | Reemplaza | Notas |
|---|---|---|---|
| `Button.svelte` | `variant: 'primary' \| 'secondary' \| 'quiet' \| 'link'`, `size: 'touch' \| 'compact'`, `pressed?: boolean`, `href?` (si lo hay, renderiza `<a>`), `class`, `...rest`, `children` | 18 reglas de botón, `.linklike`, `.chip`, `.pill` y los botones de periodo y de pestaña | Incluye foco, deshabilitado, pulsación, área táctil y un único estado seleccionado (`aria-pressed`) |
| `SeverityBadge.svelte` | `severity: AlertSeverity`, `appearance: 'filled' \| 'outline' \| 'text'` | `.sev` (4 plantillas), `.severity` de Guardia y el texto de severidad del muro | Emite `data-severity` en minúsculas y la etiqueta con `severityLabel()`; elimina los `toUpperCase()` de las plantillas |
| `Tag.svelte` | `tone: 'neutral' \| 'ok' \| 'dashed'` | `.tag-sim`, `.tag-cond` y las etiquetas del mapa | |
| `StatusDot.svelte` | `tone`, `size: 6 \| 8` | `.tl-dot` ×2, `.wh-dot`, `.ev-dot-*` y los puntos de leyenda | |
| `SectionHeader.svelte` | `title`, `level`, `meta?: Snippet`, `actions?: Snippet` | 8 encabezados de 15px y los envoltorios `.queue-head`, `.duo-head`, `.admin-header` y `.an-head` | |
| `Dialog.svelte` | `size: 'sm' \| 'lg'`, `open`, `onclose`, `children`, `footer?: Snippet` | `.session-dialog` y el `dialog` del cierre guiado | `<dialog>` nativo con `{@attach}` para `showModal()`, fondo `--backdrop` y retorno del foco |
| `Notice.svelte` | `tone: 'crit' \| 'rel' \| 'ok' \| 'neutral'`, `bar?: boolean` | `.notice-*` de Login, `.admin-note-warn`, AudioNotice, `.note` y `.failure`, `.warning` | |
| `EmptyState.svelte` | `message`, `action?: Snippet` | `.log-empty`, `.an-kpi-nodata`, `.placeholder`, `.hint` y `.live-hint` | |
| `KeyValue.svelte` | `items` o `children`, `labelWidth?` | `.live-dl`, `.recon-dl` y `.field`/`.field-label` (×2) | |
| **Clases CSS, no componentes** | `.panel` (más `--panel-pad: sm\|md\|lg` mediante propiedad personalizada), `.adaptive-table`, `.text-meta`, `.mono`, `sr-only` | Paneles, tablas, texto secundario, ocultación visual | Son estilos puros sin comportamiento. `.panel` está fijado por `ui-theme.spec.ts` y se conserva el nombre |

Ejemplo ilustrativo del patrón (variante + clsx + `class` y `rest` + snippet):

```svelte
<!-- components/ui/SeverityBadge.svelte — ilustrativo -->
<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { severityLabel, type AlertSeverity } from '../../lib/types';
  type Props = HTMLAttributes<HTMLSpanElement> & {
    severity: AlertSeverity;
    appearance?: 'filled' | 'outline' | 'text';
  };
  let { severity, appearance = 'filled', class: className, ...rest }: Props = $props();
</script>

<span {...rest} class={['sev', `sev--${appearance}`, className]} data-severity={severity}>
  {severityLabel(severity)}
</span>

<style>
  .sev { display: inline-flex; align-items: center; gap: var(--space-1);
         border-radius: var(--radius-label); font: 600 var(--text-micro)/1 var(--font-sans); }
  .sev[data-severity='critica'] { color: var(--crit); --sev-bg: var(--crit-bg); }
  .sev--filled  { background: var(--sev-bg); padding: 3px var(--space-2); }
  .sev--outline { border: 1px solid var(--line2); padding: 3px var(--space-2); }
</style>
```

### 3.4 Qué va en Tailwind y qué en `<style>`

| Caso | Dónde | Motivo |
|---|---|---|
| Valores de color, tipo, espaciado, radio, movimiento y z | Solo en `app.css` (primitivos y semánticos); nunca hex ni px de escala en un componente | Una única fuente |
| Estilo interno de un componente, sus estados y su reflujo | `<style>` con `var(--…)` | Es el modo de trabajo que ya existe (1,424 declaraciones) y el scope de Svelte evita fugas |
| Patrones compartidos | Componente en `components/ui/` o clase global documentada (§3.3) | Evita las 18 reglas de botón |
| Personalizar un hijo desde el padre | Propiedad personalizada (`<X --x-gap="…">`) o prop de variante; nunca un selector global hacia el interior del hijo | Recomendación de `svelte-core-bestpractices` |
| Utilidades de Tailwind | Solo `sr-only` y, opcionalmente, composición puntual (flex, grid, gap) en un envoltorio **sin** reglas en `<style>` para esa misma propiedad | Por las capas: el CSS sin capa gana a las utilidades (R3) |
| Prohibido | `dark:`, `@apply` dentro de componentes, valores arbitrarios `[…]`, selectores por `aria-label` y `:global` salvo para Leaflet o uPlot | Evita contradicciones y acoplamiento al texto |

---

## 4. Plan por fases para #21 `design-system`

Principio (opinión): **las fases 0–3 no cambian ni un píxel; la Fase 4 sí, por lotes pequeños y cada uno con aprobación humana.** Así el refactor se separa de las decisiones de diseño, y el humano solo revisa capturas cuando de verdad cambian.

| Fase | Objetivo | Alcance | Cambio visual | Criterio de salida | Tamaño |
|---|---|---|---|---|---|
| **0. Red de seguridad** | Poder demostrar que el aspecto no cambia | (a) Huella de estilos computados: un spec recorre los estados de `ui-redesign-a.spec.ts` (6 anchos × 2 temas), vuelca `getComputedStyle` de una lista cerrada de propiedades de cada elemento visible y lo compara con una referencia guardada en JSON. (b) Comparar los PNG con su referencia: comprobar antes que dos ejecuciones dan bytes idénticos y, si es así, usar `toHaveScreenshot` con `maxDiffPixels: 0` o un script que compare con HEAD. (c) Reescribir `ui-theme.spec.ts:55-91` con estilos computados. (d) Un script de lint sin dependencias que cuente por archivo hex, px de letra, espaciado fuera de escala, selectores por `aria-label` y media queries atípicas, con las cifras de este informe como línea base: falla si alguna sube | Ninguno | Suite en verde; referencias versionadas; determinismo demostrado | S–M |
| **1. Tokens** | Capas primitivos → semánticos → `@theme` | Primitivos; nombres semánticos sin cambios; `--font-*`; tipo separado en tamaño e interlínea (con alias `--type-*` hasta la Fase 2); tokens para los valores fuera de escala que se usan hoy (transitorios); `--backdrop`, `--chart-series`, `--z-*` y `--motion-*` con sus valores actuales; puente `@theme inline`. Borrar `--road`, `--road2`, los 19 fallbacks muertos, GuardMobile:248-249 y `app.css:485-487` | Ninguno | Diferencia de huella = 0 y de píxeles = 0; el CSS compilado contiene las variables (R2) | S |
| **2. Adopción** | Los `<style>` usan tokens | Por archivo, sustituir los literales que ya valen lo mismo que un token: radios (32), objetivo táctil (31), espaciado en escala (103), familias (16), tamaños en escala, duraciones (26) y z-index. Pasar los px de letra a rem. Los valores fuera de escala quedan listados, sin tocar. Orden: Console → Detail → GuardMobile → ContextPanel → GuidedCloseDialog → el resto. Una regla única de movimiento reducido | Ninguno | Diferencia = 0; los contadores del lint bajan | M |
| **3. Componentes base** | Patrones en `components/ui/` | `Button`, `SeverityBadge`, `Tag`, `StatusDot`, `SectionHeader`, `Dialog`, `Notice`, `EmptyState`, `KeyValue` y `.panel` con padding (§3.3). Migrar patrón a patrón, con variantes que reproducen cada aspecto actual. Cambiar los selectores por `aria-label` por clases. Sacar de `app.css` las reglas que entran en componentes | Ninguno: las variantes conservan el aspecto | Diferencia = 0; los tests que usan clases siguen en verde (`.q-row`, `.new-arrival`, `.wall`, `.kpi`, `.panel`) | M–L |
| **4. Consolidación visual** | Aplicar la escala de #20 de verdad | Lotes independientes: (a) contenedor y márgenes (D-11, junto con UI-04 y UI-10); (b) tipo (15, 26, 22, 11/12, 32); (c) espaciado fuera de escala (90); (d) seleccionado y hover en claro (D-06); (e) bordes de botón secundario y padding de pestañas (D-05); (f) color de la gráfica de Detail; (g) un solo fondo de diálogo; (h) breakpoints atípicos; (i) peso 700 | Sí, por lote | Cada lote en su propio PR con el antes y el después de los PNG afectados y aprobación humana; se actualizan a propósito los tests que fijan valores (R5) | L |
| **5. Reglas** | Que no vuelva a pasar | `docs/design-system.md` o una sección de `docs/conventions.md` con las reglas de §3.4; umbrales del lint a 0 en las categorías ya cerradas | Ninguno | Lint en CI | S |

### 4.1 Estrategia de capturas

- **Lo que hay (medido):** 136 PNG en `ui-redesign/`. Son 9 estados de página a 6 anchos (360, 390, 768, 1024, 1440 y 1920) × 2 temas (108), más 28 de Guardia, cierre guiado, detalle sin ubicación y login. A eso se suman 22 PNG antiguos en `tests/screenshots/`, para 158 versionados. Todos se regeneran sobrescribiendo el archivo.
- **Fases 0–3:** la prueba principal es la huella de estilos computados, que señala el elemento y la propiedad exactos y no depende del suavizado de fuentes. La comparación de PNG es la segunda red. Si ambas dan 0, no hace falta revisión humana de capturas: basta con el informe de diferencias en el PR.
- **Fase 4:** cada lote regenera solo los estados afectados. El PR lista los PNG que cambian (`git diff --stat`) con su antes y después. El humano aprueba y la referencia se actualiza en el mismo PR.
- Hipótesis a validar en la Fase 0: que la misma entrada produce bytes idénticos (reloj, teselas y datos ya están controlados en `ui-redesign-a.spec.ts:46`). Si se cumple, "`git status` limpio en `screenshots/` tras regenerar" ya sirve como comprobación barata.

### 4.2 Riesgos

| ID | Riesgo | Evidencia | Mitigación |
|---|---|---|---|
| R1 | El test que lee el CSSOM falla aunque el aspecto no cambie | `ui-theme.spec.ts:72-90` | Reescribirlo en la Fase 0 |
| R2 | Una variable movida a `@theme` no se emite y los `var()` del `<style>` quedan vacíos (regresión visual) | Documentación de Tailwind v4, no verificado | Las escalas se quedan en `:root`; `@theme` solo hace alias (`inline`) o se usa `static`; revisar el CSS compilado en la Fase 1 |
| R3 | Las utilidades o `@layer components` pierden frente al CSS sin capa | §1.7 | Regla de §3.4: no mezclar en el mismo elemento ni la misma propiedad |
| R4 | El aspecto depende de Preflight | Pestañas sin padding y títulos que heredan tamaño | No quitar `@import "tailwindcss"` ni importar solo una parte |
| R5 | Hay tests que fijan valores | `ui-console.spec.ts:98` (26px), `ops-readonly.spec.ts:87` (`rgb(177, 192, 191)` = `--muted` oscuro), `ui-login.spec.ts:56` (`#ff7d7d`), `ui-redesign-a.spec.ts:157` (44px) | En la Fase 4, actualizarlos a propósito y en el mismo PR que el lote |
| R6 | Hay tests que dependen de nombres de clase | `.q-row`, `.new-arrival` (`prototype-extras-console.spec.ts`), `.wall`, `.kpi` (`ui-redesign-a.spec.ts`), `.panel` (`ui-theme.spec.ts`) | Conservar esos nombres o migrar los tests a roles |
| R7 | El JS lee tokens por su nombre | OpenAlertsMap:36-39, Detail:388-389, Analytics:91-95 | Incluirlos en cualquier renombrado; helper `themeColor()` compartido |
| R8 | Leaflet puede montarse sobre los menús | ContextPanel sin aislar (D-20), hipótesis | `isolation: isolate` en la Fase 2 y comprobarlo con el menú abierto sobre el mapa |
| R9 | Choque con los arreglos pendientes de la revisión Codex | `console-triage-fixes` (#21 en `feature_list.json`: UI-01, UI-02 y UI-06) cambia la selección de `.q-row` (`app.css:276`), Detail y Console. UI-04, UI-10, UI-15 y UI-16 tocan los mismos archivos | Cerrar `console-triage-fixes` **antes** de la Fase 0, para que las referencias de estilos y capturas ya incluyan su cambio visual. El resto de arreglos funcionales, junto con el lote (a) de la Fase 4, para no regenerar capturas dos veces |
| R10 | Alcance excesivo: 17 archivos y 1,424 declaraciones | §1.1 | Una fase por PR y la Fase 2 por archivo; el lint marca el avance |

### 4.3 Requisitos EARS candidatos (borrador para `spec_author`, sin aprobar)

- **R-DS-1 (Fase 0).** CUANDO se ejecute la suite de UI, el sistema DEBERÁ comparar los estilos computados de cada estado de `ui-redesign` (6 anchos × 2 temas) con su referencia versionada, y DEBERÁ fallar si alguna propiedad de la lista cerrada difiere.
- **R-DS-2 (Fase 0).** El test de tokens DEBERÁ verificar radios, tamaño base y la cifra de KPI mediante `getComputedStyle` sobre elementos, no mediante el texto de las reglas CSS.
- **R-DS-3 (Fase 1).** El sistema DEBERÁ definir cada color de tema una sola vez en `app.css`, y NINGÚN archivo `.svelte` ni `.ts` DEBERÁ contener un literal hex, `rgb()` ni nombre de color, salvo tokens declarados para librerías de terceros.
- **R-DS-4 (Fase 1).** El sistema DEBERÁ exponer los tokens semánticos como utilidades de Tailwind (`@theme`) sin alterar ningún estilo computado.
- **R-DS-5 (Fase 2).** SI un valor de espaciado, radio, tamaño de letra o duración coincide con un token, ENTONCES el `<style>` DEBERÁ referenciar el token.
- **R-DS-6 (Fase 3).** El sistema DEBERÁ representar la severidad con un único componente que acepte `critica | relevante | ordinaria` y emita `data-severity` en minúsculas.
- **R-DS-7 (Fase 3).** Todo control interactivo DEBERÁ medir al menos `--touch-target` y mostrar foco con `--focus` a 2px de separación.
- **R-DS-8 (Fase 4).** CUANDO un lote cambie el aspecto, el PR DEBERÁ listar los PNG afectados con su antes y después, y NO DEBERÁ fusionarse sin aprobación humana registrada.
- **R-DS-9 (Fase 5).** CUANDO un cambio aumente alguno de los contadores del lint de diseño, la verificación DEBERÁ fallar.

---

## 5. Preguntas abiertas para el humano

1. **Nombres de token.** ¿Se conservan `--panel`, `--muted`, etc. (308 usos) como capa semántica con alias en `@theme`, o se renombran a `--color-*`? Recomendación: conservarlos.
2. **Papel de Tailwind.** ¿Preflight + puente `@theme` + `sr-only`, o también utilidades de composición? ¿Se descarta pasar a utility-first en #21? Recomendación: descartarlo; 1,424 declaraciones con scope no lo justifican.
3. **Valores casi iguales (cambian el aspecto, Fase 4).** ¿Se aprueba unificar 15px→14 o 16 (títulos de tarjeta), 26→28 (KPI, como fija #20), 22→24, 11/12, el reloj y la cifra del detalle de 32 como `display`, el espaciado de 6/10/14/20, los radios de 2/3px y la píldora de 999px? ¿O alguno se queda como excepción con nombre?
4. **Márgenes.** ¿El desfase de 40px a 1920 y el detalle al ras a 390 se corrigen en #21 (lote 4a) o como arreglo de UI-10/UI-15?
5. **Borde secundario.** ¿Los botones `.ghost` y los chips pasan de `--line` (1.43:1 en claro) a `--line2` (4.74:1), como pide #20 para límites funcionales? Se nota en el header y en los filtros.
6. **Seleccionado y hover.** ¿Un tratamiento para la selección dentro de un grupo (fondo `--selected` + borde de acento) y otro para navegación (fondo + barra)? ¿Se define un `--hover` claro distinto de `--panel2`?
7. **Gráfica de Detail.** ¿`#2563eb` pasa a `--accent`, como en Analytics, o se crea un token de serie por tema?
8. **Severidad en Guardia.** ¿El contorno sin fondo es una variante intencional del móvil o se unifica con `.sev`?
9. **Unidades.** ¿Se aprueba pasar la letra a rem (idéntico a 16px; respeta el tamaño de letra del usuario)?
10. **Fuentes.** ¿Se deja de cargar Plex Sans 700 (1 uso) y se revisa Plex Mono 500?
11. **Comparación de píxeles en CI.** ¿Se acepta mantener referencias de captura por plataforma (fuentes de Linux en CI) o basta con la huella de estilos computados más una revisión manual?
12. **Secuencia con la revisión Codex.** ¿Se confirma este orden (R9): `console-triage-fixes` (#21) → Fases 0–3 del design system → los demás arreglos UI-xx dentro de los lotes de la Fase 4? ¿Qué ID lleva la feature de design system?
