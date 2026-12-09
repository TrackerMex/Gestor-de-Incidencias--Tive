DEGRADED: single-context (delegated read-only run)

# 02 · Crítica de diseño con Impeccable (`critique`) — Tive · Gestor de Incidencias

- **Fecha**: 2026-12-09 · **Rama**: `chore-ui-skills` · **Objetivo**: `apps/web/src` (slug `src`)
- **Modo Impeccable**: Operate. Se aplica «refinar conserva»: el look aprobado en #20 es la referencia. Ningún hallazgo propone un mundo visual nuevo.
- **Material**: 36 capturas Playwright de `apps/web/tests/screenshots/ui-redesign/` (lista en §9), con recortes ampliados con `magick` para revisar detalles. Atribución a código con `graphify outline` y lectura puntual de líneas.
- **Método**: es una ejecución delegada de solo lectura. La evaluación A (revisión de diseño) se hizo en este contexto y quedó registrada antes de correr el detector. La evaluación B es `impeccable detect --json src` sobre las fuentes. No se levantó la app, no se usó navegador ni overlay, no se guardó snapshot y no se hicieron preguntas al usuario.

---

## 1. Resumen

1. El rediseño #20 funciona: la paleta está tokenizada en claro y oscuro, el contraste del texto es alto (muted sobre panel: 8,6:1 en oscuro y 7,9:1 en claro), los IDs van en mono tabular, el cierre guiado es claro y los controles miden 44 px. La base es sólida. Faltan refinamientos, no un rediseño.
2. En la consola hay dos defectos que se notan durante horas. La tarjeta seleccionada no se distingue en la cola (el selector CSS no coincide con el atributo). Entre 768 y 1279 px, con el detalle abierto, queda una columna vacía de 300 px.
3. En móvil, el detalle no tiene margen lateral y el encabezado global ocupa del 25 al 28 % de la altura. En el Histórico de Guardia no aparece ningún registro en la primera vista.
4. El Modo muro se lee como un escritorio grande: la lista va a 16 px, el marcador mide 20 px y en tema oscuro su contraste con el mapa es de 1,24:1. Además muestra códigos de API en inglés (`ShipmentStopped`).
5. La mayor deuda es de consistencia: la severidad tiene tres estilos, el mismo KPI tiene dos nombres, los filtros usan dos lenguajes de estado activo y hay dos barras inferiores en móvil. Los tokens tipográficos existen pero casi no se usan (35 `font-size: 13px` literales).

---

## 2. Puntajes de la rúbrica

### 2.1 Salud del diseño (Nielsen, 0–4)

| # | Heurística | Puntaje | Problema clave → qué da el siguiente punto |
|---|---|---|---|
| 1 | Visibilidad del estado del sistema | 3 | El webhook, la hora del último evento, los KPIs y la edad de cada alerta están siempre a la vista, pero la selección en la cola es invisible. C-01 y C-15 → 4 |
| 2 | Coincidencia con el mundo real | 2 | Se filtran códigos crudos (`ShipmentStopped`, `tive_unavailable`, «SSE», «(#4)») y «18:42» es ambiguo. C-18, C-15 y C-35 → 3 |
| 3 | Control y libertad del usuario | 3 | Hay «Volver al listado», «Cancelar» y «Salir». En móvil la acción final del cierre queda fuera de vista. C-21 y C-20 → 4 |
| 4 | Consistencia y estándares | 2 | Tres chips de severidad, KPIs con nombres distintos, dos lenguajes de filtro y dos barras inferiores. C-24, C-25, C-26 y C-20 → 3 |
| 5 | Prevención de errores | 3 | El protocolo, las notas obligatorias y el aviso de pasos pendientes funcionan bien. C-06 (casillas de 13 px) y C-36 (conteos que no cuadran) → 4 |
| 6 | Reconocer antes que recordar | 3 | Todo lleva etiqueta y las barras inferiores tienen ícono y texto, pero hay que recordar qué incidencia está abierta. C-01 y C-15 → 4 |
| 7 | Flexibilidad y eficiencia | 3 | Hay atajos J/K/A/C/«/», vistas guardadas, filtros avanzados y exportación, pero J/K no muestra el cursor y a 1024 la cola desaparece. C-01 y C-02 → 4 |
| 8 | Estética y diseño minimalista | 2 | Hay redundancias (severidad y evento dos veces, «Tipo» igual al título), doble navegación, chrome pesado en móvil y un centro vacío en Histórico. C-05, C-03, C-13, C-27 y C-28 → 3 |
| 9 | Reconocer, diagnosticar y recuperarse de errores | 3 | El login distingue credenciales inválidas de sesión expirada y hay mensajes de «desactualizado», pero Conciliación muestra el código crudo `tive_unavailable`. C-35 → 4 |
| 10 | Ayuda y documentación | 2 | Hay pistas contextuales («Inicia sesión para…», el tooltip de «Condición cerrada», la nota del catálogo), pero los atajos aparecen fuera de contexto y el KPI de meta no tiene ayuda. C-22 y C-25 → 3 |
| **Total** | | **26/40** | **Aceptable** (20–27): la base es buena y las mejoras son concretas |

### 2.2 Carga cognitiva

Lista de comprobación: **3 fallos, carga moderada**.

- ✗ **Opciones mínimas**: el filtro de Histórico muestra 4 segmentos, 5 píldoras, búsqueda y «Filtros avanzados» (11 controles) antes de la lista (`historico-1440x900-*`, `guardia-historico-*`).
- ✗ **Jerarquía visual**: en la tarjeta de la cola, etiqueta y valor van en la misma familia mono y casi al mismo tamaño, y «Sin atender» tiene menos peso que «En progreso». En el muro, la lista de críticas pesa menos que el mapa vacío.
- ✗ **Memoria de trabajo**: sin marca de selección en la cola, el operador tiene que recordar qué incidencia tiene abierta.
- ✓ Foco único (parcial), agrupación, una cosa a la vez (el cierre guiado va por pasos) y revelación progresiva (filtros avanzados y voz en menús).
- Puntos de decisión con más de 4 opciones: el grupo de filtros de Histórico (9 botones), la tira de 6 KPIs de la consola y los 7 KPIs de Analítica. Los KPIs son lectura, no decisión, y se aceptan.

### 2.3 Veredicto de especificidad del diseño

**Evaluación del revisor (LLM)**: el diseño es específico del producto, no intercambiable. Lo propio está en tres decisiones: mono tabular para IDs, relojes y lecturas (`23.4 °C`, `18:00`); el vocabulario de severidad crítica/relevante/ordinaria con punto y texto; y la estructura cola → franja → detalle → contexto, que sigue el flujo real del monitorista. Las paletas verde petróleo y menta evitan el morado y el glassmorphism genéricos. Lo genérico está en el exceso de cajas con borde de 1 px y en los KPIs con «etiqueta:» y valor, que podrían ser de cualquier panel de administración. La oportunidad perdida es el muro: tiene el tamaño de un tablero de sala pero la escala de una página.

**Escaneo determinista**: `impeccable detect --json src` sobre `apps/web/src` completo (7 páginas, 9 componentes, `App.svelte`, `app.css`), con código de salida 2 y **2 hallazgos**, ambos `side-tab` (barra lateral de acento):

- `components/AudioNotice.svelte:46`: `border-left: 4px solid var(--accent)`. El aviso de audio no aparece en ninguna captura, así que no se pudo valorar.
- `pages/GuardMobile.svelte:233`: `border-inline-start: 4px solid` en `.warning` y `.unattended`.

La síntesis los trata como **falso positivo parcial**. En modo Operate, la franja lateral de «sin atender» tiene significado y se acompaña de texto, así que cumple R11. El problema real es otro: es uno de los tres lenguajes de severidad (C-24). El detector no detectó lo que importa aquí (columna muerta, selección invisible, márgenes, tipos crudos), porque no evalúa layout. Tampoco detectó la barra de 3 px de `Wall.svelte:160` ni la de `GuidedCloseDialog.svelte:262`. El escaneo vacío o casi vacío no equivale a «limpio».

**Overlays visuales**: no hay. La instrucción fue no levantar la app ni abrir un navegador.

### 2.4 Impresión general

La consola transmite calma y orden, y eso conviene en un turno largo. Lo que falla son detalles que, repetidos ocho horas, cansan: no saber cuál es la tarjeta abierta, leer prosa en mono, ver tres veces la misma severidad y tener un mapa blanco en el tema oscuro. La mayor oportunidad, con poco esfuerzo, es que el **muro** y la **Guardia** se diseñen para su escena real (distancia de lectura y pulgar) en lugar de heredar la escala del escritorio.

---

## 3. Hallazgos por foco

Formato: **ID · prioridad · pantalla, ancho y tema**. *Hecho* = observado en captura o en código. *Opinión* = juicio de diseño. *Refinamiento* = propuesta dentro del look actual.

### Foco 1 · Legibilidad de la consola (lo que se mira durante horas)

**C-01 · P1 · Monitoreo y Histórico, 1440 y 1920, claro y oscuro: la incidencia seleccionada no se distingue en la cola**
- *Hecho*: la tarjeta de `TIVE-OMNI-0142`, abierta en el detalle, tiene el mismo fondo y el mismo borde que las demás (recorte ampliado de `monitoreo-detalle-1440x900-light.png`, también `-1920x1080-dark.png`).
- *Causa*: `pages/Console.svelte:581` asigna `aria-current="page"`, pero el estilo de `app.css:276` apunta a `.q-row[aria-current="true"]`, así que nunca se aplica. R11 pide que la selección tenga una indicación además del color.
- *Efecto*: al navegar con J/K, el operador no ve dónde está el cursor (persona Alex) y tiene que recordar qué incidencia abrió.
- *Refinamiento*: igualar el selector (`[aria-current="page"]`) y añadir una marca que no dependa del color: el contorno interior de 2 px en `--accent` que ya está definido, más peso 600 en el título o un ícono de «abierta». Conservar `--selected` como fondo.

**C-02 · P1 · Monitoreo con detalle, 768 y 1024, claro y oscuro: columna vacía de 300 px**
- *Hecho*: con una incidencia abierta, la franja de x=24 a 324 queda en blanco y el detalle se comprime a unos 400 px (768) o 660 px (1024). «Recibida 2026-12-08 / 09:41:07» se parte en dos líneas y «Estado en Tive» baja a una fila propia (`monitoreo-detalle-1024x768-*`, `monitoreo-detalle-768x1024-light.png`).
- *Causa*: `Console.svelte:1040-1043` oculta `.col-queue` por debajo de 1280 px, pero la rejilla de `:683` y `:693` sigue reservando la pista `cola`.
- *Refinamiento*: dos opciones, que decide el humano.
  - (a) Con `.has-selection` en ese rango, usar `grid-template-columns: minmax(0,1fr)` con las áreas `'detalle' 'contexto'`.
  - (b) *Opinión preferida*: a 1024 mantener visible la cola de 300 px, porque el layout de 1440 demuestra que cola y detalle conviven, y ocultarla solo por debajo de 768.

**C-03 · P2 · Cola, todos los anchos de escritorio: la tarjeta repite el tipo y todo el bloque de datos va en mono**
- *Hecho*: el título y el campo «Tipo» muestran el mismo valor (`Console.svelte:590` y `:595`, las dos con `typeLabel(item.alertType)`). Todo el bloque `row-meta` usa la clase `mono` (`:592`), incluidas las etiquetas «Rastreador», «Envío» y «Tipo» y la prosa del tipo, que en la tarjeta `bb222222` ocupa 4 líneas en mono (`monitoreo-detalle-1440x900-light.png`, `-1920x1080-*`). Además, la fila cambia de forma según el ancho («Envío … Tipo …» en una línea en la tarjeta `cc333333`), así que no hay una columna estable para escanear.
- *Opinión*: el mono es bueno para IDs y malo para prosa. En una cola que se revisa cientos de veces, la duplicación es ruido puro.
- *Refinamiento*: quitar el campo «Tipo» cuando coincide con el título. Usar mono solo para `deviceId` y `shipmentId`, con etiquetas en sans de 12 px muted. Una línea por campo, con ancho de etiqueta fijo.

**C-04 · P2 · Cola, escritorio, claro y oscuro: «Sin atender» pesa menos que «En progreso»**
- *Hecho*: `.own-free` («Sin atender») es gris muted y `.own-taken` («En progreso») es verde `--ok` (`app.css:260`). Se ve en `monitoreo-detalle-1920x1080-*`, tarjetas 1 a 3.
- *Opinión*: el estado urgente es el que el ojo debe encontrar primero. Ahora el verde llama más.
- *Refinamiento*: «Sin atender» en peso 600 con color `--crit` (o el ícono de reloj que ya usa la edad), y «En progreso» en muted. La Guardia ya marca la tarjeta sin atender con franja y texto, así que la regla existe y solo falta trasladarla.

**C-05 · P2 · Detalle, 1440 y 1920: severidad, rastreador y evento se repiten en 120 px**
- *Hecho*: la franja `sel-strip` (`Console.svelte:633-640`) muestra «CRÍTICA · TIVE-OMNI-0142 · Detención de envío · Abierta · Sin atender». Justo debajo, la cabecera de `Detail` repite «CRÍTICA · ID … · Abierta», el título «Detención de envío» y «TIVE-OMNI-0142 · Envío … · Recibida …» (`monitoreo-detalle-1440x900-*`).
- *Opinión*: R3 pide franja y encabezado, pero no que dupliquen chips. La repetición diluye la jerarquía.
- *Refinamiento*: dejar el chip de severidad solo en la franja y que la cabecera aporte lo nuevo (UUID, envío, hora de recepción). Otra opción: hacer la franja `sticky` y mostrarla solo cuando el encabezado sale de vista.

**C-06 · P2 · Detalle (protocolo) frente a cierre guiado: casillas de dos tamaños**
- *Hecho*: en el panel Protocolo las casillas son nativas, de unos 13 px y sin estilo (`Detail.svelte:533`). En el cierre guiado miden 20 px con `accent-color` (`GuidedCloseDialog.svelte:257`). Compárese `monitoreo-detalle-1440x900-light.png` con `cierre-guiado-1440-light.png`.
- *Refinamiento*: aplicar a `.proto` la misma regla del diálogo (20 px, `accent-color`, fila de al menos 44 px).

**C-07 · P2 · Detalle, Lecturas, 1920: las pestañas de sensor parecen texto pegado**
- *Hecho*: «Temperatura» activa se toca con «Humedad» sin separación y el resto parece texto plano (`monitoreo-detalle-1920x1080-*`; estilos en `Detail.svelte:927-938`).
- *Refinamiento*: un espacio de 4 a 8 px y el mismo tratamiento de grupo segmentado que los periodos de Analítica (borde y fondo `--selected` en el activo).

**C-08 · P3 · Detalle, gráfica de lecturas: línea azul fuera de la paleta**
- *Hecho*: `stroke: '#2563eb'` en `Detail.svelte:411`. La gráfica de Analítica usa `--accent` (`Analytics.svelte:91`).
- *Refinamiento*: usar `--accent`, o una serie por sensor tomada de tokens, con contraste comprobado en los dos temas.

**C-09 · P2 · Consola y muro en tema oscuro: el mapa es la superficie más brillante**
- *Hecho*: las teselas son claras en los dos temas, sin filtro para el oscuro (no hay ningún `filter` sobre las teselas en `src/`). Se ve en `monitoreo-detalle-1440x900-dark.png`, `muro-1920x1080-dark.png` y `guardia-mapa-360x844-dark.png`. Las teselas son simuladas, pero las de OSM reales también son claras.
- *Opinión*: en la sala, con luz baja, un rectángulo claro de 1200 × 550 deslumbra y compite con los KPIs.
- *Refinamiento*: en `[data-theme="dark"]`, atenuar el panel de teselas (por ejemplo `filter: brightness(.75) contrast(.9)` o una inversión con `hue-rotate`) y validar que calles y atribución sigan legibles. No es rediseño.

**C-10 · P3 · Encabezado, 1440 y 1920: el indicador del webhook parece un campo de texto**
- *Hecho*: es una caja con borde a todo el ancho (unos 1000 px), de la misma altura que los controles y vacía en el centro (`monitoreo-detalle-1440x900-*`). En el muro el mismo dato es un chip compacto (`muro-1920x1080-*`).
- *Opinión*: parece un campo editable y su ancho no aporta información.
- *Refinamiento*: ajustarlo al ancho de su contenido, como en el muro, y alinear a la derecha Voz y las acciones.

### Foco 2 · Móvil (Guardia) y Modo muro

**C-11 · P1 · Detalle móvil, 360 y 390, claro y oscuro: sin margen lateral**
- *Hecho*: «Volver al listado», el chip, el título, los metadatos y las tarjetas de métricas empiezan en x=0. El texto toca el borde derecho («…09:52:00» a 360). Se ve en `monitoreo-detalle-390x844-*`, `detalle-sin-ubicacion-360x844-*` y `-390x844-*`. El encabezado sí tiene 16 px.
- *Causa*: a 480 px o menos, `App.svelte:361` usa `presentation='detail-only'`, que añade la clase `single-pane`. `Console.svelte:721` (`.single-pane { padding: 0; }`) anula el `padding: 12px` de `:697-701`.
- *Refinamiento*: en `single-pane`, `padding-inline: var(--shell-gutter)`.

**C-12 · P1 · Todas las pantallas a 360 y 390: el encabezado global ocupa el 25–28 % del alto**
- *Hecho*: el encabezado termina en y=212 a 390 y en y=236 a 360. Incluye marca, «Vistas», webhook, tres botones de ícono y «Vista pública · solo lectura» con «Iniciar sesión». Con la barra inferior, en Guardia Alertas quedan unos 560 px, es decir, 1,5 tarjetas (`guardia-alertas-390x844-light.png`, `-360x844-dark.png`). En `login-invalido-expirado-390x440-dark.png` (teclado virtual simulado), encabezado y barra suman el 60 % de la primera vista y la barra fija tapa el aviso «Tu sesión expiró…».
- *Causa*: la rejilla del `.shell-bar` móvil es `"brand menu" "tools tools" "session session"` (`app.css:352-357`). El disclosure «▶ Vistas» es un `<details>` con el marcador nativo (`App.svelte:245-246`).
- *Refinamiento* (R2 exige mantener las acciones): a 480 px o menos, una fila con marca, punto del webhook con texto corto, menú y sesión como ícono. Actualizar, avisos y tema pasan al menú «Vistas». El marcador nativo se sustituye por el ícono de menú del sistema.

**C-13 · P1 · Guardia Histórico, 360 y 390: ningún registro en la primera vista**
- *Hecho*: entre el encabezado (236 px), la tira de 6 KPIs del turno (unos 275 px), el título «Cola de atención · Severidad · antigüedad» y los dos grupos de filtros, la lista empieza por debajo del pliegue (`guardia-historico-360x844-dark.png`, `-390x844-light.png`, `historico-390x844-light.png`).
- *Causa*: es la misma Consola en `presentation="history-only"` (`App.svelte:367`), con `h2` fijo en «Cola de atención» (`Console.svelte:486`) aunque la sección se llame «Histórico» (`:484`).
- *Opinión*: R4 pide «el criterio activo y el listado antes de sus datos secundarios». Aquí los KPIs, que además ya están en Turno, van primero.
- *Refinamiento*: en `history-only` ocultar `KpiStrip`, titular «Resueltas» o «Histórico», compactar los filtros en una fila (estado como selector y vistas como píldoras con scroll horizontal propio) y mostrar la lista primero.

**C-14 · P2 · Guardia Alertas, 360 y 390: «18:42» parece una hora del día**
- *Hecho*: la esquina de la tarjeta muestra la duración en mm:ss dentro de `<time datetime=openedAt>` (`GuardMobile.svelte:162-163`). La consola expresa el mismo dato como «hace 18 min». En la segunda tarjeta, «09:49» se lee como «las 9:49».
- *Refinamiento*: «hace 18 min», con el mismo formato y el mismo ícono de reloj que la consola, y la hora de México en `title`.

**C-15 · P1 · Muro y mapas en tema oscuro: marcadores casi invisibles**
- *Hecho*: muestreo de píxeles en `muro-1920x1080-dark.png`. El marcador crítico es `rgb(248,190,187)` sobre una tesela `rgb(220,229,216)`: **1,24:1**. En claro es 5,03:1. Lo mismo pasa en `guardia-mapa-360x844-dark.png` y `muro-1024x768-dark.png`. La diferencia de radio entre severidades (10, 8 y 6 px) apenas se percibe.
- *Causa*: `OpenAlertsMap.svelte:35-39` toma los tokens `--crit` y `--rel`, que en oscuro son pasteles pensados para texto sobre fondo oscuro, y los pinta sobre teselas claras. Incumple el contraste no textual de 3:1 que exige R11.
- *Refinamiento*: tokens propios para marcadores (por ejemplo `--pin-crit`) con los valores saturados del tema claro, un borde de 2 px en `--bg` y un halo. Además, una forma distinta por severidad (anillo doble para crítica, como ya hace el mapa del detalle). Combinar con C-09.

**C-16 · P1 · Modo muro, 1920 × 1080: escala de escritorio para una pantalla de sala**
- *Hecho*: el `h3` de la crítica va a 16 px (`Wall.svelte:135`), el ID y el resto de la lista a unos 14 px, y la cinta «Últimos eventos» a 14–15 px. Los KPIs van a 40 px (`--type-wall-kpi`) y el reloj a 32 px. El mapa ocupa cerca del 60 % del área útil con un solo marcador de unos 20 px, mientras el panel «Críticas abiertas» está vacío en el 80 % de su altura (`muro-1920x1080-*`).
- *Opinión*: a 3–5 m, solo los KPIs y el reloj se leen. La lista de críticas, que es lo que justifica el muro, no.
- *Refinamiento* dentro del look: subir la escala del muro (lista 24–28 px, IDs 20 px en mono, cinta 20 px, KPIs 56–64 px), dar a «Críticas abiertas» al menos el 40 % del ancho y marcadores de 16–20 px de radio (C-15). Los tokens `--type-*` permiten hacerlo con una variante `.wall`.

**C-17 · P1 · Muro, Analítica y cierre guiado: códigos de API en inglés como texto principal**
- *Hecho*: el muro titula la crítica «ShipmentStopped» y la cinta muestra «ShipmentArriveDepart» y «Light» (`Wall.svelte:94` y `:120`, `alertType` y `entry.type` en crudo). Analítica muestra «Más frecuente: ShipmentStopped» y «Tipo que se repite: ShipmentStopped» (`Analytics.svelte:236` y la tabla de reincidentes), mientras en la misma pantalla «Incidencias por tipo» sí usa etiquetas («Envío detenido»). El cierre guiado muestra «A-7F21 · ShipmentStopped · …» (`GuidedCloseDialog.svelte:180`). El catálogo de Admin ya define la correspondencia (`admin-catalogo-1440x900-dark.png`).
- *Por qué P1*: el muro es público y está en la sala, y R1 pide español de México llano. La pantalla de analítica se contradice a sí misma.
- *Refinamiento*: usar las etiquetas del catálogo (`catalogLabels`, como `typeLabel` en la consola) en esas tres vistas, con el código como dato secundario en mono solo donde aporte (como en Admin).

**C-18 · P2 · Móvil: dos barras inferiores distintas según la ruta**
- *Hecho*: en Guardia (`/`, `/history`) la barra es Alertas, Mapa, Histórico y Turno, con ícono y fondo activo. En detalle, Analítica, Admin y Login es Monitoreo, Histórico, Analítica y Modo muro, solo texto (`App.svelte:376-389`, `app.css:466-480`). Al tocar «Histórico» en la segunda se entra en la Guardia, que cambia la barra (`historico-390x844-light.png` frente a `monitoreo-detalle-390x844-light.png`).
- *Opinión*: «Modo muro» en la barra de un teléfono no tiene escena de uso. R9 ya prevé que Analítica y Administración estén en el menú global.
- *Refinamiento*: a 480 px o menos, una sola barra (la de Guardia) en todas las rutas, con Analítica, Muro y Admin en «Vistas». *Nota*: toca la arquitectura de información, no el mundo visual, y requiere decisión humana porque cambia rutas visibles.

**C-19 · P2 · Cierre guiado a 390: la acción final queda fuera de vista**
- *Hecho*: el diálogo ocupa la pantalla. Los metadatos en mono ocupan 3 líneas y la primera vista termina en el paso 3 («Notas de cierre»), sin «Cancelar» ni «Confirmar resolución» (`cierre-guiado-390-dark.png`).
- *Refinamiento*: un pie de acciones `sticky` dentro del diálogo y metadatos en sans o en 2 líneas (ID corto, tipo con etiqueta y la hora debajo).

**C-20 · P3 · Móvil: el pie muestra atajos de teclado y «En vivo (SSE)»**
- *Hecho*: «Atajos J/K navegar A atender C resolver / buscar» y «SSE» aparecen a 320 y 390 px (`login-390x844-dark.png`, `login-dialogo-expirado-320x440-light.png`; `App.svelte:385-389`).
- *Refinamiento*: ocultar los atajos por debajo de 768 px y cambiar «En vivo (SSE)» por «En vivo».

**C-21 · P3 · Muro a 1024 × 768: no cabe en una vista**
- *Hecho*: la página mide unos 828 px y la cinta queda bajo el pliegue (`muro-1024x768-*`). R8 solo lo exige a 1920, por eso es P3.

### Foco 3 · Consistencia entre pantallas

**C-22 · P2 · Tres estilos de chip de severidad**
- *Hecho*:
  - Consola, Analítica y Admin: `.sev`, en mayúsculas, con punto y fondo tintado («● CRÍTICA»).
  - Guardia: `.severity` propia, con mayúscula inicial, contorno y sin punto («Crítica»), con hex de respaldo (`GuardMobile.svelte:244-249`).
  - Muro: texto rojo «Crítica» con barra lateral (`Wall.svelte:160`).
- Evidencia: `monitoreo-detalle-1440x900-light.png`, `guardia-alertas-390x844-light.png` y `muro-1920x1080-light.png`.
- *Refinamiento*: un solo `.sev`, con variante de tamaño para el muro y la franja lateral de «sin atender» como modificador común (esto resuelve también el hallazgo `side-tab` del detector).

**C-23 · P2 · Mismo dato con nombres y formatos distintos**: detalle en la tabla del §5. Lo más visible:
- `resolvedInShiftCount` se llama «Cerradas en el turno» en `KpiStrip.svelte:50` y «Resueltas en el turno» en `room-data.ts:37` y `GuardMobile.svelte:206`.
- La meta se escribe «meta [5 min]» en `KpiStrip.svelte:45` y «Meta: 5 min» en el muro.
- La edad se muestra como «hace 18 min» o como «18:42».

**C-24 · P2 · Filtros con dos lenguajes de estado activo**
- *Hecho*: los segmentos rectangulares (Todos, Abiertas, En progreso, Resueltas) marcan el activo solo con borde. Las píldoras (Todas, Críticas, Sin atender, Mías, Simulaciones) lo marcan con relleno y negrita. Aparecen apiladas, con «Todos» y «Todas» activos a la vez, y «Resueltas» salta de línea a 1440 en una columna de 300 px (`historico-1440x900-*`, `guardia-historico-*`). Los periodos de Analítica usan el lenguaje de los segmentos.
- *Refinamiento*: un solo estado activo (fondo `--selected`, peso 600 y `aria-pressed`) para los dos grupos, con etiquetas visibles «Estado» y «Vista».

**C-25 · P2 · Estados vacíos e Histórico de escritorio**
- *Hecho*: «Selecciona una incidencia de la cola para ver el detalle.» aparece en una caja con el texto pegado al borde, porque `.placeholder` no tiene regla (`Console.svelte:625`). El panel derecho, con su propio vacío, sí tiene padding. Ambos se ven lado a lado en `historico-1440x900-*`. Además, la lista del Histórico se queda en 300 px con unos 700 px vacíos en el centro.
- *Opinión*: el Histórico es consulta de registros y gana con densidad de tabla.
- *Refinamiento*: dar padding a `.placeholder` (o reutilizar el vacío de `ContextPanel`). En Histórico sin selección, que la lista ocupe la columna central.

**C-26 · P3 · Doble navegación en escritorio**
- *Hecho*: el pie repite la navegación superior sin «Administración» (`App.svelte:377-384`). Se ve en `analitica-1440x900-*`, `admin-auditoria-1440x900-light.png` y `login-1440x900-light.png`.
- *Refinamiento*: a partir de 768 px, ocultar la nav del pie y conservar el estado en vivo.

**C-27 · P3 · Login dentro del chrome completo**
- *Hecho*: en la página de login el encabezado sigue mostrando «Iniciar sesión», Voz, Avisos y Actualizar. La marca TM aparece dos veces (encabezado y sobre la tarjeta). La contraseña usa el placeholder «••••••••», que parece un valor guardado (`Login.svelte:52`; `login-1440x900-light.png`, `login-390x844-dark.png`).
- *Refinamiento*: en `/login`, ocultar el CTA del encabezado y la segunda marca, y dejar la contraseña sin placeholder.

**C-28 · P3 · Títulos de diálogo dispares**
- *Hecho*: «Resolver incidencia» va a unos 18 px en peso 600. «Iniciar sesión» en el diálogo de sesión expirada va a 14 px en peso regular (`login-dialogo-expirado-320x440-light.png`).
- *Refinamiento*: un estilo común de título de diálogo con `--type-section`.

### Foco 4 · Mantenibilidad del CSS (solo donde se nota en lo visual)

**C-29 · P2 · Tokens definidos y casi sin uso**
- *Hecho*: `app.css:68-77` define `--type-*` y `--radius-*`, pero en `src/` hay 35 `font-size: 13px`, 18 de 12px, 8 de 15px y 7 de 11px, más 26, 22, 28, 32 y 10 px sueltos. `var(--type-` aparece 12 veces, solo en Admin, Analytics, Login, Wall y AuditLogView, y nunca en Console, Detail, GuardMobile ni KpiStrip. Hay 20 `border-radius: 6px` literales.
- *Efecto visible*: el valor de los KPIs es 26 px en la consola (`KpiStrip.svelte:128-130`), mientras el token `--type-kpi` es de 28 px. El `h2` de Guardia es de 22 px y no coincide con ningún token. Hay tamaños de 11–13 px mezclados dentro de una misma tarjeta (C-03).
- *Refinamiento*: migrar por archivo, empezando por Console, Detail, GuardMobile y KpiStrip. Es lo que más se mira.

**C-30 · P2 · Hex fuera de tokens con efecto real o latente**
- *Hecho*: `#2563eb` (C-08). Los colores de respaldo de `OpenAlertsMap.svelte:36-39,174-176` y `GuardMobile.svelte:233,246-249` forman otra paleta (ordinaria `#657c9a`, gris azulado, frente al token verde): si el token falla, la severidad cambia de color.
- *Refinamiento*: quitar los respaldos (los tokens están siempre en `:root`) o igualarlos a los tokens.

**C-31 · P3 · Artefacto de borde en la tira de KPIs al envolver**
- *Hecho*: cada tarjeta lleva `border-right` (`KpiStrip.svelte:93`) y solo `:last-child` lo quita (`:97-99`). En los anchos donde la tira envuelve queda una línea suelta en el borde derecho, que parece una barra de scroll (recorte de `guardia-historico-390x844-light.png`, `monitoreo-detalle-768x1024-light.png`). `justify-content: center` (`:85`) desalinea las filas de las dos columnas.
- *Refinamiento*: rejilla con `gap: 1px` sobre fondo `--line`, o `display: grid` con separadores por columna, y alineación arriba.

**C-32 · P3 · Márgenes desalineados a 1920**
- *Hecho*: el encabezado empieza en x=40 y el contenido de Monitoreo en x=80 (`monitoreo-detalle-1920x1080-*`). R1 pide márgenes laterales alineados.
- *Causa*: `.console` usa `max-width: 1840px` con `padding-inline: 40px` (`Console.svelte:662` y `:713-716`), frente a `--shell-width` (`app.css:79`).
- *Refinamiento*: que `.console` use `width: var(--shell-width)` sin padding horizontal propio.

### Transversales menores

**C-33 · P3 · Texto con restos técnicos**
- «1 pasos» (`Admin.svelte:240`).
- Una referencia interna «(#4)» en la nota del catálogo (`Admin.svelte:223`).
- El código crudo `tive_unavailable` en Conciliación (`Admin.svelte:305`; `login-dialogo-expirado-320x440-light.png`).
- Placeholders de desarrollo «TEMP_HIGH», «dev-1» y «S1» en Filtros avanzados (`Console.svelte:525-535`; no visibles en las capturas porque el panel está plegado).
- Separador «pasos·» sin espacio.

**C-34 · P2 · Conteos de la cola que no cuadran**
- *Hecho*: las píldoras muestran `openCount` por vista (`Console.svelte:391`) y la línea de estado dice «5 en lista», que son los elementos cargados (`:515`). En la captura se lee «Todas 4» junto a «5 en lista». Que todas las píldoras digan 4 es cosa del fixture, que devuelve los mismos KPIs.
- *Refinamiento*: nombrar la unidad («4 abiertas») o contar el mismo conjunto.

**C-35 · P3 · Detalle: título vacío de significado y separadores huérfanos**
- *Hecho*: con el tipo nulo, el `h1` dice «Sin tipo» (`detalle-sin-ubicacion-*`). Cuando la línea se parte, empieza con «· Abierta» (`monitoreo-detalle-390x844-*`, `-768x1024-light.png`).
- *Refinamiento*: como `h1` de respaldo, el ID del rastreador con «Tipo no disponible» en muted. Separadores con `::before` dentro de cada elemento o `gap` en lugar de «·» suelto.

---

## 4. Índice por pantalla

| Pantalla | Capturas revisadas | Hallazgos |
|---|---|---|
| Monitoreo y detalle (escritorio) | 1920, 1440 y 1024 en claro y oscuro; 768 en claro | C-01, C-02, C-03, C-04, C-05, C-06, C-07, C-08, C-09, C-10, C-31, C-32, C-34 |
| Monitoreo y detalle (móvil) | 390 en claro y oscuro | C-11, C-12, C-18, C-35 |
| Detalle sin ubicación | 390 en claro, 360 en oscuro | C-11, C-35 |
| Guardia Alertas | 390 en claro, 360 en oscuro | C-12, C-14, C-22 |
| Guardia Mapa | 390 en claro, 360 en oscuro | C-09, C-15 |
| Guardia Histórico (y `historico-390`) | 390 en claro, 360 en oscuro | C-13, C-24, C-31 |
| Guardia Turno | 390 en claro, 360 en oscuro | C-23 |
| Modo muro | 1920 y 1024 en claro y oscuro | C-09, C-15, C-16, C-17, C-21, C-22, C-23 |
| Histórico (escritorio) | 1440 en claro y oscuro | C-01, C-24, C-25 |
| Analítica | 1440 en claro y oscuro | C-08, C-17, C-26 |
| Admin (Auditoría, Catálogo) | 1440 claro (auditoría), 1440 oscuro (catálogo) | C-26, C-33 |
| Login, sesión expirada y credenciales inválidas | 1440 claro, 390 oscuro, 320 × 440 claro, 390 × 440 oscuro | C-12, C-20, C-27, C-28, C-33 |
| Cierre guiado | 1440 claro, 390 oscuro | C-06, C-17, C-19 |

---

## 5. Inconsistencias entre pantallas

| Concepto | Consola | Guardia | Muro | Otras |
|---|---|---|---|---|
| Chip de severidad | «● CRÍTICA», mayúsculas, tintado | «Crítica», contorno, sin punto | «Crítica» en texto rojo con barra | Analítica y Admin igual que la consola |
| Resueltas en el turno | «Cerradas en el turno:» | «Resueltas en el turno» (Turno), «Cerradas en el turno:» (Histórico) | «Resueltas en el turno», en verde | — |
| Meta de atención | «meta [5 min]» | «meta [5 min]» | «Meta: 5 min» | Detalle «Meta de atención: 5 min», Analítica «Meta: 5 min» |
| Edad de la alerta | «hace 18 min» | «18:42» (mm:ss) | «18:42» | — |
| Etiquetas de KPI | Con dos puntos («Abiertas:») | Con dos puntos (Histórico), sin ellos (Turno, en lista) | Sin dos puntos | Analítica con dos puntos |
| Tipo de alerta | Etiqueta del catálogo | Etiqueta del catálogo | Código crudo en inglés | Analítica mezcla los dos; cierre guiado crudo; Admin muestra ambos (correcto) |
| Navegación inferior en móvil | Monitoreo, Histórico, Analítica y Muro (texto) | Alertas, Mapa, Histórico y Turno (ícono y texto) | — | — |
| Filtro activo | Píldora rellena + segmento con borde | Ídem | — | Analítica: segmento con borde |
| Casillas de protocolo | Nativas de 13 px | — | — | Cierre guiado: 20 px con acento |
| Color de serie en gráficas | Detalle: azul `#2563eb` | — | — | Analítica: `--accent` |
| Título de diálogo | «Resolver incidencia» 18/600 | — | — | Sesión expirada: «Iniciar sesión» 14/400 |
| Margen lateral a 1920 | Contenido a 80 px | — | 40 px | Encabezado 40 px |

*Advertencia de fixtures*: los nombres de dispositivo (`TIVE-OMNI-0142` frente a `TIVE-PRUEBA-OMNISOURCE-0142`) y las etiquetas de tipo («Detención de envío» frente a «Envío detenido») vienen de fixtures distintos por pantalla, así que no se juzgaron como inconsistencias de la UI.

---

## 6. Lo que funciona y hay que conservar

- **Mono tabular para IDs, relojes y lecturas.** `23.4 °C`, `18:00` y el reloj del muro se leen sin esfuerzo y no bailan al actualizarse. Hay que conservarlo y limitarlo a datos (C-03).
- **Contraste de texto alto en los dos temas.** Muted sobre panel da 8,6:1 en oscuro y 7,9:1 en claro, sin grises lavados. La paleta oscura (`#10171a` / `#182226`) es apta para turnos largos.
- **Severidad con punto y texto, no solo color.** En la consola, Analítica y Admin, el chip «● CRÍTICA» cumple R11 y es el modelo a extender (C-22).
- **Cierre guiado.** Los pasos están numerados, los resultados son tarjetas de radio con descripción y el aviso «Quedan 2 pasos pendientes. Puedes continuar» guía sin bloquear. La nota «se guarda la resolución local; la sincronización con Tive se muestra por separado» da tranquilidad en el momento de más riesgo.
- **Guardia Alertas.** El resumen «1 crítica sin atender» va arriba, la franja de sin atender va acompañada de texto y «Ver detalle» ocupa todo el ancho con 44 px. La barra inferior con ícono, etiqueta y estado activo con fondo es correcta.
- **Login.** Propósito, formulario y retorno al tablero público aparecen en el orden de R7. «Correo o contraseña incorrectos» y «Tu sesión expiró» se distinguen y el foco se ve claramente.
- **Objetivos táctiles de 44 px** en chips, botones y enlaces de la lista del mapa (`OpenAlertsMap.svelte:180`).
- **La navegación lateral de Admin** con descripción por sección («Quién hizo qué y cuándo») es un buen patrón de reconocimiento.

---

## 7. Señales de alerta por persona

Personas del rubric para dashboard y admin (Alex y Sam), más Casey por el foco móvil pedido. No hay PRODUCT.md, así que no se inventan personas propias del proyecto.

- **Alex (usuario experto)**: los atajos J/K/A/C/«/» existen y están documentados en el pie, pero al pulsar J/K la cola no marca la fila actual (C-01). A 1024, al abrir una incidencia la cola desaparece y no puede saltar a la siguiente con la vista (C-02). Lee «Tipo» dos veces en cada tarjeta (C-03).
- **Sam (accesibilidad)**: los marcadores de mapa en oscuro tienen 1,24:1 (C-15). Las casillas nativas de 13 px en Protocolo son un objetivo pequeño (C-06). A distancia o con baja visión, el muro a 16 px no se lee (C-16). A favor: lector de pantalla con `aria-current="page"` correcto en la fila, foco visible y severidad con texto.
- **Casey (móvil, una mano)**: el encabezado ocupa una cuarta parte de la pantalla (C-12). En Histórico tiene que desplazarse más allá de KPIs y 9 filtros para ver una resolución (C-13). En el cierre, «Confirmar resolución» queda fuera de vista (C-19). Lee «18:42» como una hora (C-14). La barra inferior cambia según la ruta (C-18).

---

## 8. Preguntas para considerar

- ¿El muro debería mostrar menos (KPIs y críticas) a mayor tamaño, y dejar el mapa como apoyo en lugar de protagonista?
- ¿En móvil, la Guardia es *la* aplicación o una vista más? Si es la aplicación, debería tener una sola barra inferior y un encabezado mínimo.
- ¿La franja `sel-strip` sobra cuando el encabezado del detalle está visible, o debería aparecer solo al desplazarse?
- ¿Por qué el Histórico de escritorio usa el layout de la cola en vivo y no una tabla?

---

## 9. Lo que no se pudo comprobar

- **Estados ausentes en las capturas**: hover y foco en tarjetas de la cola; el resaltado de llegada nueva (`new-arrival`) y la píldora de salto (#19); el panel de Avisos y Voz abierto; «Filtros avanzados» desplegado; el aviso de audio (`AudioNotice`, señalado por el detector); webhook desconectado o «Reconectando»; errores de carga y «desactualizado» en el muro; el diálogo de cierre con validación de notas vacías (no se sabe si «Confirmar resolución» se deshabilita); la vista de Analítica sin datos o con error; el modo con sesión de monitorista en móvil («Atender» en Guardia).
- **Tamaños sin capturas para algunas pantallas**: el cierre guiado a 768 y la Guardia a más de 390. No se revisaron las capturas de Analítica, Admin y muro a 360/390/768 por presupuesto (quedan 100 sin abrir).
- **Comportamiento en vivo**: CLS, animaciones, `prefers-reduced-motion`, el teclado virtual real (la captura de 390 × 440 lo simula) y si la barra fija tapa el foco al desplazarse.
- **Contrastes**: solo se midió el de marcadores y texto muted con muestreo de píxeles y tokens. No se ejecutó axe.
- **Teselas**: son simuladas y con patrón repetido. El impacto de C-09 y C-15 con OSM real se infiere, porque las teselas de OSM también son claras, pero no se verificó.
- **Detector en URL**: no se ejecutó `detect <url> --viewport` porque la app no se levantó, por instrucción.

---

## 10. Tabla de todos los hallazgos

| ID | P | Heurística | Dónde | Qué | Arreglo |
|---|---|---|---|---|---|
| C-01 | P1 | 1, 6, 7 | Cola, escritorio | Selección invisible (`aria-current` page/true) | Igualar el selector y añadir una marca no cromática |
| C-02 | P1 | 7, 8 | Monitoreo 768–1279 | Columna vacía de 300 px con detalle | Rejilla de una pista o cola visible a 1024 |
| C-03 | P2 | 8 | Tarjeta de cola | «Tipo» igual al título; prosa en mono | Quitar el duplicado; mono solo para IDs |
| C-04 | P2 | 8 | Tarjeta de cola | «Sin atender» pesa menos que «En progreso» | Invertir el énfasis |
| C-05 | P2 | 8 | Detalle | Severidad y evento repetidos en franja y cabecera | Un solo chip; franja `sticky` |
| C-06 | P2 | 4, 5 | Protocolo | Casillas nativas de 13 px frente a 20 px | Reutilizar el estilo del diálogo |
| C-07 | P2 | 4 | Lecturas | Pestañas pegadas | Espacio y estilo segmentado |
| C-08 | P3 | 4 | Gráfica del detalle | Azul `#2563eb` fuera de la paleta | `--accent` o tokens por serie |
| C-09 | P2 | 8 | Mapas en oscuro | Teselas claras deslumbran | Filtro de atenuación en oscuro |
| C-10 | P3 | 8 | Encabezado | El webhook parece un campo | Chip ajustado al contenido |
| C-11 | P1 | 8 | Detalle ≤480 | Sin margen lateral | `padding-inline: var(--shell-gutter)` |
| C-12 | P1 | 8 | Móvil global | Encabezado del 25–28 % del alto | Una fila; acciones al menú |
| C-13 | P1 | 8, 2 | Guardia Histórico | Sin registros en la primera vista | Ocultar KPIs; título y filtros compactos |
| C-14 | P2 | 2, 4 | Guardia Alertas | «18:42» ambiguo | «hace 18 min» |
| C-15 | P1 | 1, 4 | Mapas en oscuro | Marcadores a 1,24:1 | Tokens de pin saturados, borde y forma |
| C-16 | P1 | 8 | Muro 1920 | Escala de escritorio | Subir la tipografía y reequilibrar regiones |
| C-17 | P1 | 2, 4 | Muro, Analítica, cierre | Códigos de API en inglés | Etiquetas del catálogo |
| C-18 | P2 | 4 | Móvil | Dos barras inferiores | Unificar en la de Guardia |
| C-19 | P2 | 3 | Cierre a 390 | Acción final fuera de vista | Pie `sticky` |
| C-20 | P3 | 10 | Pie en móvil | Atajos y «SSE» visibles | Ocultar por debajo de 768 |
| C-21 | P3 | 8 | Muro 1024 | No cabe en una vista | Compactar en altura |
| C-22 | P2 | 4 | Consola, Guardia y muro | Tres chips de severidad | Un solo `.sev` |
| C-23 | P2 | 4, 2 | KPIs | Nombres y formatos distintos | Un solo glosario |
| C-24 | P2 | 4, 6 | Filtros | Dos lenguajes de estado activo | Un estado activo y grupos etiquetados |
| C-25 | P2 | 8 | Histórico | Vacío sin padding; centro vacío | Padding; lista en el centro |
| C-26 | P3 | 8 | Escritorio | Doble navegación | Ocultar la nav del pie |
| C-27 | P3 | 8, 5 | Login | Chrome completo; doble marca; placeholder de puntos | Simplificar `/login` |
| C-28 | P3 | 4 | Diálogos | Títulos dispares | Estilo común |
| C-29 | P2 | 4 | CSS | Tokens `--type` y `--radius` sin uso | Migrar Console, Detail, Guard y KPI |
| C-30 | P2 | 4 | CSS | Paleta de respaldo en hex | Quitarla o igualarla |
| C-31 | P3 | 8 | KpiStrip | Borde suelto al envolver | Rejilla con `gap` |
| C-32 | P3 | 4 | 1920 | Márgenes de 40 frente a 80 px | `.console` con `--shell-width` |
| C-33 | P3 | 2, 9 | Admin y filtros | «1 pasos», «(#4)», `tive_unavailable`, placeholders de desarrollo | Corregir el texto |
| C-34 | P2 | 5, 1 | Cola | «Todas 4» junto a «5 en lista» | Unidad explícita |
| C-35 | P3 | 2 | Detalle | `h1` «Sin tipo»; «·» huérfano | Título de respaldo; separadores con CSS |

**Recuento**: P0 = 0 · P1 = 8 (C-01, C-02, C-11, C-12, C-13, C-15, C-16, C-17) · P2 = 16 · P3 = 11. Total: 35.

**¿Exige rediseño?** No. Todo cabe en «refinar conserva». La excepción a valorar es C-18 (barra inferior única en móvil), que cambia la arquitectura de navegación aunque no el aspecto. Necesita decisión humana.

**Comandos de Impeccable sugeridos** (para el leader; no se ejecutaron):
- `adapt` para C-02, C-11, C-12, C-13, C-16, C-18, C-19 y C-21.
- `polish` para C-01, C-04 a C-07, C-25, C-31 y C-32.
- `clarify` para C-14, C-17, C-23, C-33 y C-34.
- `typeset` para C-03, C-16 y C-29.
- `colorize` para C-09 y C-15, en modo refinamiento.
- `extract` para C-22 y C-29 (componente `.sev` y tokens).
- `polish` al final.

---

## 11. Notas de ejecución

- **Slug del objetivo**: `src` (`critique-storage slug apps/web/src`).
- **Lista de ignorados**: no existe `.impeccable/critique/ignore.md`.
- **Independencia de las evaluaciones**: la evaluación A se hizo en este contexto y se cerró (puntajes y hallazgos anotados en el scratchpad) antes de ejecutar el detector. La B fue el detector por CLI. Es una ejecución delegada de solo lectura, sin subagentes, de ahí el banner.
- **Detector por CLI**: `impeccable detect --json src` desde `apps/web`, con código de salida 2: 2 hallazgos `side-tab`. No hubo escaneo por URL ni viewports (la app no se levantó).
- **Visibilidad en navegador, inyección de overlay y live-server**: no se usaron, por instrucción del leader.
- **Snapshot**: no se guardó en `.impeccable/critique/` (ejecución delegada). No hay tendencia previa.
- **Archivos temporales**: recortes, borrador de A y JSON del detector en el scratchpad de la sesión. Se borraron al terminar.
- **Archivos tocados en el repo**: solo este reporte.

Questions skipped: delegated run
