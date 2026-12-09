# impl: console-triage-fixes
Fecha: 2026-12-09 · Feature #21 · TIV-21 · rama `TIV-21-console-triage-fixes`

Spec: `specs/console-triage-fixes/requirements.md` (`status: approved`, aprobada por el humano el 2026-12-09, con las 4 recomendaciones aceptadas). Se implementó R1–R11 tal como están redactados, sin tocar lo de «Fuera de alcance».

## Línea base (antes de cualquier cambio, mismo HEAD `91145d0`)

| Suite | Resultado |
|---|---|
| `pnpm --filter @tive/api test` | 413/413 verdes |
| `pnpm --filter @tive/api test:integration` | 174/174 verdes |
| `pnpm --filter @tive/web test` (unitarios `node:test`) | 86/86 verdes |
| `pnpm --filter @tive/web test` (Playwright) | 139/139 verdes (5,0 min) |

Nada fallaba por el código. Hubo dos problemas **de entorno**, previos y ajenos a #21:

1. **`.env` del humano no lo lee `docker compose`.** Las líneas 4, 7, 9 y 13 son títulos de sección sin `#` (por ejemplo `API (apps/api)`), y Compose 5.8.1 aborta con `unexpected character "(" in variable name`. Node (`--env-file`, `process.loadEnvFile`) sí lo tolera, así que la API, los tests de integración y Playwright funcionan. No modifiqué el `.env`. Para levantar Postgres usé un archivo temporal fuera del repo (permisos 600) con **solo** las tres líneas `POSTGRES_*` extraídas sin imprimirlas, y `COMPOSE_ENV_FILES=<ese archivo> docker compose up -d --wait`. El `./init.sh` final también se ejecutó con esa variable. **Acción para el humano:** comentar con `#` esas cuatro líneas del `.env`; sin eso, `./init.sh` falla en su primer paso de tests.
2. **Chromium de Playwright no estaba instalado** (`chromium_headless_shell-1255`): la primera pasada dio 139 fallos de 0 ms por `browserType.launch: Executable doesn't exist`. Lo instaló `pnpm --filter @tive/web exec playwright install chromium` (el mismo paso que hace `TEST_CMD`) y la segunda pasada salió 139/139.

**Capturas en la línea base.** Con el código sin cambiar, la suite reescribió 34 PNG versionados que ya no coincidían con los de `HEAD` (`analitica-*`, `main-*`, `cierre-guiado-oscuro`, `detalle-tive-live`, `ui-redesign/admin-conciliacion-*`, `ui-redesign/analitica-*`, `login-dialogo-expirado-320x440-light`, `muro-{1024x768,360x800}-light`…). Son capturas no deterministas (reloj, antigüedades, teselas). Guardé esa ejecución fuera del repo para separar ese ruido de los cambios de #21 y restauré los PNG a `HEAD` antes de seguir.

## Archivos creados
- `apps/web/src/lib/protocol-marks.ts`: regla pura de conciliación de marcas del protocolo. La identidad de un paso es `(texto exacto, ordinal entre textos idénticos)` (R5).
- `apps/web/src/lib/protocol-marks.test.ts`: tests unitarios `R5 (#21)` con protocolo igual, reordenado, con pasos añadidos, retirados, editados, duplicados, marcas incompletas y sin mutar las entradas.
- `apps/web/tests/console-triage-fixes.spec.ts`: e2e con API y Postgres reales (puertos 47261/57261 y 47262/57262, bases scratch `web-triage21-kpis` y `web-triage21`), para R3–R10.

## Archivos modificados
- `apps/api/src/dashboard/infrastructure/drizzle-dashboard-repository.ts`: en `getKpis`, el CTE `"o"` toma **una sola fila de origen**, la `open` del conjunto filtrado `"f"` con `ORDER BY "openedAt" ASC, "id" ASC LIMIT 1`, con `LEFT JOIN alert_catalog` por su tipo. De ahí salen `oldestId`, `oldestOpenedAt` y `oldestTarget`. Sustituye las tres subconsultas con `DESC`. `elapsedMinutes` se calcula una vez y `overTarget` mantiene la regla `target ≠ null ∧ elapsed ≥ target` (R1, R2). El contrato, los filtros y la regla de simulación no cambian.
- `apps/api/src/dashboard/infrastructure/dashboard-kpis.integration.test.ts`: nuevos bloques `R1 (#21)` (4 tests) y `R2 (#21)` (3 tests), con aperturas relativas a `now` y limpieza en `afterEach`. El test de #14 R2 no se tocó.
- `apps/web/src/pages/Detail.svelte`: `load()` distingue dos casos. Si ya se muestra un detalle con el mismo `id`, es un **refresco**: no pasa por `loading` y, al llegar la respuesta, sustituye detalle y telemetría en su sitio y concilia las marcas **vigentes en ese momento**. Si no, es una **carga inicial o un cambio de incidencia**: carga y todas las marcas a `false`, como antes. Si el refresco falla (red o error del detalle o de la telemetría, salvo los casos de abajo), conserva la vista y las marcas y muestra el aviso `role="status"` «No se pudo actualizar el detalle. Se muestran los últimos datos recibidos.» con «Reintentar». El aviso se retira con el siguiente refresco correcto. Un `not_found` del detalle sigue en «Incidencia no encontrada». Un `not_found` o `invalid_request` de la telemetría sigue el camino actual: detalle actualizado, marcas conciliadas y error en «Lecturas». Se mantiene el guardián `requestId` (R4–R8).
- `apps/web/src/pages/Console.svelte`: reglas con alcance, después de `.q-row:hover` y `.q-row.new-arrival`:
  - `.q-row[aria-current='page']` y `…:hover` → `background: var(--selected)` y `box-shadow: inset 4px 0 0 var(--accent)`;
  - `.q-row[aria-current='page'].new-arrival` → barra y anillo combinados.

  El marcado (`aria-current="page"`) no cambia (R9, R10).
- `apps/web/src/app.css`: se elimina la regla muerta `.q-row[aria-current="true"]`, para que haya una sola fuente (R9).
- `specs/console-triage-fixes/traceability.md`: sin filas «pendiente».

## Requisitos cubiertos
- R1: `apps/api/src/dashboard/infrastructure/dashboard-kpis.integration.test.ts::R1 (#21): oldestUnattended es la incidencia open más antigua del conjunto filtrado`, commit `993ed2f`
- R2: `apps/api/src/dashboard/infrastructure/dashboard-kpis.integration.test.ts::R2 (#21): targetMinutes y overTarget salen de la incidencia elegida; la meta no elige`, commit `993ed2f`
- R3: `apps/web/tests/console-triage-fixes.spec.ts::R3 (#21): franja de Monitoreo, Modo muro y Guardia muestran unas 3 h y la meta de esa incidencia`, commit `993ed2f`
- R4: `apps/web/tests/console-triage-fixes.spec.ts::R4 (#21): una señal SSE actualiza el detalle en su sitio, sin «Cargando…» y sin mover el foco`, commit `fc7af8b`
- R5: `apps/web/src/lib/protocol-marks.test.ts::R5 (#21): reconcileProtocolMarks concilia las marcas por texto y ordinal` y dos e2e `R5 (#21)` (cambio del catálogo y marca con la respuesta retenida), commit `fc7af8b`
- R6: `apps/web/tests/console-triage-fixes.spec.ts::R6 (#21): otra incidencia empieza sin marcas y al volver a la anterior tampoco las hay`, commit `fc7af8b`
- R7: tres e2e `R7 (#21)` (`503` del detalle con recuperación por señal, fallo de la telemetría con «Reintentar» y `404` del detalle), commit `fc7af8b`
- R8: `apps/web/tests/console-triage-fixes.spec.ts::R8 (#21): el cierre guiado recibe y envía las marcas conservadas tras una señal`, commit `fc7af8b`
- R9: `apps/web/tests/console-triage-fixes.spec.ts::R9 (#21): solo la fila abierta lleva aria-current, fondo --selected y barra de 4 px de --accent (dark|light)`, commit `e4b73ed`
- R10: `apps/web/tests/console-triage-fixes.spec.ts::R10 (#21): la selección se distingue del puntero, el foco y el resaltado de alta (dark|light)` y `…::R10 (#21): una alta real sin detalle abierto solo se resalta con el anillo, sin marca de selección`, commit `e4b73ed`
- R11: `./init.sh` completo (sección «Verificación de la entrega») más las capturas regeneradas (sección «Capturas cambiadas»), commit `75b163f`

### Rojo comprobado antes de implementar
- R1/R2: los 6 tests de elección fallaron con la consulta vieja (devolvía `0c…03`, la más reciente). El de «sin open → `null`» ya pasaba y queda como guarda.
- R5 unitario: falló porque el módulo no existía.
- e2e contra el código viejo (API sin R1 y `Detail`/CSS de `HEAD`): fallaron 11 de 14. R3 mostraba `10:00`. En R4 `__sawLoading` daba `true`. En R5 las marcas volvían a cero o la casilla desaparecía durante la petición. En R7 no había aviso. En R8 las marcas estaban a cero. En R9 y R10 los estilos no coincidían. Pasaron 3, como se esperaba: R6 (protección), el `404` de R7 (tratamiento actual) y el resaltado de una alta real sin selección (regla ya existente).

## Decisiones de diseño
- **Una sola fila de origen en SQL (R1, R2).** Se siguió el diseño: un CTE `"o"` con `LIMIT 1` y `LEFT JOIN` al catálogo. ID, apertura y meta ya no pueden divergir, y el desempate `id ASC` usa el orden nativo de `uuid` en PostgreSQL.
- **Refresco frente a carga se decide por `detail()?.id === id`.** Cubre tanto `ready` como `error` con detalle (telemetría `not_found`). Con un `id` distinto sin montarse de nuevo se reinician las marcas y la vista (R6).
- **El aviso de R7 solo se monta cuando hay fallo.** Un contenedor vacío permanente añadiría un hueco de 16 px en la columna flex del detalle y cambiaría capturas. Solo usa tokens existentes (`--panel2`, `--line`, `--hover`), con un botón de 44 px.
- **El `{#each}` del protocolo sigue sin clave.** Al no salir de la rama de datos, Svelte reutiliza los nodos por posición, así que el foco y la sección se conservan (R4). La conciliación alinea las marcas con el nuevo orden.
- **`GuidedCloseDialog.svelte`, `App.svelte`, `lib/sse.ts`, `lib/api.ts`, `ContextPanel.svelte` y los atajos A/C no cambian.** El panel de contexto sigue con su comportamiento actual, que la spec deja fuera de alcance.
- **`new-arrival` junto a la selección (R10).** Con un detalle abierto, una alta real se **selecciona** (#19 R4) y no queda resaltada, así que no se puede provocar junto a la selección con datos reales. El e2e añade la clase `new-arrival` a la fila, la misma que pone la consola, y comprueba los estilos calculados de las reglas reales. Así lo prevé `tasks.md` («si no, que lo cubra la revisión de las reglas»). Aparte, otro e2e comprueba el resaltado de una alta **real** sin detalle abierto.

## Capturas cambiadas

Las regeneró la ejecución completa de `./init.sh`, con los specs que las escriben y en su ruta actual. Están en el commit separado `75b163f` (`test(web): capturas regeneradas por la marca de selección (#21, TIV-21)`). Para atribuir cada cambio comparé píxel a píxel (ImageMagick) cada PNG con `HEAD` y con la ejecución de la línea base, y revisé a ojo los recortes de la cola y de la franja de KPIs.

**Cambian por #21 (8, pendientes de revisión humana):**

| Captura | Ancho · tema | Spec que la escribe | Motivo |
|---|---|---|---|
| `apps/web/tests/screenshots/cierre-guiado-claro.png` | 1280 · claro | `ui-extensions.spec.ts` | R9: fila seleccionada con `--selected` y barra de `--accent` (bajo el velo del diálogo). La línea base era idéntica a `HEAD`, así que es el único cambio |
| `apps/web/tests/screenshots/cierre-guiado-oscuro.png` | 1280 · oscuro | `ui-extensions.spec.ts` | R9, igual que la anterior |
| `apps/web/tests/screenshots/main-claro.png` | 1440 · claro | `ui-a11y.spec.ts` | R9, más ruido de reloj previo |
| `apps/web/tests/screenshots/main-oscuro.png` | 1440 · oscuro | `ui-a11y.spec.ts` | R9, más ruido de reloj previo |
| `apps/web/tests/screenshots/main-franja-oscuro.png` | 1440 · oscuro | `prototype-extras-console.spec.ts` | R9, más ruido de reloj previo |
| `apps/web/tests/screenshots/main-sesion-claro.png` | 1440 · claro | `audit-tive-live.spec.ts` | R9, y **R1**: el KPI pasa de «3 h 00 m · meta [30 min]» (la abierta más reciente, el fallo) a «5 h 00 m» sin meta (la más antigua, sin entrada en el catálogo). La franja es unos 6 px más baja porque ya no lleva la línea de meta |
| `apps/web/tests/screenshots/main-sesion-oscuro.png` | 1440 · oscuro | `audit-tive-live.spec.ts` | R9 y R1, igual que la anterior |
| `apps/web/tests/screenshots/detalle-tive-live.png` | 1440 · oscuro | `audit-tive-live.spec.ts` | R9 y R1, igual que la anterior |

**Restauradas a `HEAD` por ser solo ruido (25).** Cambiaban igual con el código sin tocar: eran píxel a píxel idénticas a la ejecución de la línea base o diferían en un texto de hora de 35×9 px. Son `analitica-{claro,oscuro}.png`, `ui-redesign/admin-conciliacion-*` (10), `ui-redesign/analitica-*` (12) y `ui-redesign/login-dialogo-expirado-320x440-light.png`. No las incluí en el commit.

**Hallazgo: capturas afectadas que ningún spec regenera.** `design.md` daba por seguro que cambiarían `ui-redesign/monitoreo-detalle-{1440x900,1920x1080}-{dark,light}.png`. Esas capturas (como el resto de `monitoreo-detalle-*`, `historico-*`, `guardia-*`, `cierre-guiado-{390,768,1440}-*` y `detalle-sin-ubicacion-*` de `ui-redesign/`) entraron en `29ae9e0` (#20 parte B), pero **ningún spec versionado las escribe**. `ui-redesign-a.spec.ts` solo escribe Analítica, Admin, Login, Muro y `login-*`. Por eso no se regeneraron y siguen mostrando la fila seleccionada sin marca y la franja con el KPI anterior. No escribí un generador nuevo porque quedaría fuera de la spec. **Decisión para el leader o el humano:** aceptar como evidencia de R9 las 8 capturas de arriba y la e2e R9/R10, o encargar aparte un spec que regenere `ui-redesign/monitoreo-detalle-*`.

## Verificación de la entrega

`./init.sh` sin argumentos, una vez, desde la raíz, con `COMPOSE_ENV_FILES` apuntando al archivo temporal con las líneas `POSTGRES_*` (ver «Línea base», punto 1). Resumen de la salida, con los códigos de color quitados:

```
══════════════════════════════════════════
  INIT — Tive · Gestor de Incidencias (Harness SDD)
══════════════════════════════════════════
✅ node / pnpm / docker / graphify disponibles
✅ .env encontrado · DATABASE_URL definida
✅ Dependencias instaladas (0 s)
✅ Archivos del harness presentes · feature_list.json válido
⚠️  Feature en progreso: console-triage-fixes
✅ Feature 'console-triage-fixes' supera los gates para in_progress   (y el resto de features)
✅ STATUS.md sincronizado con feature_list.json
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
apps/api test:              ℹ tests 413 · pass 413 · fail 0
apps/web test (node:test):  ℹ tests 94 · pass 94 · fail 0      (86 de la línea base + 8 de R5)
apps/web test (Playwright): 153 passed (5.7m)                   (139 de la línea base + 14 de #21)
tests/ raíz:                ℹ tests 24 · pass 24 · fail 0
apps/web test:integration:  ℹ tests 0
apps/api test:integration:  ℹ tests 181 · pass 181 · fail 0    (174 de la línea base + 7 de R1/R2)
tests/ raíz integración:    ℹ tests 4 · pass 4 · fail 0
✅ Tests pasados (397 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
✅ Typecheck sin errores            (svelte-check: 393 archivos, 0 errores, 0 avisos)
✅ Todo verde. Listo para trabajar.
EXIT 0
```

**Primera ejecución descartada.** Una ejecución anterior de `./init.sh` dio `152 passed, 1 failed`. Falló `ops-readonly.spec.ts:59` en su `beforeAll` con `listen EADDRINUSE 127.0.0.1:57242`, sin llegar a ejecutar el test (0 ms). Es intermitencia del entorno, ajena a #21: los puertos fijos de los e2e (47xxx/57xxx) caen dentro del rango efímero del sistema (`32768–60999`) y un socket cliente puede ocuparlos un momento. Ese spec no toca nada de lo que cambió. Al repetir, todo salió en verde (arriba). El reviewer puede verlo reaparecer en cualquier spec; el remedio sería sacar esos puertos del rango efímero, fuera del alcance de #21.

Además, durante el ciclo, `tests/console-triage-fixes.spec.ts` salió en verde (14/14) en una ejecución aislada, tras el último ajuste de sus esperas, y de nuevo dentro de `./init.sh`, y el subconjunto de regresión cercano otra vez en verde: `ui-console`, `r10-live`, `r12-keyboard`, `prototype-extras-console`, `catalog-severity`, `ops-actions`, `r8-detail` y `r11-states` (47/47). Tras los cambios ejecuté `graphify update .`.

## Notas para el reviewer
- **El panel de contexto también lee la incidencia.** `ContextPanel.svelte` pide `GET /incidents/<id>` y `/telemetry` con cada señal. Por eso los e2e interceptan **todas** las lecturas de esa ruta mientras dura cada caso (con `unroute` al terminar) y no una sola con `times: 1`. Una sola interceptación podía caer en la petición del panel y dar un falso verde. `openDetail` espera las cuatro lecturas de arranque (detalle y panel al montar y con el `ready` del SSE) y 300 ms sin peticiones en curso.
- **Gráfica uPlot.** El `$effect` destruye la instancia antes de crear la nueva. El e2e de R4 comprueba que tras la señal hay un solo `.uplot`. Conviene revisarlo a mano con varias señales seguidas, como pide `design.md`.
- **`:hover` en R10.** En Chromium headless el estado `:hover` se aplica en el siguiente fotograma, así que el e2e reintenta la lectura (`expect.poll`) y comprueba además `el.matches(':hover')`.
- **Foco en R10.** Se pulsa `Shift` antes de `focus()` para que aplique `:focus-visible`. El contorno resulta `2px solid var(--focus)` con `outline-offset: 2px`.
- **Contraste.** El e2e de R9 calcula en ambos temas el contraste de `--accent` frente a `--selected` y frente a `--panel` (≥3:1).
- Nota para el leader (pregunta 3, aceptada): queda pendiente su línea no normativa en `specs/dashboard-filters/requirements.md`. No la escribí, porque la spec la asigna al leader al cerrar.
