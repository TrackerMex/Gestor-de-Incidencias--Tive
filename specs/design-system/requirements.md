---
feature: "design-system"
status: approved     # draft | approved
tags: [harness, spec]
---

# Requisitos — [[design-system]]

> Feature #22 · TIV-22 · prioridad P2. Ordena el design system del frontend **sin cambiar el aspecto aprobado en [#20](../ui-redesign/design.md)**. Parte del [inventario del design system](../../progress/ui_diagnostico/03_inventario_design_system.md) (§3 arquitectura objetivo, §4 plan por fases; allí esta feature se llama «#21») y del [resumen del diagnóstico](../../progress/ui_diagnostico/00_resumen.md) (§3 y §4).
> Notación EARS. Cada requisito tiene un id único R<n>, inmutable una vez aprobado. Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]] para las reglas de capas. Esta feature solo toca la presentación web (`apps/web`); no cambia la API ni ningún contrato.
> Los tests nombran el R-id con el número de la feature: `R1 (#22): …`.
> Las cifras del inventario son orientativas. Las líneas base se miden en la fase 0, después de #21 y #23, sobre el código ya formateado (R6, R9).

## Decisiones del humano (2026-12-09), vinculantes

1. **Alcance sin cambio visual:** fase 0 (red de seguridad), 1 (tokens), 2 (adopción de tokens), 3 (componentes base) y 5 (reglas y control automático). La fase 4 (consolidación visual) queda fuera y va en features posteriores, por lotes y con aprobación humana.
2. **Tailwind 4** = Preflight + puente `@theme` de los tokens. Los estilos siguen en `<style>` y usan tokens. Nada de utility-first.
3. **Nombres de token:** se conservan los actuales (`--panel`, `--muted`, `--crit`…) como capa semántica, con primitivos debajo y alias en `@theme`.
4. **Regresión:** huella de estilos computados (estados de ui-redesign, 6 anchos × 2 temas, referencia JSON versionada) y comparación de capturas PNG con referencia.

## Correspondencia con los criterios de aceptación

| Criterio (`feature_list.json`) | Requisitos |
|---|---|
| Una suite compara estilos computados (6 anchos × 2 temas) y PNG con referencias versionadas y falla ante cualquier diferencia; `ui-theme.spec.ts` deja de leer el texto de las reglas CSS | R1–R8 |
| Tokens en capas (primitivos → semánticos → alias `@theme`) definidos una sola vez en `app.css`, sin colores literales vivos en `.svelte` ni `.ts` | R10–R13 |
| Los `<style>` usan tokens en lugar de los literales que valen lo mismo; los valores fuera de escala quedan listados | R14–R16 |
| Componentes base (al menos Button, SeverityBadge y Dialog) que reproducen exactamente cada aspecto actual | R17–R20 |
| Cero cambios visuales; los tests existentes siguen verdes | R23, con R2–R5 en cada fase |
| Reglas documentadas en `docs/` y un control automático contra literales en las categorías cerradas | R9, R21, R22 |
| Orden del humano (2026-12-09): #22 va después de #21 y de #23 `alias-and-format` | Precondiciones, R6, R9 y R24 |

## Precondiciones

Orden decidido por el humano el 2026-12-09: #21 → #23 → #22.

- **#21 `console-triage-fixes` cerrada (`done`).**
  - Cambia la fila seleccionada de la cola (regla de `app.css` ~L276 y estilos de `Console.svelte`) y las capturas de Monitoreo con detalle.
  - Las referencias de la fase 0 (R2–R6) se generan **después** de ese cierre, para que ya incluyan su cambio.
- **#23 `alias-and-format` cerrada (`done`).**
  - Introduce el alias `@/` (→ `apps/web/src`) con su hook de resolución para Node.
  - Formatea todo el código con Oxfmt (comillas simples, punto y coma y 120 columnas) y añade `pnpm fmt:check` a `./init.sh`.
  - Las referencias de la fase 0 (huellas y capturas) y la línea base del control (R9) se toman sobre el código ya formateado. Así, el formateo masivo no se mezcla con ninguna diferencia de #22.
- **El manifiesto** registra el commit de origen (R6).
- **Una fase tras otra, en orden 0 → 1 → 2 → 3 → 5.** Las fases 1, 2, 3 y 5 se miden contra las referencias de la fase 0 y no las modifican (R23).

## Términos

- **Matriz de estados.** Los 136 estados de `apps/web/tests/screenshots/ui-redesign/`:
  - **108 de la matriz principal:** 9 vistas × 6 anchos (360×800, 390×844, 768×1024, 1024×768, 1440×900 y 1920×1080) × 2 temas. Las vistas son `monitoreo-detalle`, `historico`, `analitica`, `admin-usuarios`, `admin-catalogo`, `admin-auditoria`, `admin-conciliacion`, `login` y `muro`.
  - **28 suplementarios:**
    - `guardia-{alertas,mapa,historico,turno}` a 360×844 y 390×844, en ambos temas (16);
    - `cierre-guiado` a 390, 768 y 1440 px, en ambos temas (6);
    - `detalle-sin-ubicacion` a 360×844 y 390×844, en ambos temas (4);
    - `login-invalido-expirado-390x440-dark` y `login-dialogo-expirado-320x440-light` (2).
- **Huella estática, huella de interacción e instantánea de tokens:** se definen en R2, R3 y R4.
- **Referencias:** las huellas, la instantánea de tokens y el manifiesto, en `apps/web/tests/visual/`, y los PNG en su ruta actual de `apps/web/tests/screenshots/`.
- **Entorno de referencia:** el Chromium de Playwright que fija `pnpm-lock.yaml`, con el perfil `Desktop Chrome` (DPR 1), en el sistema donde se generaron las referencias. El manifiesto lo registra (R5, R6).
- **Sin cambio visual.** Huella estática, huella de interacción, valores de los tokens existentes y PNG idénticos a las referencias. Se mide con el tamaño de letra predeterminado del navegador (16 px) y zoom al 100 %. Que los tokens en `rem` escalen cuando el usuario cambia su tamaño de letra es la intención de #20 y no cuenta como cambio.
- **Tipos de token según el contexto.**
  - **Independiente del contexto:** resuelve al mismo valor en ambos temas, en todos los anchos y con o sin movimiento reducido. Son `--space-*`, `--radius-*`, `--type-*`, `--touch-target`, `--z-*` y las familias.
  - **Dependiente del contexto:** los colores (cambian con el tema), `--shell-gutter` (cambia con el ancho) y `--motion-*` (valen 0 ms con movimiento reducido, `app.css` ~L488).
- **Control de diseño:** el script de R9.
  - **Categoría cerrada:** su cuenta debe ser 0.
  - **Categoría con trinquete:** su cuenta por archivo no puede subir, y cada aparición está listada en la línea base.

## Requisitos funcionales

### Fase 0 — Red de seguridad

- **R1**: WHEN se ejecuta la suite web de `apps/web` (`pnpm test`), THE SYSTEM SHALL renderizar cada estado de la matriz desde pruebas versionadas, con datos simulados y deterministas, y aplicar en cada uno las comprobaciones actuales de #20: desplazamiento horizontal de 1 px como máximo y ninguna violación axe `serious` o `critical`.
  - **Condiciones de renderizado:**
    - `/api/**` interceptado, sin API ni Postgres;
    - reloj fijo, SSE simulado y teselas locales;
    - fuentes cargadas (`document.fonts.ready`);
    - `reducedMotion: 'reduce'`, animaciones desactivadas y cursor de texto oculto.
  - **Parte B sin generador.** Hoy `ui-redesign-a.spec.ts` genera 86 de los 136 estados. Los otros 50 (Monitoreo con detalle, Histórico, Guardia, cierre guiado y detalle sin ubicación) salieron de un script no versionado (`progress/impl_ui-redesign-b.md`). Esta fase les da una prueba versionada con los mismos nombres.
  - **Diferencias con la evidencia de #20.** Si un PNG generado difiere del que hoy está versionado, se lista en `progress/impl_design-system.md` con su causa: el cambio de #21, datos simulados distintos o el alto del viewport. El humano lo revisa antes de fijar la referencia.
  - **Verificación:** test `R1 (#22)` que compara el conjunto de estados renderizados con el de archivos de referencia: no falta ni sobra ninguno.
- **R2**: WHEN se renderiza un estado de la matriz, THE SYSTEM SHALL obtener su huella estática y compararla con su referencia JSON versionada, y SHALL fallar ante cualquier diferencia indicando estado, nodo, propiedad, valor esperado y valor obtenido.
  - **Nodos:** todo elemento renderizado del documento, incluidos `html` y `body`. También sus pseudoelementos: `::before` y `::after` con contenido, `::backdrop` de los diálogos modales abiertos y `::placeholder` de los campos con texto de ayuda.
  - **Clave de nodo:** ruta estructural por etiqueta y posición entre los hermanos de la misma etiqueta. No depende de las clases, de los hashes de alcance de Svelte ni del texto.
  - **Datos por nodo:**
    - una lista cerrada de propiedades computadas, que también se guarda en la referencia. El mínimo está en [[design]]: color y fondos, bordes y radios, contorno, sombras, tipografía, caja y espaciado, posición y `z-index`, flex y grid, opacidad, visibilidad, transformaciones, filtros, cursor, transiciones y animaciones;
    - su caja (`x`, `y`, ancho y alto) en coordenadas del documento.
  - **Documento:** también se comparan su ancho y su alto de desplazamiento.
  - **Familia tipográfica:** se compara por la primera familia de la lista (pregunta 3).
  - **Faltas y sobras:** un nodo que falta o que sobra es una diferencia.
  - **Verificación:** dos autopruebas `R2 (#22)`.
    - Inyectar un cambio de 1 px en el `padding` de un nodo conocido: la comparación falla y señala ese nodo y esa propiedad.
    - Cambiar solo una clase sin efecto visual: la comparación pasa.
- **R3**: WHEN se ejecuta la suite, THE SYSTEM SHALL obtener la huella de interacción de un catálogo cerrado de controles y compararla con su referencia versionada, y SHALL fallar ante cualquier diferencia.
  - **Condiciones:** 390×844 y 1440×900, ambos temas, sin movimiento reducido.
  - **Estados de cada control, cuando los tiene:**
    - reposo;
    - puntero encima;
    - foco por teclado (`:focus-visible`);
    - pulsado: botón principal del ratón abajo, sin completar el clic;
    - deshabilitado;
    - seleccionado: `aria-pressed`, `aria-current` o `.selected`.
  - **Catálogo mínimo** (detalle en [[design]]):
    - una instancia de cada regla de la tabla de migración de Button (R17);
    - chips, píldoras, botones de periodo, pestañas de sensor y modos de audio;
    - enlaces de navegación de cabecera, pie, Guardia y Administración;
    - filas de la cola: en reposo, seleccionada y `new-arrival` (#21);
    - campos de texto, selectores y áreas de texto, incluido `aria-invalid`;
    - `button.linklike` y enlaces de texto.
  - **Datos:** las mismas propiedades y la misma clave que R2, pero solo del control y sus pseudoelementos.
  - **Verificación:** autoprueba `R3 (#22)` que inyecta una regla `:hover` distinta en un control del catálogo. La comparación falla solo en el estado «puntero encima».
- **R4**: WHEN se ejecuta la suite, THE SYSTEM SHALL leer el valor resuelto en el elemento raíz de cada propiedad personalizada que `app.css` define fuera de `@theme`, y compararlo con la instantánea congelada de la fase 0.
  - **Contextos:** ambos temas, los 6 anchos de la matriz, y con y sin movimiento reducido.
  - **Congelada:** se guarda una vez, en la fase 0, y no se modifica después.
  - **Regla:** cada token de la instantánea sigue existiendo con el mismo valor en cada contexto.
    - Los tokens nuevos no forman parte de la instantánea. Los verifica R11.
    - Retirar un token solo se admite para los que apruebe la pregunta 6, listados en el propio test.
  - **Fuera:** las variables que emite Tailwind. Su efecto queda cubierto por R2 (por ejemplo, la familia tipográfica de `html`).
  - **Verificación:** test `R4 (#22)` y una autoprueba que redefine un token por script y comprueba que falla.
- **R5**: WHEN se renderiza un estado de la matriz en el entorno de referencia, THE SYSTEM SHALL comparar su captura de página completa con su PNG de referencia, píxel a píxel y sin tolerancia (0 píxeles distintos y umbral de color 0), y SHALL fallar adjuntando la referencia, el resultado y la diferencia.
  - **Referencia:** el PNG en su ruta actual, `apps/web/tests/screenshots/ui-redesign/<estado>.png`.
  - **Otro entorno:** IF el entorno de ejecución difiere del registrado en el manifiesto (versión de Playwright y de Chromium, sistema operativo y arquitectura), THEN THE SYSTEM SHALL no comparar ni escribir PNG, y SHALL anotar en la salida «capturas no comparadas: entorno distinto».
    - R2, R3 y R4 siguen siendo obligatorias (pregunta 5).
  - **Otras capturas versionadas:** las 22 de `apps/web/tests/screenshots/*.png` que escriben otras pruebas.
    - Las deterministas según R6 se comparan igual.
    - Las demás dejan de escribirse en el repositorio, y el manifiesto lista cada una con su causa.
  - **Verificación:** autoprueba `R5 (#22)` que inyecta un estilo que cambia el color de una zona visible y comprueba que falla.
- **R6**: WHEN se generan o regeneran referencias, THE SYSTEM SHALL ejecutar la matriz dos veces seguidas y aceptar las referencias solo si ambas ejecuciones dan huellas idénticas y capturas idénticas píxel a píxel.
  - **Sin determinismo:** IF un nodo o una captura difiere entre las dos ejecuciones, THEN se corrige su causa (datos, reloj o animación) o se excluye con su causa en el manifiesto.
    - Se excluye el nodo de la huella o la captura de la comparación PNG.
    - Un estado nunca queda fuera de la huella completa.
  - **Manifiesto** (`apps/web/tests/visual/manifest.json`):
    - commit de origen y hash del árbol `apps/web/src`;
    - fecha y entorno;
    - lista de estados;
    - exclusiones, con su causa.
  - **Precondición:** la orden de generación se niega a escribir referencias si #21 o #23 no están en `done` en `feature_list.json`.
  - **Verificación:**
    - la orden de actualización imprime el informe de las dos pasadas;
    - test `R6 (#22)` de coherencia del manifiesto: los estados coinciden con los archivos, toda exclusión tiene causa y el hash tiene formato válido.
- **R7**: WHILE la suite se ejecuta sin la orden explícita de actualización, THE SYSTEM SHALL no crear ni modificar ningún archivo de `apps/web/tests/visual/` ni de `apps/web/tests/screenshots/`. IF falta una referencia, THEN THE SYSTEM SHALL fallar nombrándola.
  - **Orden explícita:** un script de `apps/web/package.json` documentado en [[design]]. Por defecto, Playwright usa `updateSnapshots: 'none'`.
  - **Escritores actuales:** `ui-redesign-a.spec.ts`, `ui-a11y.spec.ts`, `audit-tive-live.spec.ts`, `ui-extensions.spec.ts` y `prototype-extras-console.spec.ts` dejan de llamar a `page.screenshot({ path })` sobre esas carpetas.
  - **Verificación:**
    - la preparación y el cierre globales de Playwright calculan el hash de ambas carpetas, y la ejecución falla si cambió;
    - test `R7 (#22)` que busca `page.screenshot` con `path` en `apps/web/tests/` y espera 0.
- **R8**: WHEN se verifica la escala base de #20, THE SYSTEM SHALL comprobarla con estilos computados de elementos renderizados, sin leer el texto de las reglas CSS.
  - **Mismas expectativas que hoy** (`ui-theme.spec.ts`, ~L55–91):
    - `body` a 14 px;
    - `.panel` con radio de 8 px;
    - un chip de filtro que no sea píldora, con radio de 6 px;
    - una etiqueta de severidad, con radio de 4 px;
    - un valor de KPI de la franja a 26 px, con una familia que empieza por «IBM Plex Mono».
  - **Ningún test** lee `document.styleSheets`, `cssRules` ni `cssText`.
  - **Verificación:**
    - el test reescrito pasa en la fase 0 y en todas las siguientes;
    - test `R8 (#22)` que busca esas tres API en `apps/web/tests/` y espera 0.
- **R9**: WHEN se ejecuta `pnpm test` (y, por tanto, `./init.sh`), THE SYSTEM SHALL ejecutar un control de diseño, sin dependencias nuevas, que cuente las apariciones de cada categoría de [[design]] por archivo de `apps/web/src`.
  - **Falla si:**
    - una categoría cerrada es mayor que 0;
    - aparece en una categoría con trinquete una entrada que no está en la línea base;
    - la línea base lista una entrada que ya no existe.
  - **Salida:** archivo, línea, categoría y valor de cada infracción. Cuando una cuenta baja, indica la orden que regenera la línea base.
  - **Línea base** (`apps/web/scripts/design-lint.baseline.json`): se mide en la fase 0, después de #21 y #23, sobre el código ya formateado. No se copia del inventario.
  - **Identidad de una entrada:** archivo, selector con los espacios normalizados, propiedad y valor. No incluye la línea, para que mover o reformatear código no la rompa.
  - **Verificación:**
    - tests unitarios `R9 (#22)` con fragmentos por categoría, con casos que deben contar y falsos positivos que no: `white-space`, `currentColor`, `transparent`, comentarios y cadenas;
    - un test que ejecuta el control sobre `apps/web/src` contra la línea base.

### Fase 1 — Tokens en capas

- **R10**: THE SYSTEM SHALL definir todos los tokens en `apps/web/src/app.css`, y solo ahí, en tres capas:
  - **Primitivos.** Cada valor de color de los temas aparece una sola vez en esta capa. Ningún archivo fuera de `app.css` los usa.
  - **Semánticos.**
    - Conservan todos los nombres actuales y su valor resuelto (R4).
    - Se definen con `var()` a primitivos. Fuera de la capa de primitivos, `app.css` no contiene literales de color.
  - **Alias en `@theme inline`.**
    - Solo contienen `var()` a tokens semánticos, sin valores literales.
    - No redefinen variables que consume Preflight (`--font-sans`, `--font-mono` y `--default-*`).
    - No reutilizan un nombre que ya tenga un token semántico.
  - **Uso de los alias:** los `<style>`, los `.ts` y las pruebas no leen nombres de alias de `@theme`.
  - **Verificación:**
    - categorías cerradas del control: color fuera de primitivos, primitivo duplicado, alias con literal o con nombre prohibido y alias leído fuera de `app.css`;
    - R4 y R23.
- **R11**: THE SYSTEM SHALL añadir, con el valor que se usa hoy, tokens semánticos para:
  - las familias Sans y Mono;
  - el tamaño y la interlínea por separado de cada rol de #20: etiqueta, interfaz, lectura, sección, título, título de escritorio, KPI y KPI de muro. `--type-*` conserva su valor compuesto actual;
  - el `z-index` de cada capa en uso: mapa, rótulo sobre el mapa, navegación de Guardia, barra inferior, menús y salto al contenido;
  - el fondo de cada diálogo, sesión y cierre guiado, con sus dos valores actuales;
  - la serie de la gráfica de Lecturas del detalle: `#2563eb` en ambos temas.
  - **Verificación:**
    - test `R11 (#22)` que compara los valores resueltos de esos tokens, en ambos temas, con los esperados de [[design]];
    - R23.
- **R12**: WHEN termina la fase 1, THE SYSTEM SHALL no contener en los `.svelte` ni en los `.ts` de `apps/web/src` literales de color ni `var()` con valor de repliegue sobre un token global.
  - **Literales de color:** hex, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklch()`, `oklab()`, `lab()`, `lch()`, `color()` y los nombres de color de CSS.
  - **Palabras permitidas:** `transparent`, `currentColor`, `inherit`, `initial`, `unset` y `none`.
  - **Cambios:**
    - se borran los repliegues muertos, en CSS y en TS;
    - las lecturas de tokens desde JS dejan de pasar un color de repliegue;
    - la serie de Lecturas y los fondos de diálogo usan los tokens de R11.
  - **Reglas sin efecto:** se eliminan dos reglas, solo si R2 y R3 no muestran diferencia; si la muestran, se conservan y se anota.
    - `:global([data-theme="light"]) .severity…` en `GuardMobile.svelte`, dos veces;
    - `nav[aria-label='Guardia móvil'] a[aria-current='page']` en `app.css`.
  - **Verificación:** categorías cerradas «color literal» y «repliegue sobre token global» a 0; R23.
- **R13**: WHEN se construye `apps/web`, THE SYSTEM SHALL emitir en el CSS compilado la definición de cada token primitivo y semántico, y cada `var(--x)` de `apps/web/src` SHALL resolver a una propiedad definida en `app.css` o en el mismo componente.
  - **Puente:** se compila `app.css` con la API de `tailwindcss` y una lista fija de candidatos (en [[design]]).
    - Cada utilidad de color, familia, tamaño de letra y espaciado genera una declaración que referencia el token semántico.
    - Los breakpoints coinciden con los cortes 390, 768, 1024, 1280, 1440 y 1920.
  - **Sin utilidades accidentales:** compilar con los nombres de clase que aparecen en las plantillas solo genera utilidades de la lista permitida, hoy solo `sr-only`.
  - **Verificación:**
    - tests `R13 (#22)` sobre el CSS de `dist/` y sobre la compilación;
    - categoría cerrada «`var()` sin definición» a 0;
    - R23.

### Fase 2 — Adopción de tokens

- **R14**: WHEN termina la fase 2, THE SYSTEM SHALL usar en las reglas de `app.css` y en todos los `<style>` el token correspondiente en lugar de cada literal que vale lo mismo que un token independiente del contexto.
  - **Categorías:**
    - espaciado (`padding`, `margin`, `gap` e `inset`) de 4, 8, 12, 16, 24, 32 y 40 px, o su equivalente en rem;
    - radios de 4, 6 y 8 px;
    - tamaños de letra e interlíneas de la escala de #20;
    - familias tipográficas;
    - 44 px en las dimensiones de un control;
    - `z-index`.
  - **Tokens dependientes del contexto.** Un literal se sustituye por `--shell-gutter`, `--motion-*` o un color de tema solo si R2 y R3 no muestran diferencia. Si la muestran, el literal se conserva y entra en la lista de R15.
  - **Forma de la declaración.** No se pasa de propiedades sueltas al atajo `font:`, ni al revés. El atajo reinicia `font-variant-numeric` y otras propiedades.
  - **Verificación:** esas categorías quedan cerradas a 0 en el control; R23.
- **R15**: WHILE un literal no coincide con ningún token (está fuera de escala) o su token depende del contexto, THE SYSTEM SHALL conservarlo sin cambios y listarlo en la línea base del control, para la consolidación visual posterior.
  - **Cada entrada** lleva archivo, selector, propiedad, valor y el paso de la escala más cercano.
  - **Sin tokens de transición** para los valores fuera de escala (pregunta 1).
  - **Verificación:**
    - el control (R9) falla si la lista y el código divergen;
    - test `R15 (#22)` que comprueba que cada entrada con trinquete informa el paso más cercano.
- **R16**: WHEN termina la fase 2, THE SYSTEM SHALL expresar en `rem` (base de 16 px) todo `font-size` y todo `line-height` con longitud que no use un token, incluidos los fuera de escala, con el mismo valor computado a 16 px (pregunta 4).
  - **Verificación:** categoría cerrada «tamaño de letra o interlínea en px» a 0; R23.

### Fase 3 — Componentes base

- **R17**: THE SYSTEM SHALL ofrecer `apps/web/src/components/ui/Button.svelte` y SHALL renderizar con él cada botón de acción de la tabla de migración de [[design]], reproduciendo su aspecto actual en todos sus estados.
  - **API:**
    - variante `primary`, `secondary` o `link`;
    - renderiza `<button>` o, con `href`, `<a>`;
    - acepta `class` y otros atributos, que aplica a su elemento raíz;
    - recibe el contenido por `children`.
  - **Aspectos actuales.** Cada aspecto que hoy difiere es un preajuste con nombre dentro del propio componente (pregunta 2).
    - Quien lo usa no lo ajusta con selectores globales hacia su interior.
    - Tampoco le pasa propiedades `--x` como atributo del componente: Svelte añadiría un elemento envoltorio.
  - **Mismo árbol:** renderiza el mismo elemento, en la misma posición, que el marcado que sustituye.
  - **Limpieza:** los selectores de la tabla de migración dejan de existir en `app.css` y en los `<style>` de páginas y componentes.
  - **Fuera:** interruptores y filtros (chips, píldoras, periodo, pestañas de sensor y modos de audio) y filas de la cola.
  - **Verificación:**
    - test `R17 (#22)` que busca los selectores de la tabla en `apps/web/src` y espera 0;
    - los e2e existentes que localizan botones por rol y nombre siguen en verde;
    - `svelte-check` sin errores;
    - R23, incluida la huella de interacción.
- **R18**: THE SYSTEM SHALL ofrecer `apps/web/src/components/ui/SeverityBadge.svelte`, que recibe la severidad (`critica`, `relevante`, `ordinaria` o nula), muestra el texto de `severityLabel()` y emite `data-severity` en minúsculas.
  - **Usos:** todas las etiquetas `.sev` (Consola, Detalle, Administración · Catálogo y leyenda de Analítica) y la `.severity` de Guardia.
  - **Aspectos:** `filled` reproduce `.sev` y `outline` reproduce la de Guardia.
  - **Mismo árbol:** en cada uso renderiza el mismo elemento que hoy (`span` o `p`) y conserva sus atributos, como `aria-hidden` en Analítica.
  - **Severidad nula:** muestra el mismo texto que esa vista muestra hoy.
  - **Limpieza:**
    - desaparecen las clases `sev-CRITICA`, `sev-RELEVANTE` y `sev-ORDINARIA`, y su construcción con `toUpperCase()`;
    - las reglas `.sev*` salen de `app.css`.
  - **Fuera:** los KPI del muro (`data-tone`), las clases de KPI, los puntos de leyenda del mapa y las clases de los pines de Leaflet.
  - **Verificación:**
    - e2e `R18 (#22)` que comprueba `data-severity` y el texto visible en cada vista;
    - categoría cerrada «clase de severidad en mayúsculas» a 0;
    - R23.
- **R19**: THE SYSTEM SHALL ofrecer `apps/web/src/components/ui/Dialog.svelte`, basado en un `<dialog>` nativo que se abre en modo modal, y SHALL renderizar con él el diálogo de sesión (`App.svelte`) y el de cierre guiado (`GuidedCloseDialog.svelte`).
  - **Se conserva de cada diálogo:**
    - ancho, relleno, borde, fondo y fondo de pantalla (`::backdrop`);
    - etiqueta accesible y foco inicial;
    - cierre con Escape y retorno del foco al control que lo abrió.
  - **Tamaños:** uno por diálogo actual, con sus valores de hoy. La unificación es de la fase 4.
  - **Verificación:**
    - los e2e existentes del diálogo de sesión (`ui-redesign-a.spec.ts`) y del cierre guiado (`ui-extensions.spec.ts` y `ops-actions.spec.ts`) siguen en verde;
    - las huellas de `cierre-guiado-*` y `login-dialogo-expirado-*`, incluido `::backdrop`, no cambian;
    - test `R19 (#22)` que comprueba que solo `Dialog.svelte` llama a `showModal()`.
- **R20**: WHEN termina la fase 3, THE SYSTEM SHALL no contener en `app.css` ni en los `<style>` selectores de atributo sobre `aria-label`. Los sustituye por clases o atributos `data-*` de la misma especificidad.
  - **Verificación:** categoría cerrada «selector por `aria-label`» a 0; R23.

### Fase 5 — Reglas y control automático

- **R21**: THE SYSTEM SHALL documentar las reglas del design system en `docs/design-system.md`, con un enlace desde `docs/conventions.md`.
  - **Contenido mínimo:**
    - las capas de tokens y el catálogo de cada token con su valor por tema;
    - las convenciones de nombres y los espacios de nombres de Tailwind que no se pueden usar;
    - qué va en `<style>` y qué en Tailwind (tabla de [[design]]);
    - la API y el uso de cada componente base;
    - las categorías del control, cerradas y con trinquete;
    - cómo regenerar la línea base;
    - cuándo se pueden actualizar las referencias: solo en features de consolidación visual y con aprobación humana.
  - **Verificación:** test `R21 (#22)` que comprueba dos cosas.
    - La tabla del catálogo coincide con los tokens de `app.css`: no falta ni sobra ninguno.
    - Cada categoría del control aparece documentada.
- **R22**: WHEN se cierra la feature, THE SYSTEM SHALL tener a 0 y marcadas como cerradas en la línea base las categorías cerradas de R10, R12, R13, R14, R16, R18 y R20, y SHALL mantener con trinquete las demás:
  - espaciado, tamaños de letra, radios y duraciones fuera de escala;
  - literales que dependen de un token dependiente del contexto;
  - media queries fuera de los cortes canónicos.
  - **Verificación:** test `R22 (#22)` sobre la línea base: cada categoría tiene el tipo esperado y las cerradas tienen 0 entradas.

### Transversal

- **R23**: WHEN se entrega cada PR de las fases 1, 2, 3 y 5, THE SYSTEM SHALL pasar R2, R3, R4, R5 y R9 contra las referencias de la fase 0, sin modificarlas, y `./init.sh` completo.
  - **Tests que fijan valores.** Siguen en verde sin cambiar sus expectativas:
    - `ui-console.spec.ts` (~L98, 26 px);
    - `ops-readonly.spec.ts` (~L87, `rgb(177, 192, 191)`);
    - `ui-login.spec.ts` (~L56, `255, 125, 125`);
    - `ui-redesign-a.spec.ts` (~L157, 44 px);
    - los de selección de la cola de #21.
  - **Ninguna diferencia se resuelve actualizando referencias.** IF un cambio produce cualquier diferencia, THEN la verificación falla y la diferencia no se resuelve actualizando referencias, subiendo la línea base ni cambiando expectativas. El implementer lo anota en `progress/impl_design-system.md` y lo devuelve al leader.
  - **Verificación:**
    - `./init.sh` del implementer y del reviewer en el entorno de referencia;
    - en cada PR de las fases 1–5, `git diff --name-only <base>...HEAD -- apps/web/tests/visual apps/web/tests/screenshots` vacío.
- **R24**: WHEN se entrega cada PR de #22, THE SYSTEM SHALL pasar `pnpm fmt:check` de #23, y los archivos que #22 crea o modifica SHALL importar los módulos de `apps/web/src` con el alias `@/`.
  - **Alcance:** los componentes de `components/ui/`, las páginas y componentes que pasen a usarlos, los helpers y specs de `apps/web/tests/` y los scripts de `apps/web/scripts/`.
  - **Importaciones relativas:** ninguna cruza más de un nivel (`../../`) ni llega a `apps/web/src` desde fuera de esa carpeta.
  - **Ejecución:** los nuevos `node --test` de `apps/web/scripts/` cargan el hook de resolución de #23, igual que el resto de invocaciones de Node.
  - **Archivos generados.** Las referencias generadas de `apps/web/tests/visual/` se excluyen del formateo en la configuración de Oxfmt, porque su formato de una línea por nodo es parte del diseño (ver [[design]]). La línea base del control se formatea con Oxfmt al escribirse.
  - **Verificación:**
    - `pnpm fmt:check` dentro de `./init.sh`;
    - test `R24 (#22)` en `scripts/tests-hygiene.test.ts` que revisa las importaciones de esos archivos.

## Fuera de alcance

- **Fase 4 completa (consolidación visual).** Cualquier cambio de aspecto, por pequeño que sea:
  - contenedor y márgenes de la consola, y detalle al ras a 390 px (D-11, UI-10, UI-15);
  - hueco de 768–1279 px con detalle abierto (UI-04);
  - escala del muro;
  - unificar la severidad en una sola apariencia;
  - tratamientos de selección y *hover* en tema claro (D-06);
  - borde de los botones secundarios y padding de las pestañas de sensor (D-05);
  - unificar valores casi iguales: 15 → 14 o 16, 26 → 28, 22 → 24, 11 y 12, cifras de 32 px, espaciado de 6, 10, 14 y 20 px, y radios de 2, 3 y 999 px (D-04, D-07);
  - color de la gráfica de Lecturas y fondo único de diálogo (D-09);
  - breakpoints atípicos (D-17);
  - peso 700 (D-21).
- **Cambiar valores.** Ni colores ni ningún otro valor de un token existente.
- **Utility-first.** No se migran `<style>` a utilidades. No se usan `@apply` ni la variante `dark:`, ni utilidades fuera de la lista permitida (`sr-only`).
- **Renombrar tokens existentes.** `--panel`…`--road2`, `--space-*`, `--radius-*`, `--type-*`, `--shell-*`, `--touch-target`, `--motion-*` y `--focus` conservan su nombre. El único retiro posible es el de la pregunta 6.
- **Arreglos del diagnóstico.** Los UI-xx, A-xx y C-xx de `progress/ui_diagnostico/`: lógica, accesibilidad, textos y aislamiento de Leaflet en `ContextPanel` (A-06, D-20). También que los lectores de tokens en JS reaccionen al cambio de tema (D-19), porque cambia lo que se ve tras alternar el tema.
- **Unificar el movimiento reducido** en una sola regla global. Cambia valores computados de transición; va con la fase 4.
- **Otros componentes base** (Tag, StatusDot, SectionHeader, Notice, EmptyState y KeyValue) y **los interruptores** (chips, píldoras, periodo y pestañas de sensor). Ver la pregunta 2.
- **Otros cambios de CSS:**
  - unificar `.sr` con `sr-only`;
  - las clases homónimas (`.card` en Detalle y en Guardia);
  - el CSS global que estiliza el interior de componentes no migrados (`.wh-pill`, `.kpi-valor`, `.q-row`…).
- **Fuentes.** No se deja de cargar Plex Sans 700 ni se revisa Plex Mono 500.
- **Otros alcances:** `forced-colors`, temas nuevos, `DESIGN.md`, navegadores distintos de Chromium y CI remota (no existe; el control corre en `./init.sh`).
- **Lo de #23.** No se configuran el alias `@/`, su hook de resolución, Oxfmt ni `fmt:check`, y no se reformatea código existente. #22 solo los usa y añade a la configuración de Oxfmt la exclusión de sus archivos generados.

## Preguntas para el humano

1. **Valores fuera de escala en la fase 2.** Las opciones son dos:
   - (a) dejarlos como literales y listarlos en la línea base del control (R15);
   - (b) crear tokens de transición con nombre, por ejemplo 15 px para los títulos de tarjeta.

   *Recomendación:* (a). Los tokens de transición fijarían con nombre valores que debe decidir la fase 4, y harían menos visible lo pendiente. La lista, con el paso de escala más cercano, ya sirve de entrada a los lotes de la fase 4. Los colores son la excepción: necesitan token (R11), porque el criterio exige 0 literales de color vivos.
2. **Componentes base mínimos.** *Recomendación:* solo los tres del criterio de aceptación.
   - **Button:** botones de acción primarios, secundarios y con aspecto de enlace.
   - **SeverityBadge:** con relleno y con contorno.
   - **Dialog.**

   Tag, StatusDot, SectionHeader, Notice, EmptyState, KeyValue y los interruptores quedan para los lotes de la fase 4. Su valor está en unificar aspectos que hoy difieren.

   Para reproducir cada aspecto actual, Button lleva preajustes con nombre dentro del propio componente, que la fase 4 irá borrando al consolidar. No se usan propiedades `--x` pasadas al componente porque Svelte las envuelve en un elemento `svelte-css-wrapper`. Eso cambia el árbol y rompe selectores como `.actions > *`.
3. **Familia tipográfica en la huella.** Hoy conviven cuatro listas de familia para Plex Sans y Plex Mono, por ejemplo `"IBM Plex Sans", system-ui, sans-serif` y `'IBM Plex Sans', sans-serif`. Unificarlas en dos tokens cambia el valor computado de `font-family`, pero no lo que se dibuja, porque Plex está empaquetada y cargada.
   - *Recomendación:* comparar `font-family` por su primera familia (R2) y dejar que la comparación PNG (R5) confirme que no cambia ningún píxel.
   - *Alternativa estricta:* mantener dos tokens Sans y dos Mono con las listas actuales.
4. **Letra en `rem`.** R16 pasa a `rem` los tamaños e interlíneas que no usan token. A 16 px el resultado es idéntico, y además respeta el tamaño de letra del usuario, como pide #20. *Recomendación:* aprobarlo. Si no se aprueba, R16 se retira y esa categoría pasa a tener trinquete.
5. **Entorno de las capturas.** Las referencias PNG solo valen en el entorno donde se generaron.
   - *Recomendación:* registrar el entorno en el manifiesto. En otro entorno, no comparar PNG y avisarlo (R5); las huellas son siempre obligatorias. El implementer y el reviewer trabajan en el mismo equipo.
   - *Alternativa:* ejecutar la suite visual en la imagen Docker oficial de Playwright de la misma versión, para que los PNG valgan en cualquier equipo con Docker. Es más robusta, pero añade una imagen y su descarga.
6. **Tokens sin uso.** `--road` y `--road2` no se usan en ningún archivo. *Recomendación:* retirarlos en la fase 1; retirar no es renombrar. Los otros siete tokens sin uso empiezan a usarse en la fase 2.
7. **Entrega por PR.** *Recomendación:* un PR por fase, cada uno con su revisión.
   - La fase 2 se divide en dos o tres PR por archivos.
   - La fase 3 lleva un PR por componente.

   La feature sigue `in_progress` hasta la fase 5. Mientras tanto no puede empezar otra feature, por la regla de una sola feature en progreso. Por eso #21 y #23 deben estar cerradas antes de empezar.
8. **Tests que fijan valores.** En las fases 0–3 no cambia ningún valor, así que esos tests no se tocan (R23). Solo se reescribe la parte de `ui-theme.spec.ts` que lee el CSSOM (R8), con las mismas expectativas. Los cambios de expectativa llegarán con los lotes de la fase 4. *Recomendación:* confirmarlo.

**Respuesta del humano (2026-12-09):** se aceptan las ocho recomendaciones tal como están redactadas (en la 5, referencias PNG ligadas al entorno donde se generan, sin imagen Docker).

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-09)
