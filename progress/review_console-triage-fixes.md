# review: console-triage-fixes (#21, TIV-21)
Fecha: 2026-12-09
Rama: `TIV-21-console-triage-fixes` · diff revisado `91145d0..4c33132` (commits `993ed2f`, `fc7af8b`, `e4b73ed`, `75b163f` y `4c33132`)
Veredicto: **APROBADO**

> La aprobación cubre el código, los tests y la trazabilidad. La aprobación final de las 8 capturas de R11 es del humano. Mi juicio sobre ellas está en «Capturas (R11)» y no condiciona este veredicto.

## Checklist C2 — Estado coherente
- [x] Solo 1 feature in_progress (#21). Las demás están en `done`, `spec_ready` (#4 y #22) o `pending` (#23).
- [x] `progress/current.md` describe la sesión activa de #21 (implementer: done; reviewer: en curso).

## Checklist C3 — Arquitectura
- [x] domain sin imports de infrastructure. No cambian `dashboard/domain/*` ni `dashboard/application/*`, y `architecture.test.ts` sigue en verde.
- [x] repositories/contratos en domain son interfaces puras. `DashboardKpis` no cambia.
- [x] application depende de interfaces, no implementaciones. Sin cambios.
- [x] infrastructure sin lógica de negocio. El cambio de la API se queda en `DrizzleDashboardRepository.getKpis` (SQL). `overTarget` sigue calculándose como antes, con el `now` inyectado. En web, `lib/protocol-marks.ts` sigue el patrón de lógica pura en `lib/` con su test al lado (`arrival-select.ts`, `guided-close.ts`).

## Checklist C4 — TDD
- [x] Cada R<n> tiene al menos un test que lo nombra: `R1 (#21)` y `R2 (#21)` en `dashboard-kpis.integration.test.ts`; `R5 (#21)` en `protocol-marks.test.ts`; `R3`–`R10 (#21)` en `console-triage-fixes.spec.ts` (14 tests). R11 se verifica, como pide la spec, con la ejecución de `./init.sh` y el listado de capturas.
- [x] Hay un commit por grupo de requisitos (R1–R3 en `993ed2f`, R4–R8 en `fc7af8b`, R9–R10 en `e4b73ed`), no uno solo para todo. Es el criterio aceptado en revisiones anteriores (`review_audible-alerts.md`). El rojo previo está documentado en el reporte. Además, comprobé leyendo los tests que habrían fallado con el `DESC` anterior (ver «Verificación de R1 y R2»).

## Checklist C5 — Trazabilidad
- [x] `traceability.md` no tiene filas «pendiente» (la palabra solo aparece en la línea de la regla). Cada test referenciado existe, nombra su R-id y salió en verde en mi ejecución.
- [x] Los commits siguen el formato `fix(console-triage-fixes): <desc> (R…)`. El de capturas es `test(web): … (#21, TIV-21)`, como evidencia de R11.

## Checklist C6 — Spec aprobada
- [x] `requirements.md` tiene `status: approved` y la casilla «Aprobado por humano (fecha: 2026-12-09)» marcada. La aprobación (`2cf5f85`) es anterior al primer commit de implementación (`993ed2f`), y el diff de la feature no toca `requirements.md`.

## Checklist C7 — Sin código huérfano
- [x] Se eliminó la regla muerta `.q-row[aria-current="true"]` de `apps/web/src/app.css`. Ahora la única fuente de la marca de selección es `Console.svelte:1020-1027`. No queda ningún selector de `aria-current` sobre `.q-row` fuera de `Console.svelte`, y el `.chip[aria-current="true"]` de `app.css` es de los chips, no de la cola.
- [x] Las tres subconsultas `DESC` de `getKpis` se sustituyeron por el CTE `"o"`; no queda ninguna.
- [ ] N/A — no se elimina ningún archivo, así que no hay tests de archivos borrados.

## Verificación por punto

### 1 · R1 y R2 (SQL) — correcto
- **Una sola fila de origen** (`drizzle-dashboard-repository.ts:234-241`): `SELECT "id","openedAt","alertType" FROM "f" WHERE "status"='open' ORDER BY "openedAt" ASC, "id" ASC LIMIT 1`, con `LEFT JOIN alert_catalog` por `alert_type`. `oldestId`, `oldestOpenedAt` y `oldestTarget` salen de `"o"` (L251-253), así que no pueden divergir.
  - `alert_catalog.alert_type` es `UNIQUE` (`0007_alert-catalog.sql`). El `LEFT JOIN` da como mucho una fila, y las subconsultas escalares no pueden fallar con «more than one row».
  - `response_target_minutes` es `NOT NULL`, así que `target` solo es `null` si el tipo no tiene entrada, como dice R2.
- **`overTarget`** (L278): `row.oldestTarget !== null && elapsedMinutes >= row.oldestTarget`. `elapsedMinutes` se calcula una sola vez (L261-262).
- **Filtros, contrato y simulación:** el CTE `"f"` sigue usando `filteredFromWhere(f)` sin cambios, con la misma exclusión de simulaciones por vista. La forma de la respuesta no cambia, y un test la fija con `Object.keys`.
- **Los tests nuevos habrían fallado con el `DESC` anterior.** Lo comprobé leyendo la siembra de cada test:
  - R1 «elige la open más antigua»: el `DESC` devolvía `OPEN_NEWEST` (`0c…03`), no `OPEN_OLDEST`.
  - R1 con filtro `alertType=SHOCK`: devolvía `OPEN_NEWEST`, no `OPEN_MIDDLE`.
  - R1 empate: devolvía `OPEN_NEWEST`. Además, el test inserta primero el id mayor, así que un `id DESC` habría devuelto `fa…`, y no depende del orden físico.
  - R2: los tres casos esperan la más antigua (`2a…`, `3a…`, `4a…`), y el `DESC` devolvía la más reciente (`2b…`, `3b…`, `4b…`).
  - R1 «sin open → null» pasaba ya y queda como guarda, como declara el reporte.

  No lo ejecuté contra el código viejo porque habría que tocar código de la aplicación en el árbol de trabajo. La lectura basta: en cada caso el ID esperado no es la `open` más reciente de su siembra.
- El test de #14 R2 no cambia (solo el `import` añade `afterEach`).

### 2 · R4–R8 (`Detail.svelte`) — correcto, sin carreras
Revisado con la skill `svelte-core-bestpractices`.
- **Refresco frente a carga** (L202-243): `refreshing = detail()?.id === id`, decidido al llamar.
  - Con el mismo `id` no toca `view`. No pasa por `loading` y la rama de datos no se desmonta. Por eso el `<section aria-label="Protocolo">`, las casillas y el foco se conservan.
  - Con otro `id` o sin detalle: `loading`, `checkedSteps = []` y `refreshFailed = false` (R6). `Console.svelte:629` vuelve a montar `Detail` con `{#key selectedId}`, y la comparación por `id` cubre el caso sin montarse de nuevo.
- **Las marcas se concilian al llegar la respuesta** (L227-229). Se usan `detail()?.protocolSteps`, los pasos mostrados en ese momento, y `checkedSteps`, las marcas actuales, que incluyen las hechas durante la petición. Las marcas se asignan antes que `view` en el mismo tick, así que la plantilla nunca ve detalle y marcas desalineados.
- **Guardián `requestId`:** las ramas de éxito, de error de la telemetría y de error general comprueban `current !== requestId` antes de escribir `view`, `checkedSteps` o `refreshFailed`. Así, una respuesta o un fallo atrasado no pisa uno posterior, y un fallo atrasado no muestra el aviso.
- **Aviso de R7** (L478-483). El texto es exacto: «No se pudo actualizar el detalle. Se muestran los últimos datos recibidos.», con `role="status"` y un botón «Reintentar» que llama a `load()` por el camino del refresco.
  - Se retira en el siguiente éxito (L231).
  - El `404` del detalle va a «Incidencia no encontrada» (L234-236).
  - Con `not_found` o `invalid_request` de la telemetría: detalle actualizado, marcas conciliadas y `telemetry: null`, de modo que «Lecturas» muestra su «Reintentar».
- **Escenarios de carrera revisados:**
  1. **Señal durante un refresco en curso:** la primera respuesta se descarta y la segunda concilia con las marcas de ese momento. Si la primera era la carga inicial, la segunda también lo es (`detail()` es `null`), sin nada que perder.
  2. **Marca durante la petición:** sobrevive. Lo cubre el e2e `R5 (#21)` con la respuesta retenida. Con el código viejo la casilla desaparecía; si se conciliara con una foto tomada al pedir, la marca se perdería.
  3. **Cambio de incidencia con una respuesta pendiente:** la instancia vieja se desmonta por `{#key}`. Si no, `requestId` descarta la respuesta y la nueva carga reinicia las marcas.
  4. **uPlot:** el `$effect` de L389-460 destruye la instancia en su limpieza antes de cada nueva ejecución. Hay una sola instancia a la vez.
- **Comprobación manual de uPlot (riesgo pedido por `design.md`).** Un spec temporal en el scratchpad, fuera del repo, contra una base propia y sin credenciales de Tive, provocó 8 señales seguidas con intervalos de 30 y 250 ms.
  - Resultado: 1 `.uplot` y 1 `canvas` en «Lecturas», y el mismo número neto de listeners de `window` antes y después (`resize:1`, `dppxchange:2`…), así que no hay fugas.
  - Además, «Cargando…» no se mostró nunca y la marca del paso 2 se conservó.
- **R8:** `GuidedCloseDialog` recibe `initialChecked={checkedSteps}` y no cambia. El e2e comprueba «2 de 3 pasos», las casillas y `protocol.steps[].checked` en el `POST …/resolve`.

### 3 · `protocol-marks.ts` — correcto
Es una función pura, sin Svelte ni E/S. No muta sus entradas (`readonly`; construye un `Set` y un array nuevos, y un test lo verifica). La identidad de un paso es `${ordinal}\0${texto}`, con el ordinal contado entre textos idénticos. Los 8 casos unitarios cubren todo lo que pide la spec: igual, reordenado, añadidos, retirados, editado, duplicados, marcas incompletas y sin mutación.

### 4 · R9 y R10 (CSS) — correcto
- **Una sola fuente:** `Console.svelte:1020-1027`. Con el alcance de Svelte, `.q-row[aria-current='page']` (0,3,0) gana a `.q-row:hover` y a `.q-row.new-arrival` (0,3,0) por ir después. `…:hover` y `…].new-arrival` (0,4,0) cubren la seleccionada bajo el puntero y con alta a la vez; con las dos a la vez, gana la regla de la alta, que conserva barra y anillo.
- **La barra no desplaza nada:** es `box-shadow: inset 4px 0 0`, y el e2e compara `contentInset`, `padding-left` y `border-left` con los de las filas no seleccionadas.
- **El foco no se toca:** el `:focus-visible` global de `app.css:110` aplica el contorno de 2 px de `--focus` con 2 px de separación, y no añade fondo ni barra a una fila no seleccionada.
- **Contraste**, recalculado con los tokens de `app.css`:

  | Par | Oscuro | Claro |
  |---|---|---|
  | `--accent` frente a `--selected` | 6,72:1 | 6,61:1 |
  | `--accent` frente a `--panel` | 9,77:1 | 7,61:1 |

  El e2e de R9 lo vuelve a comprobar en tiempo de ejecución en ambos temas.
- **El truco del e2e de R10 (añadir `new-arrival` a mano) es legítimo y suficiente:**
  - `tasks.md` lo prevé.
  - La clase es la misma que renderiza `Console.svelte:579`, y los estilos que se comprueban son los calculados por las reglas reales.
  - Alta y selección en la misma fila es inalcanzable con datos reales: `decideVisualSelect` devuelve `ignore` si la alta es la seleccionada (`arrival-select.ts:45`), y una selección manual borra el resaltado (`Console.svelte:465`). La regla combinada es defensiva.
  - El resaltado de **otra** fila con un detalle abierto sí es alcanzable (origen `api`, `gap`, edición o diálogo abierto), y es justo lo que simula el test.
  - Un e2e aparte comprueba una alta **real** sin detalle abierto.

### 5 · Alcance — correcto
- El diff toca solo los archivos de «Archivos afectados» de `design.md`.
- No cambian `GuidedCloseDialog.svelte`, `App.svelte`, `lib/sse.ts`, `lib/api.ts`, `ContextPanel.svelte`, `KpiStrip.svelte`, `GuardMobile.svelte` ni `room-data.ts` (lo confirma `git diff --stat`).
- No se añaden tokens ni colores. El aviso de R7 usa `--panel2`, `--line` y `--hover`.
- Nada de «Fuera de alcance»: sin persistencia de marcas, sin indicador de «actualizando» y sin cambios en el contrato del SSE.

### 6 · Capturas (R11) — juicio del reviewer; la aprobación es del humano
- **El commit `75b163f` contiene exactamente las 8 PNG listadas.** No se coló ninguna de las 25 de ruido (`analitica-*`, `ui-redesign/admin-conciliacion-*`, `ui-redesign/analitica-*` y `login-dialogo-expirado-*`).
- **Comparé cada una con `git show 91145d0:<ruta>`** (copias en el scratchpad de la sesión):
  - `cierre-guiado-{claro,oscuro}`: la diferencia se limita a la fila seleccionada de la cola, bajo el velo del diálogo. En claro, una franja de 4×182 px: solo la barra. En oscuro, 216×182 px: barra y fondo. Corresponde a R9.
  - `main-{claro,oscuro}` y `main-franja-oscuro`: la fila seleccionada muestra `--selected` y la barra de `--accent`; antes no tenía ninguna marca. El resto de la diferencia son horas de la gráfica y de la bitácora (reloj). El KPI no cambia: en esas siembras solo hay una `open`, o todas son de la misma antigüedad. Corresponde a R9.
  - `main-sesion-{claro,oscuro}` y `detalle-tive-live`: R9, y además R1. El KPI pasa de «3 h 00 m · meta [30 min]» en rojo a «5 h 00 m» sin meta, porque la `open` más antigua (`22222222`, «Sin tipo») no tiene entrada en el catálogo. Por eso la franja mide 6 px menos y la página pasa de 1655 a 1649 px de alto.
- **Ruido a señalar al humano:** en la nueva `main-sesion-claro.png`, la tesela del mapa sale gris (no se pintó a tiempo) en lugar del verde de la versión anterior. Es ajeno a #21. En mi ejecución el mapa vuelve a variar, igual que la hora.
- **Estabilidad:** mi ejecución de `./init.sh` reescribió las 8 capturas. Frente a `75b163f`, la columna de la cola (x < 441) y la franja de KPIs salen idénticas; las diferencias quedan en el detalle y el mapa (horas y teselas), así que la marca y el KPI nuevo son reproducibles. Después restauré todas las PNG a `HEAD` (`git checkout -- apps/web/tests/screenshots`) para no dejar ruido en el árbol de trabajo.

### 7 · Hallazgo del implementer (capturas de #20 parte B sin generador) — confirmado, no bloquea
- **Confirmado:** ningún spec versionado escribe `apps/web/tests/screenshots/ui-redesign/monitoreo-detalle-*`. Tampoco `historico-*`, `guardia-*`, `cierre-guiado-{390,768,1440}-*` ni `detalle-sin-ubicacion-*` de `ui-redesign/`.
  - `ui-redesign-a.spec.ts:143-232` escribe solo `analitica`, `admin-*`, `login*` y `muro`.
  - `ui-extensions.spec.ts:118-125` escribe en `screenshots/`, no en `ui-redesign/`.
  - Esas PNG entraron como evidencia estática en `29ae9e0` (#20 parte B), y siguen mostrando la fila seleccionada sin marca: lo comprobé en `monitoreo-detalle-1440x900-dark.png`.
- **Por qué no bloquea el cierre de #21:**
  1. R11 exige regenerar las capturas versionadas «en su ruta actual» con los specs que las escriben. Para esas no existe ninguno, y crearlo cae fuera de los archivos que fija `design.md`. La afirmación de `design.md` («Seguro: `monitoreo-detalle-*`») partía de un supuesto falso sobre `ui-redesign-a.spec.ts`.
  2. La evidencia de R9 queda cubierta igualmente: 8 capturas regeneradas a 1280 y 1440 px en ambos temas, más los e2e R9 y R10 con estilos calculados en ambos temas.
  3. Ese hueco es deuda previa de #20.
- **Recomendación para el leader:** #22 `design-system` (R5 y R6) tomará como referencia de la fase 0 la matriz completa de `ui-redesign/`, `monitoreo-detalle` incluida. Conviene dejar explícito que esa fase 0 **regenera** esos PNG sobre el código con #21 (y #23) integrado, y que no los da por buenos tal como están: hoy son anteriores a #21.

## Observaciones (no bloqueantes)
1. **Live region montada con su contenido** (`Detail.svelte:478-483`). El contenedor `role="status"` solo existe mientras hay fallo. Algunos lectores de pantalla no anuncian una región viva que se inserta ya con su texto. La spec se cumple al pie de la letra, y el implementer explicó por qué no lo deja montado (un hueco de 16 px en la columna flex). Si se quiere el anuncio garantizado, habría que tener la región montada de forma permanente, sin ocupar espacio.
2. **Dependencia implícita del efecto de carga** (`Detail.svelte:245-253` y `204`). `load()` lee `view` (vía `detail()`) en su parte síncrona, dentro del `$effect`, así que el efecto pasa a depender de `view` en esa ejecución. Es inocuo: el guardián `seen` impide recargar, y en la ejecución siguiente la dependencia desaparece. Envolver la lectura en `untrack` lo dejaría explícito.
3. **`{#each}` del protocolo sin clave** (`Detail.svelte:558`). Es intencionado, para reutilizar los nodos (R4). Si el catálogo reordena los pasos durante un refresco, el foco se queda en la misma posición y no sigue al paso. Las marcas sí se alinean bien. R4 no cubre ese caso.
4. **Paso «después de la señal» del e2e de R9** (`console-triage-fixes.spec.ts:412-415`). Espera la respuesta de la lista, no su render. La comprobación es poco exigente en ese paso, pero la marca se deriva de `selectedId` en un `{#each}` con clave, así que no hay riesgo real.
5. **`main-sesion-claro.png`** incluye un cambio de tesela del mapa ajeno a #21 (ver punto 6).

## Output de ./init.sh
Ejecución propia, completa y sin argumentos desde la raíz, el 2026-12-09 sobre `21c8921` (el código de la app es idéntico a `4c33132`). Sin `COMPOSE_ENV_FILES`. Salió en verde a la primera, sin `EADDRINUSE`. Se quitaron los códigos de color, los ✔ de cada test y los avisos de gates repetidos.

```
══════════════════════════════════════════
  INIT — Tive · Gestor de Incidencias (Harness SDD)
══════════════════════════════════════════
✅ node / pnpm / docker / graphify disponibles
✅ .env encontrado · DATABASE_URL definida
✅ Dependencias instaladas (0 s)
✅ Archivos del harness presentes · feature_list.json válido
⚠️  Feature en progreso: console-triage-fixes
✅ Feature 'console-triage-fixes' supera los gates para in_progress   (y las 22 restantes para su estado)
✅ STATUS.md sincronizado con feature_list.json
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
apps/api test:              ℹ tests 413 · pass 413 · fail 0
apps/web test (node:test):  ℹ tests 94 · pass 94 · fail 0
apps/web test (Playwright): 153 passed (5.7m)      ← incluye los 14 de console-triage-fixes.spec.ts y los axe de Monitoreo con detalle
tests/ raíz:                ℹ tests 24 · pass 24 · fail 0
apps/web test:integration:  ℹ tests 0
apps/api test:integration:  ℹ tests 181 · pass 181 · fail 0   ← incluye R1 (#21) y R2 (#21)
tests/ raíz integración:    ℹ tests 4 · pass 4 · fail 0
✅ Tests pasados (393 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
svelte-check: COMPLETED 393 FILES 0 ERRORS 0 WARNINGS 0 FILES_WITH_PROBLEMS
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
EXIT 0
```

Tras marcar #21 como `done` en `feature_list.json` y sincronizar `STATUS.md`, `./init.sh --harness-only` da: «Feature 'console-triage-fixes' supera los gates para done», «STATUS.md sincronizado con feature_list.json» y «Estado del harness verificado (20/23 features completadas)», con `EXIT 0`.
