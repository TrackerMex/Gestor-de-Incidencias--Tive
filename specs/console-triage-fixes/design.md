---
feature: "console-triage-fixes"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[console-triage-fixes]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Son tres correcciones independientes. Cada una se puede implementar y commitear por separado.

## Decisiones técnicas

### 1 · KPI «Más antigua sin atender» — API, capa infrastructure (R1, R2)

- **Solo cambia la consulta de `DrizzleDashboardRepository.getKpis`.** Hoy hay tres subconsultas independientes (`oldestId`, `oldestOpenedAt` y `oldestTarget`). Cada una repite `WHERE status = 'open' ORDER BY openedAt DESC, id DESC LIMIT 1` sobre el CTE filtrado `"f"`. Se sustituyen por **una sola fila de origen**: la incidencia `open` de `"f"` ordenada por `openedAt ASC, id ASC` con `LIMIT 1`. De esa fila salen el `id`, la apertura y el tipo de alerta. La meta se obtiene con un `LEFT JOIN` a `alert_catalog` por ese tipo. Así ID, apertura y meta no pueden volver a divergir (R1). La consulta sigue siendo un único SQL agregado sobre los mismos filtros (`filteredFromWhere`) y la misma regla de simulación, como exige #14 R2.
- **Desempate `id ASC`.** Es determinista y no depende del orden de inserción. Además coincide con el final de la cola: la lista pagina por `openedAt DESC, id DESC`, así que la más antigua es la última incidencia `open` de esa lista.
- **`elapsedMinutes` y `overTarget` se siguen calculando en TypeScript**, con el `now` inyectado. La regla no cambia: `targetMinutes ≠ null ∧ elapsed ≥ target` (R2). El tipo de alerta de la incidencia es el que ya da el `LATERAL` de `"al"`: la fase abierta primero (`ORDER BY is_closed`).
- **No cambian** `dashboard/domain/dashboard-types.ts` (`DashboardKpis`), `application/`, las rutas ni `apps/web/src/lib/api.ts`. El contrato es idéntico.
- **Consumidores (R3).** `KpiStrip.svelte`, `GuardMobile.svelte` y `lib/room-data.ts` (`wallKpis`) solo pintan `oldestUnattended` y no necesitan cambios. R3 es una red de seguridad e2e que lo confirma. Guardia solo muestra el dato cuando hay críticas sin atender, así que la siembra debe incluir alguna incidencia crítica.

### 2 · Refresco del detalle — web (R4–R8)

**Dónde se usa `checkedSteps` hoy.** Vive solo en `Detail.svelte`, donde alimenta las casillas, el contador «N de M pasos» y la barra de progreso. Además se pasa como `initialChecked` a `GuidedCloseDialog.svelte`, que lo copia al montarse o al cerrarse sin resolver. No se persiste en ningún sitio. Solo llega al servidor dentro de la resolución, como `protocol.steps[{ id: 'step-<i>', checked }]`, que construye `CloseDraft.prepare` en `lib/guided-close.ts`.

**Origen del fallo.** Cada señal del `DashboardStream` de `App.svelte` incrementa `reloadToken`. El `$effect` de `Detail.svelte` llama entonces a `load()`, que pone `view = { kind: 'loading' }`. Con eso se desmonta todo el detalle (casillas, foco, gráfica) y, al terminar, la vista reinicia `checkedSteps` a `false`. `refreshAll()`, que se llama tras atender, observar, reprogramar, resolver o un `409`, pasa por el mismo camino.

- **Regla pura de conciliación en `apps/web/src/lib/protocol-marks.ts` (nuevo).** Es una función sin Svelte ni E/S.
  - Entrada: los pasos mostrados, las marcas actuales y los pasos nuevos. Salida: las marcas alineadas con los pasos nuevos.
  - Identidad de un paso: `(texto exacto, ordinal entre textos idénticos)`.
  - Se prueba con `node:test` en `protocol-marks.test.ts` (R5). Sigue el patrón establecido de lógica pura en `lib/` con su test al lado, como `arrival-select.ts` y `guided-close.ts`: el frontend no tiene capa de dominio propia.
- **`load()` de `Detail.svelte` distingue dos modos** según la vista muestre ya un detalle con el mismo `id`:
  - **Carga inicial o cambio de incidencia.** Funciona como hoy: estado de carga y todas las marcas a `false` (R6). `Console.svelte` ya monta de nuevo `Detail` con `{#key selectedId}`. Aun así, `Detail` guarda el `id` del detalle mostrado y reinicia las marcas si el `id` cambia sin montarse de nuevo.
  - **Refresco de la misma incidencia.** No se toca `view` mientras la petición está en curso. Al llegar la respuesta correcta, se sustituyen detalle y telemetría y se concilian las marcas **con las que haya en ese momento**, de modo que sobreviven las hechas durante la petición (R4, R5).
    - Si la petición falla con algo distinto de un `404` del detalle, se conserva la vista y se activa un estado de «refresco fallido» que muestra el aviso de R7 con `role="status"` y «Reintentar».
    - Con un `404` del detalle se pasa a «Incidencia no encontrada».
    - Con `not_found` o `invalid_request` de la telemetría se mantiene el camino actual: detalle actualizado y telemetría `null`, con las marcas conciliadas.
- **Se conserva el guardián `requestId`.** Solo la respuesta más reciente actualiza la vista, las marcas o el aviso, así que una respuesta atrasada no pisa una posterior.
- **Foco y DOM (R4).** Como la vista no sale de la rama de datos, el `{#each}` del protocolo reutiliza sus nodos y el foco no se pierde. La gráfica uPlot debe redibujarse con los datos nuevos sin crear una segunda instancia (ver riesgos).
- **Cierre guiado (R8).** `GuidedCloseDialog.svelte` no cambia. Con las marcas conservadas, la primera apertura del diálogo ya las recibe por `initialChecked`. R8 protege la cadena completa: detalle → diálogo → `POST` de resolución.
- **`App.svelte` y `lib/sse.ts` no cambian.** Todas las señales siguen refrescando el detalle, que es lo que mantiene viva la telemetría (#11 R10). Lo que cambia es que el refresco ya no es destructivo.

### 3 · Fila seleccionada en la cola — web (R9, R10)

- **Se mantiene el marcado `aria-current="page"`** en el enlace de la fila (`Console.svelte`). Es el valor correcto para un enlace a la URL actual, coincide con la navegación de cabecera, Guardia y Administración, y ya lo verifica `ui-console.spec.ts::R2: la seleccionada se marca con aria-current`.
- **La regla de selección pasa a los estilos con alcance de `Console.svelte`**, junto a `.q-row:hover` y `.q-row.new-arrival`. Hay un problema de especificidad. La regla global de `app.css` (`.q-row[aria-current…]`, 0,2,0) pierde frente a `.q-row:hover` con la clase de alcance de Svelte (0,3,0), y `.q-row.new-arrival` (0,3,0) pisaría su `box-shadow`. Por eso se declaran juntas, en este orden:
  - seleccionada en reposo;
  - seleccionada bajo el puntero, que conserva `--selected`;
  - seleccionada y `new-arrival` a la vez, con ambas sombras combinadas: barra izquierda de 4 px y anillo de 2 px.
  
  Se elimina de `apps/web/src/app.css` la regla muerta `.q-row[aria-current="true"]` (~L276–279), para que haya una sola fuente.
- **La marca es fondo `var(--selected)` más una barra con `box-shadow: inset 4px 0 0 var(--accent)`.** Se usa sombra interior y no borde para que no se desplace el contenido. Así se respeta la regla de #20 de no mover geometría al cambiar de estado. 4 px está en la escala de #20. El foco no se toca: contorno de 2 px de `--focus` con 2 px de separación, fuera de la fila.
- **Contraste**, calculado con los tokens vigentes de `app.css`:

  | Par | Oscuro | Claro | Lectura |
  |---|---|---|---|
  | `--accent` frente a `--selected` | 6.72:1 | 6.61:1 | La barra es la marca necesaria (≥3:1) |
  | `--accent` frente a `--panel` | 9.77:1 | 7.61:1 | La barra se distingue de las filas vecinas |
  | `--selected` frente a `--panel` | 1.45:1 | 1.15:1 | El fondo solo refuerza; no basta por sí mismo |
  | `--selected` frente a `--hover` | 1.16:1 | 1.01:1 | Por eso el puntero no puede ser lo único que cambie |
  | `--text` / `--muted` sobre `--selected` | 10.05 / 5.92 | 14.05 / 6.86 | El texto de la fila mantiene ≥4.5:1 |
  | `--crit` (`.age-late`) sobre `--selected` | 6.60:1 | 8.41:1 | La antigüedad vencida sigue legible |

- **Visibilidad.** Por debajo de 1280 px, con selección, `Console.svelte` oculta la cola (`.console.has-selection .col-queue { display: none }`). La marca solo se ve a 1280 px o más. En Guardia (≤480 px) el detalle se abre a pantalla completa.

### Convención de tests

Los tests nombran el R-id con el número de la feature, por ejemplo `describe('R1 (#21): …')`. Así no se confunden con el `R2` de #14 que ya vive en `dashboard-kpis.integration.test.ts`, ni con los R-ids de otras features en los e2e.

## Archivos afectados

| Archivo | Capa / ámbito | Cambio | Requisitos |
|---|---|---|---|
| `apps/api/src/dashboard/infrastructure/drizzle-dashboard-repository.ts` | API · infrastructure | `getKpis` toma ID, apertura y meta de una única fila: la `open` más antigua, con `id ASC` | R1, R2 |
| `apps/api/src/dashboard/infrastructure/dashboard-kpis.integration.test.ts` | API · test de integración | Nuevos bloques `R1 (#21)` y `R2 (#21)` con varias abiertas. El test de #14 R2 no se toca | R1, R2 |
| `apps/web/src/lib/protocol-marks.ts` (nuevo) | web · lógica pura | Conciliación de marcas por texto y ordinal | R5 |
| `apps/web/src/lib/protocol-marks.test.ts` (nuevo) | web · unitario `node:test` | Casos de la regla | R5 |
| `apps/web/src/pages/Detail.svelte` | web · página | `load()` en dos modos, conciliación al aplicar la respuesta y aviso de refresco fallido | R4–R8 |
| `apps/web/src/pages/Console.svelte` | web · estilos con alcance | Reglas de selección (reposo, puntero y alta). El marcado no cambia | R9, R10 |
| `apps/web/src/app.css` | web · estilos globales | Se elimina la regla muerta `.q-row[aria-current="true"]` | R9 |
| `apps/web/tests/console-triage-fixes.spec.ts` (nuevo) | web · e2e Playwright | API y Postgres reales con el patrón de `r10-live.spec.ts`. Incluye `page.route` para retener o fallar el detalle | R3–R10 |
| `apps/web/tests/screenshots/**` | evidencia | Capturas regeneradas si cambian | R11 |

**Sin cambios:**
- `dashboard/domain/*`, `dashboard/application/*`, `dashboard.routes.ts`;
- `apps/web/src/lib/api.ts`, `lib/sse.ts`, `lib/guided-close.ts`, `lib/room-data.ts`;
- `App.svelte`, `KpiStrip.svelte`, `GuardMobile.svelte`, `GuidedCloseDialog.svelte`;
- los contratos de API y SSE.

### Técnicas de verificación previstas

- **R1–R2 (integración).**
  - Sembrar las aperturas **relativas a `now`** (por ejemplo, hace 120 min y hace 60 min) para que `elapsedMinutes` y `overTarget` sean deterministas. Incluir dos tipos de catálogo con metas distintas (amplia y corta) y un tipo sin entrada.
  - Incluir una incidencia `in_progress` y una simulación más antiguas que todas.
  - Incluir dos `open` con el mismo `opened_at` para el desempate.
  - Incluir una consulta con `alertType` que deje fuera a la más antigua.
- **R3 (e2e).**
  - Siembra: dos incidencias críticas `open`, una de hace unas 3 h y otra de hace unos 10 min.
  - Monitoreo a 1440 px muestra `3 h 0X m` en la franja.
  - `/muro` y Guardia (390 px) muestran una duración de unos 180 minutos en el formato `mm:ss` de `duration()`.
  - Hay que usar expresiones regulares tolerantes a un minuto de deriva.
- **R4 (e2e).**
  - Antes de la señal, marcar con `page.evaluate` la sección «Protocolo» con un atributo `data-` e instalar un `MutationObserver` que registre si aparece «Cargando…».
  - Provocar la señal insertando una lectura (`readings` dispara el `NOTIFY` de `0006_dashboard-notify.sql`) y esperar el texto «Última lectura» nuevo.
  - Comprobar que el atributo sigue, que el observador no registró nada y que `document.activeElement` es la misma casilla.
- **R5 (e2e).**
  - Cambio de protocolo: hacer `UPDATE alert_catalog SET protocol_steps = …` (no emite señal) y después insertar una lectura para provocar el refresco.
  - Marca durante la petición: retener con `page.route` la siguiente petición `GET /api/dashboard/incidents/<id>`, marcar un paso, liberar la petición y comprobar la marca.
- **R7 (e2e).** `page.route` responde `503` una vez a `GET /api/dashboard/incidents/<id>`.
- **R8 (e2e).** Abrir la sesión de monitorista con el patrón de `ui-extensions.spec.ts`. Leer el cuerpo de `POST …/resolve` con `page.waitForRequest`.
- **R9 y R10 (e2e).**
  - Leer `getComputedStyle` de la fila (`background-color`, `box-shadow`, `outline`) en reposo, con `hover()` y con `focus()`, y compararlo con los tokens resueltos en `:root` para cada tema.
  - Para `new-arrival`, reutilizar el escenario de `prototype-extras-console.spec.ts` («sin detalle abierto el alta visible solo se resalta»).

## Alternativas descartadas

### KPI (R1, R2)
- **Cambiar solo `DESC` por `ASC` en las tres subconsultas.** Corrige el caso, pero deja tres fuentes independientes que pueden volver a divergir en un cambio futuro. Se prefiere una sola fila.
- **Elegir por la meta** (la más vencida o la de menor margen). Lo descarta la decisión del humano del 2026-12-09.
- **Elegir en TypeScript tras cargar todas las abiertas.** Rompe el SQL agregado de #14 R2 y escala peor.
- **No desempatar o depender del orden físico.** No es determinista y haría inestables los tests y la UI.

### Refresco del detalle (R4–R8)
- **Filtrar las señales SSE por incidencia.** `StreamSignal` es `'ready' | 'reconnect' | 'invalidate'` y no lleva ID. Cambiarlo altera el contrato de #11, que queda fuera de alcance. Además, las lecturas nuevas del dispositivo sí deben refrescar la telemetría del detalle.
- **No refrescar el detalle con SSE.** Rompe #11 R10 (`r10-live.spec.ts`: «una lectura nueva actualiza el detalle»).
- **Conservar las marcas por índice.** Falla al reordenar, añadir o quitar pasos en el catálogo (#12), y marcaría pasos equivocados.
- **Persistir las marcas** (`localStorage` o servidor). Es una decisión de producto nueva (pregunta 1) y cambia los contratos.
- **Subir el estado de las marcas a `Console` o `App`.** Añade acoplamiento sin beneficio: `Detail` ya es el dueño, y `{#key}` reinicia correctamente al cambiar de incidencia.

### Selección (R9, R10)
- **Cambiar el enlace a `aria-current="true"`.** `"page"` es el valor semánticamente correcto para el enlace a la URL actual, y el test existente lo exige.
- **Solo el fondo `--selected`.** Queda por debajo de 3:1 frente a `--panel` y es prácticamente igual que `--hover` en tema claro (1.01:1).
- **Borde izquierdo real (`border-left`).** Desplaza el contenido 4 px al seleccionar e incumple la regla de #20 de no mover geometría.
- **Anillo o contorno completo.** Se confunde con el foco (contorno de 2 px de `--focus`) y con el resaltado de alta (anillo de 2 px de `--accent`).
- **Un token o color nuevo.** Está fuera del aspecto aprobado en #20.
- **Corregir solo el selector en `app.css`.** Pierde por especificidad frente a `.q-row:hover` y `.q-row.new-arrival` con alcance de Svelte.

## Riesgos

- **Capturas.** Las capturas se **escriben**, no se comparan (`page.screenshot`), así que el cambio se ve en el diff de git. Cambiarán las tomadas a 1280 px o más con un detalle abierto y la cola visible:
  - Seguro: `tests/screenshots/ui-redesign/monitoreo-detalle-1440x900-{light,dark}.png` y `monitoreo-detalle-1920x1080-{light,dark}.png`.
  - Probable: `tests/screenshots/cierre-guiado-{claro,oscuro}.png` (1280 px), `detalle-tive-live.png` (1440 px) y `main-sesion-{claro,oscuro}.png`, si llevan un detalle abierto.
  - Las de 360 a 1024 px no deberían cambiar.
  
  El implementer las regenera con los specs existentes (`ui-redesign-a.spec.ts`, `ui-extensions.spec.ts`, `audit-tive-live.spec.ts`), lista las que cambian en `progress/impl_console-triage-fixes.md`, y el humano las revisa (R11).
- **Gráfica uPlot.** Hoy se recrea tras «Cargando…». Si se mantiene montada, su efecto debe redibujar o sustituir los datos sin duplicar instancias ni fugar listeners. Hay cobertura indirecta en `r10-live.spec.ts`, y el reviewer debe comprobarlo a mano con varias señales seguidas.
- **Carreras.** Puede haber refrescos solapados y marcas hechas durante la petición. Se mitiga conciliando al aplicar la respuesta y conservando `requestId`. Un fallo atrasado no debe mostrar el aviso si ya llegó una respuesta correcta posterior.
- **Atajos A y C.** `onConsoleAttend` y `onConsoleResolve` reintentaban durante varios frames mientras la vista se recargaba. Con la vista estable deberían acertar al primer intento. Deben seguir verdes `r12-keyboard.spec.ts` y `ui-console.spec.ts`.
- **Edición del texto de un paso en el catálogo.** La marca de ese paso se pierde, porque cuenta como paso nuevo. Está aceptado y queda explícito en R5.
- **Reloj en los tests de integración.** Las aperturas absolutas del pasado (como en el test de #14) dan `elapsedMinutes` enormes. Para R2 hay que sembrar fechas relativas a `now`.
- **Tiempos del SSE en e2e.** Antes de afirmar algo, hay que esperar una evidencia del refresco (la lectura nueva o la fila nueva) con los plazos de `r10-live.spec.ts`. No se usan esperas fijas.
- **Gate del harness.** `init.sh --harness-only` rechaza `spec_ready` hasta que el humano marque la aprobación con fecha. Es lo esperado.
