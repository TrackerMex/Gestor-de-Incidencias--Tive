# 01 · Auditoría técnica de la UI (Impeccable `audit`)

- **Alcance:** `apps/web/src` (Svelte 5 + Vite + Tailwind 4), con las 136 capturas de `apps/web/tests/screenshots/ui-redesign/`.
- **Modo:** solo diagnóstico, sin cambios. La app no se levantó.
- **Referencia de diseño:** la UI aprobada tras #20. No hay PRODUCT.md ni DESIGN.md: `impeccable context` devolvió `SCOPED_EXISTING_ALLOWED`, así que la implementación actual hace de autoridad.
- **Fecha:** 2026-12-09 · rama `chore-ui-skills`.
- **Sustitución declarada:** este pase lo hizo un subagente sin canal de preguntas al humano, así que la *Mode* (Operate) y las prioridades se infirieron del brief del `leader`.

## Resumen (5 líneas)

1. Los colores de los tokens son excelentes en ambos temas: todos los pares de texto pedidos superan 4,5:1 y la mayoría 7:1. El problema de color está fuera de los tokens: los pines del mapa en tema oscuro tienen 1,04–1,36:1 sobre las teselas OSM.
2. Hay tres errores de CSS medidos en la consola. La fila seleccionada de la cola no se marca (selector `aria-current="true"` contra `"page"`). La columna de cola queda vacía entre 768 y 1279 px. El detalle en móvil queda pegado al borde.
3. En lectores de pantalla, cada fila de la cola se anuncia solo por su UUID (falla WCAG 2.5.3, nivel A). Además, el indicador del webhook es una región `status` que cambia cada segundo.
4. El CSS mezcla dos generaciones. Muro, Analítica, Admin y Login usan los tokens; Consola, Detalle, ContextPanel, KpiStrip y Guardia no los usan ni una vez y suman unos 370 valores `px` sueltos. Hay 16 tamaños de letra, 13 cortes de viewport y el botón primario está definido unas 13 veces.
5. Hay deriva visible entre pantallas: 4 estilos de severidad, 3 nombres para el mismo tipo de evento («ShipmentStopped», «Envío detenido», «Detención de envío»), «Cerradas» frente a «Resueltas» y «18:00» con segundos falsos frente a «18:42». En el muro, el texto de 13–14 px no se escala para leerse a distancia.

## Puntaje de audit (0–4 por dimensión)

| # | Dimensión | Puntaje | Hallazgo clave |
|---|---|---|---|
| 1 | Accesibilidad | **2** | Nombre accesible de cada fila de la cola = UUID (2.5.3 A). Pines de mapa a 1,04–1,36:1 en oscuro (1.4.11). Región `status` que cambia cada segundo. A favor: contraste de tokens AAA, foco visible global, objetivos de 44 px y pruebas axe. |
| 2 | Rendimiento | **3** | Un solo bundle: Leaflet y uPlot entran estáticos y anulan el `import()` dinámico. Siete pesos de fuente. Sin *thrash* ni animaciones caras. |
| 3 | Theming | **3** | Tokens de color casi completos y con buen contraste. Los pines (OpenAlertsMap) y la gráfica de Detalle no se actualizan al cambiar de tema; la gráfica usa `#2563eb` fijo. En claro, `--hover` es igual a `--panel2`. |
| 4 | Responsive | **2** | Columna vacía de 260–300 px entre 768 y 1279 px con selección. Detalle móvil sin margen lateral. El cromo móvil ocupa cerca del 37 % del alto. Dos barras inferiores distintas. Muro sin escala para distancia. |
| 5 | Integridad de implementación | **2** | Dos generaciones de CSS (con y sin tokens). Selectores muertos que esconden estados (`.q-row[aria-current="true"]`, `.card-valor` que pisa `.age-late`). Cuatro estilos de severidad y tres nombres para un mismo tipo. |
| **Total** | | **12/20** | **Aceptable: requiere trabajo significativo** |

### Veredicto de integridad de implementación

**Pasa con reservas.** El sistema es propio del producto y coherente en intención. Tiene una consola de operaciones con IBM Plex Sans/Mono, una paleta de severidades con buen contraste, dos temas completos, objetivos de 44 px y estados de carga, error y vacío por panel. No hay rasgos de plantilla genérica. El problema es de ejecución: los tokens de #20 solo se adoptaron en las pantallas secundarias. Las dos pantallas más usadas (Consola y Detalle, 773 líneas de CSS) siguen con valores sueltos, y ahí aparecen los errores medidos (A-02, A-03, A-04, A-10, A-19).

## Contraste real de los tokens (`apps/web/src/app.css`)

Cálculo WCAG 2.x de luminancia relativa con un script de una sola vez (`/tmp/claude-1000/s/880479300233/scratchpad/contrast.py`, sin cambios en el repo). Umbrales: texto 4,5:1 (AA) y 7:1 (AAA); no texto 3:1 (1.4.11).

### Texto

| Par (texto / fondo) | Oscuro | Veredicto | Claro | Veredicto |
|---|---|---|---|---|
| `--text` / `--bg` | 16,33 | AAA | 14,74 | AAA |
| `--text` / `--panel` | 14,62 | AAA | 16,17 | AAA |
| `--text` / `--panel2` | 12,79 | AAA | 13,86 | AAA |
| `--text` / `--selected` | 10,05 | AAA | 14,05 | AAA |
| `--muted` / `--bg` | 9,63 | AAA | 7,20 | AAA |
| `--muted` / `--panel` | 8,61 | AAA | 7,90 | AAA |
| `--muted` / `--panel2` | 7,54 | AAA | 6,77 | AA |
| `--muted` / `--hover` | 6,85 | AA | 6,77 | AA |
| `--accent` / `--bg` | 10,92 | AAA | 6,94 | AA |
| `--accent` / `--panel` | 9,77 | AAA | 7,61 | AAA |
| `--on-accent` / `--accent` | 10,92 | AAA | 7,61 | AAA |
| `--crit` / `--crit-bg` | 8,64 | AAA | 8,21 | AAA |
| `--crit` / `--bg` · `--panel` | 10,73 · 9,60 | AAA | 8,82 · 9,68 | AAA |
| `--rel` / `--rel-bg` | 9,58 | AAA | 7,48 | AAA |
| `--rel` / `--bg` · `--panel` | 12,89 · 11,54 | AAA | 7,69 · 8,44 | AAA |
| `--ord` / `--ord-bg` | 9,20 | AAA | 6,88 | AA |
| `--ord` / `--bg` · `--panel` | 13,03 · 11,66 | AAA | 7,21 · 7,90 | AAA |
| `--ok` / `--ok-bg` | 8,68 | AAA | 7,29 | AAA |
| `--ok` / `--bg` · `--panel` | 13,89 · 12,43 | AAA | 7,36 · 8,07 | AAA |

### No texto y casos fuera de los tokens

| Par | Oscuro | Claro | Veredicto |
|---|---|---|---|
| `--line` / `--bg` · `--panel` (divisores, borde de `.chip` y `.ghost`) | 1,89 · 1,70 | 1,31 · 1,43 | < 3:1. Válido para divisores decorativos; débil como único borde de botón (`.ghost`, `.chip`) |
| `--line2` / `--panel` · `--panel2` (borde de inputs) | 5,07 · 4,44 | 4,74 · 4,07 | Cumple 3:1 |
| `--accent` / `--hover` (anillo de foco sobre fila) | 7,77 | 6,52 | Cumple |
| `--crit-bg`, `--rel-bg`, `--ord-bg`, `--ok-bg` / `--panel` | 1,11–1,43 | 1,11–1,18 | El tinte no distingue por sí solo; lo hace el texto (válido) |
| Pin crítico (`--crit`, relleno 0,8) sobre tesela OSM `#f2efe9` / prueba `#dfe6dc` | **1,36 / 1,26** | 5,43 / 5,08 | **Falla 1.4.11 en oscuro** |
| Pin relevante (`--rel`) sobre OSM / prueba | **1,18 / 1,08** | 4,56 / 4,25 | **Falla en oscuro** |
| Pin ordinario (`--ord`) sobre OSM / prueba | **1,17 / 1,08** | 4,38 / 4,06 | **Falla en oscuro** |
| Línea de la gráfica de Detalle `#2563eb` (fija) / `--panel` | 3,14 | 5,17 | Cumple por poco en oscuro; no es un token |
| `--hover` frente a `--panel2` (feedback de *hover*) | 1,10 | **1,00 (mismo hex)** | En claro no hay *hover* sobre controles `panel2` |

Hechos complementarios:

- **Daltonismo (Machado 2009, ΔE76):** en oscuro, crítica frente a ordinaria baja de 53 a 14 (deuteranopía) y a 12 (protanopía). Se distinguen, pero con poco margen. Lo compensan el texto y los tamaños distintos de pin (radio 10/8/6 en `OpenAlertsMap.svelte:36-38`).
- **Familia verde:** `--ord`, `--accent` y `--ok` son casi iguales en luminancia: 1,19/1,07 en oscuro y 1,04/1,02 en claro. Ordinaria, acción primaria y «en progreso/ok» comparten matiz (hecho medido; que confunda es opinión).

## Hallazgos

Columna **Base**: *Código* = verificado en la fuente; *Captura* = visible en PNG; *Medido* = cifra calculada; *Opinión* = juicio de diseño.

| ID | Prio | Dimensión | Hallazgo | Evidencia | Base | Recomendación |
|---|---|---|---|---|---|---|
| A-01 | P1 | Accesibilidad | Cada fila de la cola expone como nombre accesible solo el UUID (`aria-label={item.id}`). Severidad, tipo, rastreador y antigüedad no llegan al lector de pantalla, y el control por voz no puede usar el texto visible. Falla WCAG 2.5.3 (A) y 2.4.4. Además hay un `<span class="sr">` con el UUID duplicado. | `Console.svelte:577-608` (línea 580) | Código | Quitar el `aria-label` y dejar que el contenido sea el nombre, o usar `aria-labelledby` con título y severidad. Eliminar el `.sr` duplicado. `$impeccable harden` |
| A-02 | P1 | Integridad · Legibilidad consola | La incidencia abierta no se marca en la cola. `app.css` estiliza `.q-row[aria-current="true"]`, pero la cola emite `aria-current="page"`. Con J/K la selección cambia sin indicación visual. | `app.css:276-279` frente a `Console.svelte:581` y `:343-351`. Recorte de `monitoreo-detalle-1920x1080-dark.png`: la fila `aa111111` es idéntica a las demás. | Código + Captura | Usar el selector `[aria-current="page"]` (o ambos) y hacer `scrollIntoView({block:'nearest'})` al navegar con J/K. `$impeccable polish` |
| A-03 | P1 | Responsive (móvil) | El detalle en móvil (≤480 px, `presentation='detail-only'`) queda con margen lateral cero. `.single-pane { padding: 0 }` anula el `padding` de `.console`, y el chip, el título y las tarjetas tocan el borde mientras la cabecera tiene 12–16 px. | `Console.svelte:721` (y `:722` nunca coincide). `App.svelte:360-362`. Capturas `monitoreo-detalle-360x800-dark.png` y `detalle-sin-ubicacion-390x844-light.png`. | Código + Captura | En `single-pane`, usar `padding-inline: var(--shell-gutter)` y borrar la regla muerta. `$impeccable adapt` |
| A-04 | P1 | Responsive | Entre 768 y 1279 px, al seleccionar una incidencia la cola se oculta (`display:none`), pero el grid conserva su columna de 260–300 px. Queda un hueco del 30–40 % del ancho y el detalle se comprime. | `Console.svelte:678-696` y `:1039-1043`. Capturas `monitoreo-detalle-1024x768-dark.png` y `monitoreo-detalle-768x1024-dark.png`. | Código + Captura | En `.has-selection` bajo 1280 px, poner `grid-template-columns: minmax(0,1fr)` y áreas `'detalle' 'contexto'`. `$impeccable adapt` |
| A-05 | P1 | Accesibilidad · Theming · Muro | En tema oscuro (el predeterminado) los pines del mapa usan los pasteles `--crit`, `--rel` y `--ord` sobre teselas OSM claras: 1,04–1,36:1, falla 1.4.11. En el muro, el mapa es el panel central y la señal es casi invisible a distancia. | `OpenAlertsMap.svelte:35-40, 102-104`. `ContextPanel.svelte:85-104` con `app.css:290-311`. Capturas `muro-1920x1080-dark.png` y `guardia-mapa-360x844-dark.png`, recorte del mapa en `monitoreo-detalle-1440x900-dark.png`. | Medido + Captura | Crear tokens de pin independientes del tema (tono saturado más contorno oscuro y halo blanco), o usar teselas oscuras en tema oscuro. Mantener las diferencias de tamaño. `$impeccable colorize` |
| A-06 | P1 | Integridad · Legal | En el mapa de contexto de la consola, la atribución «© OpenStreetMap» y la etiqueta de coordenadas quedan debajo de los paneles de Leaflet (z-index 400). `.map-wrap` y `.map-leaf` no crean contexto de apilamiento. Por la misma causa es **probable** que el mapa tape el menú de avisos (`z-index: 50`) donde se solapan (no verificado: no hay captura con el menú abierto). | `ContextPanel.svelte:126-129, 176-204` (el comentario de la línea 60 dice «atribución visible»). Recorte de `monitoreo-detalle-1440x900-dark.png`: no aparecen ni la atribución ni «Ubicación:». `OpenAlertsMap.svelte:168` sí lo resuelve con `isolation:isolate`. | Código + Captura | Añadir `isolation:isolate; z-index:0` a `.map-leaf`, como en `OpenAlertsMap`, o reactivar `attributionControl`. `$impeccable harden` |
| A-07 | P1 | Accesibilidad | El indicador del webhook es `role="status"` y su texto cambia cada segundo («último evento hace 5 s», «6 s»…) durante el primer minuto tras cada evento. Los lectores de pantalla lo anunciarían en bucle y competirían con los avisos por voz del propio producto. | `WebhookIndicator.svelte:24-32`. `webhook-status-board.svelte.ts:20-22` (intervalo de 1 s). `webhook-status-view.ts:16-17`. | Código (el comportamiento en un lector concreto no se probó) | Sacar el contador de la región viva y anunciar solo cambios de estado (en línea, silencio, desconocido). `$impeccable harden` |
| A-08 | P1 | Legibilidad · Muro | El muro no tiene escala de lectura a distancia. A 1920 px el cuerpo, la lista de críticas y la cinta usan 14 px, la leyenda y las ubicaciones 13 px y los títulos de panel 18 px. Solo los KPI (40 px) y el reloj (32 px) son grandes. | `Wall.svelte:130-187` (`h3 {font-size:1rem}`, sin tamaños de cuerpo). `OpenAlertsMap.svelte:171,177`. Captura `muro-1920x1080-dark.png`. | Medido (tamaños) + Opinión (umbral) | Escala propia del muro con `clamp()` a partir de 1440/1920 px (cuerpo ≥ 20–24 px, h2 ≥ 28 px). `$impeccable typeset` |
| A-09 | P1 | Legibilidad · Consola | La cola tiene baja densidad útil. Cada tarjeta ocupa 5 líneas y repite el tipo dos veces (título y «Tipo …» en monoespaciada). A 1440×900 se ven unas 1,5 tarjetas. La cola no tiene scroll propio ni `sticky`, así que recorrerla arrastra el detalle. El detalle repite también la severidad y el tipo (franja superior, cabecera y tarjeta «Estado en Tive»). | `Console.svelte:584-607` (líneas 591 y 595) y `:633-641`. `Detail.svelte:458-467, 503`. Ningún `sticky` ni `overflow` en Consola. Captura `monitoreo-detalle-1440x900-dark.png`. | Captura + Código + Opinión | Quitar «Tipo» de la fila, sacar los IDs de la monoespaciada en prosa y hacer la cola una región con scroll propio y altura de viewport (≥1280 px). Fusionar la franja con la cabecera del detalle. `$impeccable layout` / `distill` |
| A-10 | P2 | Integridad | «Tiempo sin cerrar» del detalle nunca se pone en rojo aunque exceda la meta. `.card-valor { color: var(--text) }`, con ámbito Svelte (especificidad 0,2,0), pisa la clase global `.age-late`. | `Detail.svelte:493` y `:944-949` frente a `app.css:249`. Captura 1440: «18:00» blanco en la tarjeta y rosa en el KPI. | Código + Captura | Subir la especificidad del estado (`.card-valor.age-late`) o no fijar el color base. `$impeccable polish` |
| A-11 | P2 | Theming | La gráfica de Detalle y los pines del muro no siguen el tema. Los pines leen `getComputedStyle` una vez. La gráfica lee los ejes al crearse, usa `stroke: '#2563eb'` fijo y no tiene `ResizeObserver`, así que su ancho se congela. Analítica sí lo hace bien (`MutationObserver` sobre `data-theme`, tokens y `ResizeObserver`). | `OpenAlertsMap.svelte:27-40, 93-115`. `Detail.svelte:387-388, 404, 410`. Modelo correcto en `Analytics.svelte:83-108`. | Código | Extraer un helper común de uPlot desde Analytics; para los pines, depender del tema o usar clases CSS como hace `ContextPanel`. `$impeccable harden` |
| A-12 | P2 | Theming | En tema claro, `--hover` y `--panel2` son el mismo color (`#e8efed`). Chips, buscador y botones sobre `panel2` no dan *feedback* de *hover*. `--selected` (`#e4f2ef`) casi tampoco se distingue de `panel2`. | `app.css:36-37, 44` | Medido | Separar `--hover` en claro (p. ej. un paso más oscuro que `panel2`). `$impeccable colorize` |
| A-13 | P2 | Consistencia | Hay cuatro representaciones de severidad. `.sev` (mayúsculas, 11 px, tinte y punto) en consola y Analítica. `.severity` en Guardia (contorno, sin tinte, «Ordinaria» sin color). Texto coloreado en el Muro. Leyenda con círculos en los mapas. La marca de «sin atender» tiene cinco implementaciones: 3 px, 4 px, `.25rem`, `border-left` físico y `inset box-shadow`. | `app.css:213-247`. `GuardMobile.svelte:161, 233, 245-249`. `Wall.svelte:93, 159-160`. `AudioNotice.svelte:46-58`. `GuidedCloseDialog.svelte:262`. `Admin.svelte:332`. Capturas `guardia-alertas-360x844-dark.png` frente a `monitoreo-detalle-1440x900-dark.png`. | Código + Captura | Un componente `SeverityBadge` y un único marcador de «sin atender» (borde completo o icono, no franja). `$impeccable polish` |
| A-14 | P2 | Consistencia · Copy | Un mismo dato aparece con nombres o formatos distintos. Tipo: «ShipmentStopped» en bruto (Muro, cinta, tablas de Analítica y cabecera del cierre guiado), «Envío detenido» (Analítica por tipo) y «Detención de envío» (consola). KPI: «Cerradas en el turno» (consola) y «Resueltas en el turno» (Muro, Guardia). Antigüedad: «18:00» (minutos con «:00» inventado), «18:42» (mm:ss real) y «hace 18 min». «18:00» se confunde con una hora del día en una pantalla llena de horas. | `Wall.svelte:94, 120`. `GuidedCloseDialog.svelte:180`. `KpiStrip.svelte:42, 50`. `Detail.svelte:319`. `room-data.ts:37`. `GuardMobile.svelte:206`. Capturas `muro-1920x1080-dark.png` y `analitica-1440x900-dark.png`. | Código + Captura | Usar `typeLabel()` en todas las superficies, un solo término para resueltas y un formato de duración único («18 min», «1 h 05 min»). `$impeccable clarify` |
| A-15 | P2 | Legibilidad | Texto diminuto en una consola de uso prolongado: 11 px en el chip `.sev` (mayúsculas con tracking), el ID de fila, las etiquetas Simulación/Condición, `kbd`, coordenadas y fechas de la bitácora; 10 px en el enlace OSM. Además se usa monoespaciada para prosa («Tipo Salida y llegada de envío…»). | `app.css:217, 316`. `Console.svelte:592-596, 970, 1026, 1033`. `ContextPanel.svelte:192, 201, 252`. El detector en modo HTML marca `ContextPanel` 128, 129 y 146. | Código + Detector | Mínimo 12 px para metadatos y 13 px para el chip de severidad. Monoespaciada solo para IDs y cifras. `$impeccable typeset` |
| A-16 | P2 | Responsive (Guardia) | En Guardia a 360 px, la cabecera ocupa unos 237 px de 800 (pill del webhook en 2 líneas, fila de 3 iconos, fila de sesión) y la barra inferior 62 px. Cerca del 37 % del alto es cromo y solo se ve 1,5 tarjetas. | Capturas `guardia-alertas-360x844-dark.png` e `historico-360x800-dark.png`. `app.css:353-356, 457-465`. | Captura (medida aproximada en píxeles) | Compactar la cabecera móvil en una fila (marca, estado del webhook como punto e icono de menú) y llevar sesión y herramientas al menú. `$impeccable adapt` |
| A-17 | P2 | Responsive · Consistencia | En móvil conviven dos barras inferiores. Guardia muestra Alertas/Mapa/Histórico/Turno con iconos. Al abrir «Ver detalle» aparece la del *shell*: Monitoreo/Histórico/Analítica/Modo muro, solo texto y con «Modo muro» en un teléfono. | `GuardMobile.svelte:210-223, 259-262` frente a `App.svelte:375-383` y `app.css:466-481`. Capturas `guardia-alertas-360x844-dark.png` y `monitoreo-detalle-360x800-dark.png`. | Código + Captura | En el detalle móvil, mantener la barra de Guardia (con «Alertas» activo). `$impeccable adapt` |
| A-18 | P2 | Accesibilidad | Semántica equivocada. La sección de cabecera de la cola de Monitoreo se llama «Histórico». La gráfica es `role="img"` con «Gráfica de temperatura» fijo aunque el sensor sea Humedad, Luz o Batería. El *tooltip* es `aria-live="polite"` y se actualiza con cada movimiento del cursor. | `Console.svelte:484`. `Detail.svelte:617-618` (sensores en 20-24; `setCursor` en 389-400). | Código | Etiqueta «Cola de atención». `aria-label` derivado del sensor. *Tooltip* sin `aria-live`, con un resumen textual estático. `$impeccable harden` |
| A-19 | P2 | Consistencia · Affordance | El *preflight* de Tailwind quita el estilo a los `<button>` sin clase y algunos quedan como texto plano. El selector de sensor sale pegado («TemperaturaHumedadLuzBatería», sin separación ni borde) porque la regla `div[role=group]` está limitada a `Console`. Pasa lo mismo con «Siguiente» y con los botones del panel de avisos. Las casillas del protocolo en Detalle son nativas de unos 13 px, frente a 20 px con `accent-color` en el cierre guiado. | `Detail.svelte:533, 606-610`. `Console.svelte:614, 937-942`. `App.svelte:285-297`. `GuidedCloseDialog.svelte:257-258`. Captura `monitoreo-detalle-1920x1080-dark.png`. | Captura + Código | Estilos base para `button`, grupos segmentados y casillas en `app.css`, o un componente `Button`. `$impeccable polish` |
| A-20 | P2 | Mantenibilidad CSS | Dos generaciones de CSS. Muro, Analítica, Admin y Login usan 98 tokens de escala; Consola, Detalle, ContextPanel, Guardia, KpiStrip, GuidedCloseDialog y los demás componentes no usan ninguno y suman unos 370 `px` sueltos. Otras cifras: 16 tamaños de letra; `--type-label/ui/reading/kpi` sin uso (9 tokens muertos en total, entre ellos `--road*`, `--radius-label` y `--motion-press/panel`); 41 duraciones fijas (120/140/90 ms) frente a `--motion-*` usado una vez, lo que obliga a 10 bloques `prefers-reduced-motion` por componente; radios `6px`×20, `8px`×6 y `4px`×6 junto a los tokens; 13 cortes de viewport (390, 479.98/480/481, 768, 900, 1024, 1200, 1280, 1400, 1440, 1920) y media queries de viewport en Detalle donde convendrían *container queries*; `background: var(--accent)` repetido en 13 sitios (botón primario sin clase compartida); `font: 600 var(--type-*) 'IBM Plex Sans'` repetido 11 veces. | Conteos con `rg` sobre `src/` (tabla por archivo en las notas). `app.css:59-85`. `Console.svelte:657-1044`. `Detail.svelte:640-1028`. | Medido | Migrar Consola y Detalle a la escala existente. Crear `@utility`/clases base (`.btn`, `.btn-primary`, `.card`, `.h-section`) o mover los tokens a `@theme` de Tailwind 4. Un único set de cortes. `$impeccable extract` |
| A-21 | P2 | Muro | En una pantalla desatendida, las listas se cortan con scroll interno y sin aviso: ubicaciones con `max-block-size: 5.5rem` y críticas con `max-height: 40vh`, sin un «+N más». El mapa queda claro (teselas OSM) en el tema oscuro, como un rectángulo brillante en la sala (opinión). | `OpenAlertsMap.svelte:178`. `Wall.svelte:157, 185`. Capturas `muro-1920x1080-dark.png`. | Código + Opinión | Mostrar «+N más» o paginar automáticamente. Considerar teselas oscuras para el muro. `$impeccable adapt` |
| A-22 | P3 | Mantenibilidad CSS | Hay reglas muertas o duplicadas. `.single-pane .console` nunca coincide. `.row-meta.mono` es redundante. El *hover* de `.q-row` está en `app.css` y en `Console`. `.wh-time` y `.context button` aparecen dos veces. `.chip` se redefine en `Console` y otra vez como `.views-pills .pill`. `.sel-strip {animation:none}` no tiene animación. En Guardia hay *overrides* claros redundantes. Los valores hex de reserva (`#d83242`, `#c27809`, `#657c9a`, `#65717d`, `#ff7d7d`, `#f2b648`, `#b42318`, `#8a4b00`, `#9aa4b2`, `#252c36`) no coinciden con ningún token. Conviven `.sr` y `sr-only`. Tailwind se importa solo para el *preflight* y una utilidad. | `Console.svelte:722, 807-843, 997, 1011-1016`. `WebhookIndicator.svelte:59, 69`. `ContextPanel.svelte:255-288`. `GuardMobile.svelte:233, 246-249`. `OpenAlertsMap.svelte:36-39, 174-176`. `app.css:148-155`. `GuardMobile.svelte:178`. | Código | Limpieza durante la migración de A-20. `$impeccable distill` |
| A-23 | P3 | Rendimiento | No hay división por ruta: todas las páginas se importan de forma estática. Leaflet entra estático en `ContextPanel`, lo que anula el `import('leaflet')` de `OpenAlertsMap`. uPlot entra en dos páginas. Hay 7 pesos de fuente (el 700 se usa una vez). El muro, encendido 24/7, pide teselas directamente a `tile.openstreetmap.org` (riesgo frente a la política de uso de OSM, sin medir). | `App.svelte:13-18`. `ContextPanel.svelte:2`. `OpenAlertsMap.svelte:44`. `main.ts:1-7`. `app.css:166`. | Código | Carga perezosa de Muro, Analítica y Admin. Leaflet dinámico en ambos mapas. Revisar los pesos. Proveedor de teselas propio o con caché para el muro. `$impeccable optimize` |
| A-24 | P3 | Accesibilidad (semántica) | Hay tres `nav aria-label="Vistas"` (dos en la cabecera y una en el pie) y dos `h1` por pantalla (`h1.sr` del *shell* más el de la página). Detalle tiene un `<h2 class="sr">` con el UUID. Los filtros de estado usan `aria-current="true"` como interruptor, cuando el resto usa `aria-pressed`. | `App.svelte:224, 243, 247, 378`. `Detail.svelte:483`. `Console.svelte:498`. | Código | Nombres de landmark únicos («Vistas (pie)»), un solo `h1` y `aria-pressed` en los filtros. `$impeccable harden` |
| A-25 | P3 | Consistencia visual | En la franja de KPI, las tarjetas con nota se desalinean: con `justify-content:center`, la etiqueta «Críticas:» queda unos 10 px más arriba que «Abiertas:». Las etiquetas llevan dos puntos salvo «Más antigua sin atender». | `KpiStrip.svelte:80-96`. Captura `monitoreo-detalle-1440x900-dark.png`. | Captura | Alinear arriba (`justify-content:start`) y unificar el formato de las etiquetas. `$impeccable polish` |

**Conteo:** P0 = 0 · P1 = 9 · P2 = 12 · P3 = 4.

### Patrones sistémicos

- **Tokens sin adopción en el núcleo:** las pantallas de uso continuo (Consola, Detalle, ContextPanel, KpiStrip, Guardia) no usan ni un token de espacio, tipo, radio o movimiento. Casi todos los defectos visuales medidos están ahí.
- **Estado transmitido por estilos frágiles:** dos estados clave se pierden por especificidad o por un valor de atributo distinto (A-02, A-10). Ninguna prueba visual los detecta, porque las capturas se aprobaron con el defecto presente.
- **Componentes repetidos a mano:** botón primario (13 veces), severidad (4 estilos), marca de «sin atender» (5 implementaciones), gráficas uPlot (2 configuraciones divergentes) y mapas Leaflet (2 estrategias de color y de apilamiento).

### Lo que está bien (mantener)

- Paleta de tokens con contraste AA/AAA en todos los pares de texto, en ambos temas; tema oscuro y claro completos.
- `:focus-visible` global con un anillo de 2 px sobre `--focus` (7,8:1 y 6,5:1 sobre `--hover`). No se encontró ningún `outline:none`.
- Objetivos táctiles de 44 px (`--touch-target`) aplicados con constancia: chips, navegación, botones de icono y la barra de Guardia.
- `prefers-reduced-motion` cubierto en los 10 bloques, incluidos el pulso del pin y el fundido de teselas del muro.
- Diálogos nativos con `aria-labelledby`, `aria-invalid` y `aria-describedby`; *skip link*; estados de carga, error, vacío y desactualizado por panel en Muro y Guardia.
- Analítica es el modelo a copiar: tokens, gráfica reactiva al tema y al tamaño, y *container query* en `.adaptive-table`.
- Pruebas axe en Playwright (5 escaneos) y matriz de capturas de 360 a 1920 px en ambos temas.

## Salida del detector (resumida)

**Ejecución pedida** (`impeccable detect --json src` desde `apps/web`, código de salida 2 = hay hallazgos): 65 archivos (`.css`, `.svelte`, `.ts`), solo con reglas regex.

| Regla | Archivo:línea | Fragmento | Valoración |
|---|---|---|---|
| `side-tab` (warning) | `components/AudioNotice.svelte:46` | `border-left: 4px solid var(--accent)` en una caja con radio de 6 px | Verdadero positivo del patrón. Aquí la franja codifica la severidad; ver A-13. |
| `side-tab` (warning) | `pages/GuardMobile.svelte:233` | `border-inline-start: 4px solid` (`.warning`, `.unattended`) | Verdadero positivo; misma valoración. |

Con `--no-config --no-inline-ignores` sale el mismo resultado: no hay supresiones ocultas. El detector avisa de que las reglas de elemento (`tiny-text`, `low-contrast`…) no corren sobre `.svelte` en modo regex.

**Ejecución complementaria** sobre una **copia** de `src/` en el scratchpad, con `.svelte` procesado por el motor HTML (sin tocar el repo):

| Regla | Archivo:línea | Valoración |
|---|---|---|
| `side-tab` ×2 | `AudioNotice.svelte:19`, `GuardMobile.svelte:141` | Los mismos dos de arriba. |
| `tiny-text` ×2 | `ContextPanel.svelte:128, 146` (11 px) | Verdadero positivo; ver A-15. |
| `undersized-ui-text` | `ContextPanel.svelte:129` («© OpenStreetMap», 10 px) | Verdadero positivo; además está oculto (A-06). |

**No detectado** por ninguna ejecución, pero verificado a mano: franjas laterales en `Wall.svelte:160` (3 px), `GuidedCloseDialog.svelte:262` (`.25rem`) y `Admin.svelte:332` (`box-shadow` inset), y el texto de 11 px del chip `.sev` (global en `app.css`). El motor estático tampoco evalúa contraste real ni pines de Leaflet.

## Lo que no pude comprobar

- **App en ejecución:** no se levantó (regla del brief). No se vieron *hover*, foco, menús abiertos ni el apilamiento del menú de avisos sobre el mapa (A-06 queda como «probable»). Tampoco se pudo ejecutar el detector por URL con contraste real.
- **Lectores de pantalla:** A-01, A-07 y A-18 se deducen del código y de la semántica ARIA. No se probaron con NVDA, JAWS, VoiceOver ni TalkBack.
- **Teselas reales:** las capturas usan teselas de prueba (`#dfe6dc`). Para OSM se usaron colores de referencia (`#f2efe9`, `#e0dfdf`, `#aad3df`). El contraste de los pines sobre zonas urbanas densas puede variar.
- **Bundle y rendimiento:** no hay `node_modules` ni `dist/`, así que no se midió el tamaño del bundle ni el tiempo de carga. A-23 se basa en la estructura de imports.
- **Gestos táctiles, zoom de texto al 200 % y orientación horizontal:** no se ejercitaron; solo se revisaron las capturas de 360–390 px en vertical.
- **Muro a distancia real:** el umbral de A-08 es criterio de diseño (pantalla de sala). No se midió en una sala ni con un tamaño de pantalla concreto.
- **Copia en `.impeccable/` con `audit-storage`:** no se ejecutó. El helper puede publicar en el servicio de Impeccable si hay sesión (existe `~/.impeccable/account/`) y el brief exige que nada se suba. Este archivo es la única copia.

## Acciones recomendadas (orden sugerido)

1. **[P1] `$impeccable harden`:** A-01, A-06, A-07 y A-18 (nombre accesible de la cola, apilamiento del mapa y atribución, región viva del webhook, etiquetas de la gráfica).
2. **[P1] `$impeccable adapt`:** A-03, A-04, A-16, A-17 y A-21 (márgenes del detalle móvil, columna vacía entre 768 y 1279 px, cromo móvil, barra inferior única, listas del muro).
3. **[P1] `$impeccable polish`:** A-02, A-10, A-19 y A-25 (selección visible con J/K, estado «excede meta», botones y casillas base).
4. **[P1] `$impeccable colorize`:** A-05 y A-12 (pines legibles sobre teselas en oscuro, *hover* en claro).
5. **[P1] `$impeccable typeset`:** A-08 y A-15 (escala de lectura del muro, mínimo de 12 px en la consola).
6. **[P1] `$impeccable layout` / `distill`:** A-09 (densidad de la cola, scroll propio, quitar duplicados).
7. **[P2] `$impeccable clarify`:** A-14 (un nombre por tipo de evento, «Resueltas», formato de duración).
8. **[P2] `$impeccable extract`:** A-20, A-22 y A-13 (migrar Consola y Detalle a los tokens, componentes `Button`, `SeverityBadge` y `Chart`, un set de cortes).
9. **[P3] `$impeccable optimize`:** A-23.
10. **`$impeccable polish`** como pase final, y repetir `$impeccable audit`.

### Notas de medición

Usos de tokens de escala (`--space|--radius|--type|--shell|--touch`) frente a `px` y `ms` sueltos, por archivo (`rg` sobre `src/`):

| Archivo | Tokens | `px` | `ms` |
|---|---|---|---|
| `app.css` | 55 | 80 | 6 |
| `Console.svelte` | 0 | 108 | 8 |
| `Detail.svelte` | 0 | 89 | 9 |
| `ContextPanel.svelte` | 0 | 41 | 2 |
| `GuardMobile.svelte` | 0 | 32 | 4 |
| `GuidedCloseDialog.svelte` | 0 | 24 | 7 |
| `KpiStrip.svelte` | 0 | 20 | 0 |
| `AudioNotice.svelte` | 0 | 16 | 3 |
| `TiveLivePanel.svelte` | 0 | 15 | 0 |
| `OpenAlertsMap.svelte` | 0 | 13 | 0 |
| `WebhookIndicator.svelte` | 0 | 10 | 2 |
| `AudioLogView.svelte` | 0 | 8 | 0 |
| `Admin.svelte` | 30 | 6 | 0 |
| `Analytics.svelte` | 28 | 8 | 0 |
| `Wall.svelte` | 24 | 10 | 0 |
| `Login.svelte` | 16 | 2 | 0 |
| `AuditLogView.svelte` | 4 | 0 | 0 |

Tamaños de letra encontrados: 13px ×35, 12px ×18, 15px ×8, 14px ×8, 11px ×7, 1rem ×3, .8125rem ×2, 26px ×2, 22px ×2, 1.75rem ×2, .75rem, 32px, 2rem, 28px, 18px, 10px.
