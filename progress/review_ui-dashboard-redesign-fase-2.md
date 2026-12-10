# review: ui-dashboard-redesign — fase 2 (#25, TIV-25)
Fecha: 2026-12-10 15:00 CST
Rama: `TIV-25-fase-2`. Revisé `TIV-25-ui-dashboard-redesign..TIV-25-fase-2`: 13 commits, de `2d84925` (R17) a `70053bb` (trazabilidad y reporte).
Alcance: R17–R25 y las partes de fase 2 de R32–R37. R26–R31 son de la fase 3 y no cuentan como faltantes. Sí cuenta como regresión romper Analítica, Administración, el muro o Guardia.
Veredicto: **RECHAZADO** (`changes_requested`)

> **Motivo principal (H1).** En la cola en tabla (R20), la antigüedad se recorta por la derecha cuando el contenedor mide entre 46rem y unos 61rem. Ocurre con edades de una hora o más («hace 32 h 18 m» se ve como «hace 32 h 1»):
> - con la letra por defecto, en ventanas de unos 805 a 1000 px;
> - con la letra del usuario a 20 px, de 1024 a 1440 px.
>
> R33 pide «sin recortes de datos» entre 360 y 1920 px, y el `title` de la celda no devuelve el texto perdido. Lo introduce esta fase (`e85e2b9`). Los tests no lo ven porque la fixture solo tiene edades en minutos y la tabla solo se mide a 1440 px.
>
> Todo lo demás está bien en lo esencial:
> - `./init.sh` completo en verde a la primera;
> - la API, `packages/` y `apps/web/src/lib/` no cambian;
> - la gráfica pide `/api/analytics` de forma acotada y nunca en el detalle;
> - los tests existentes solo cambian donde lo permite la tabla;
> - mis CLS a 390 y 1440 px confirman los del implementer.
>
> H2, H3 y H4 son menores. Hay que corregirlos o que el humano los acepte de forma explícita al aprobar las capturas.
>
> No hice ninguna petición a Tive ni a servicios externos. No leí `.env` ni `secret/`. No paré ni reinicié la API del puerto 3000 ni Vite del 5173, ni escribí en la base local. La única petición a la API del humano fueron 10 `GET /api/analytics` de solo lectura, sin sesión, para la medición RD5 que design.md asigna al reviewer. Mis sondas usan el `dist` construido y la fixture simulada en los puertos 58731–58733. Al terminar restauré con `git checkout -- apps/web/tests/screenshots` las 19 capturas que reescribió la suite, y el árbol quedó limpio (`70053bb`, `git status` vacío).

## Checklist C2 — Estado coherente
- [x] **Solo una feature en `in_progress`:** #25. Lo confirman `feature_list.json` e `init.sh` («Feature en progreso: ui-dashboard-redesign»).
- [x] **`progress/current.md` describe la sesión activa de #25** con la fase 2 en curso.
- [x] **La fase no toca `feature_list.json`, `STATUS.md` ni `progress/current.md`:** `git diff --name-only TIV-25-ui-dashboard-redesign..TIV-25-fase-2` sobre esos tres archivos sale vacío.

## Checklist C3 — Arquitectura
- [x] **domain sin imports de infrastructure.** La fase no toca `apps/api` ni `packages/`: el diff sobre esas rutas sale vacío.
- [x] **Contratos de domain como interfaces puras.** No hay cambios en la API.
- [x] **application depende de interfaces.** No hay cambios en la API.
- [x] **infrastructure sin lógica de negocio.** No hay cambios en la API.
- [x] **Web: `apps/web/src/lib/` no cambia.** La fase solo toca seis componentes y páginas:
  - `HourlyChart.svelte` (nuevo), `KpiStrip.svelte` y `ContextPanel.svelte`;
  - `Console.svelte`, `Detail.svelte` y `Analytics.svelte`.

  La única lógica de datos nueva es la carga de la gráfica en `Console.svelte:500-554`. Usa `getAnalytics` y `LatestRequest`, que ya existían. El resto del `<script>` nuevo es de presentación: `ResizeObserver` y redibujo por tema en `HourlyChart` y en la gráfica de lecturas.

## Checklist C4 — TDD
- [x] **Cada R de la fase tiene al menos un test que lo nombra.** Están en `ui-dashboard-redesign.spec.ts`:
  - `R17 (#25)` (`:1052`) y `R18 (#25)` (`:1093`);
  - tres de `R19 (#25)` (`:1138`, `:1209` y `:1253`);
  - dos de `R20 (#25)` (`:1321` y `:1373`) y dos de `R21 (#25)` (`:1437` y `:1500`);
  - `R22 (#25)` (`:1532`), `R23 (#25)` (`:1580`) y `R24 (#25)` (`:1638`);
  - R32–R35 sobre lo nuevo.

  `R37 (#25)` está en `ui-redesign-b.spec.ts`. R25, como dice su verificación, se cumple con las suites de «Tests que siguen igual». Todos los vi en verde en mi ejecución (entradas 118, 148–165 y 194–218 del log).
- [x] **Historial por requisito, no todo junto.** Hay un commit por requisito, de R17 a R24, más R34, R37 y el arreglo `566a330`.
  - Cada `feat` trae su test.
  - R18 y R22 son tests de guarda, sin código nuevo. Su rojo está documentado en `traceability.md`: «+12.5%» a mano y `border-left`.
- [ ] **Observación de proceso (H10).** `ui-theme.spec.ts` quedó en rojo entre `e85e2b9` y `727ff1d`. El `.panel` que medía desaparece de Monitoreo con R20 y vuelve a medirse sobre `.card` en R23. El implementer lo declara en su reporte. No bloquea.
- [x] Ningún test viejo perdió su R-id. Solo cambia el título de `ui-console.spec.ts` «R1», y lo pide la tabla.

## Checklist C5 — Trazabilidad
- [x] **R17–R25 tienen test y commit.** R32–R35 y R37 tienen su parte de fase 2.
  - Las filas «pendiente (fase 3)» son R26–R31 y las partes de fase 3 de R32–R37, fuera de este alcance.
  - Comprobé con `git merge-base --is-ancestor` que todos los hashes citados existen y son ancestros de `TIV-25-fase-2`, incluidos los de la fase 1.
  - R34 cita `e1ad203` («sustituye a `39f9300`»), como pedía la nota N3 de la fase 1.
- [x] **Lección H5 de la fase 1 aplicada:** cada commit de la fase actualiza `traceability.md`.
- [x] **Formato de los commits:**
  - `feat(ui-dashboard-redesign): … (R…)`;
  - `test(…)` y `fix(…)` con R-id;
  - `test(web)` y `docs(…)` con `(#25, TIV-25)`.
- [ ] **Observación (H11).** `9a75608`, de la fase 1, no se cita. Es la puerta de fuentes que revirtió `564acb9`. No bloquea.

## Checklist C6 — Spec aprobada
- [x] `requirements.md` tiene `status: approved` y la casilla del humano marcada.
- [x] `git log` de `requirements.md`, `design.md` y `tasks.md` solo muestra `50d25a1`, la aprobación. Ningún commit de la fase los modifica.

## Checklist C7 — Sin código huérfano
- [x] **Se retira lo que la fase reemplaza:**
  - el efecto uPlot propio de `Analytics.svelte`, que pasa a `HourlyChart`;
  - el estado vacío «Selecciona una incidencia de la cola…» de `ContextPanel.svelte`, que ya no se monta sin selección;
  - las reglas locales `.attend-btn` y `.resolve-btn`, sustituidas por `.btn` y `.btn-primary`.

  No queda ninguna referencia a «Selecciona una incidencia» en `src/` ni en `tests/`.
- [x] **No se borró ningún test.** El único que dependía del estado retirado, «R1» de `ui-console.spec.ts`, cambia según la tabla.
- [ ] **Restos menores:**
  - `Detail.svelte:1115` conserva `.resolve-btn` en el bloque de movimiento reducido, y esa clase ya no existe en el marcado (H7);
  - `HourlyChart.svelte:64-65` conserva el formateador `value` de la serie de horas, que no se usa con la leyenda oculta (H8).

## Observaciones

### Hallazgos

| ID | Severidad | Dónde | Hallazgo |
|---|---|---|---|
| H1 | **Media (bloquea)** | `apps/web/src/pages/Console.svelte:1259-1266` (`.row-age`, `white-space: nowrap`), `:1278-1284` (columnas `minmax(min(7rem, 12%), auto)`) y `:971` (`.col-queue { overflow: hidden }`) | En la tabla, la antigüedad se recorta entre 46rem y unos 61rem de contenedor. Incumple R33. Detalle debajo de la tabla. |
| H2 | Menor | `apps/web/src/components/KpiStrip.svelte:133-134` y `:180-181` (`.kpi-wait`) | La reserva de los KPI solo coincide con la carga a 1440 y 390 px. Detalle debajo de la tabla. |
| H3 | Menor | `Console.svelte:368-379` (J/K) con la franja de KPI encima de la cola (R17 + R23) | A 1280 × 720 px con una incidencia abierta, la primera fila de la cola empieza en y ≈ 648. Tras pulsar J, la fila marcada queda en y = 793, fuera de la vista, y nada la desplaza. Detalle debajo de la tabla. |
| H4 | Menor | `apps/web/src/pages/Detail.svelte:459` y `:492` (`Math.max(el.clientWidth, 280)`), y `:1129` (`.lect-chart { overflow: hidden }`) | A 320 px, la gráfica de lecturas mide 280 px dentro de un contenedor de 246 px, y se recortan 34 px por la derecha: las lecturas más recientes. Antes desbordaba y ahora se recorta. El mínimo de 280 px es anterior a la fase, pero R33 incluye el reflujo de 320 px. A 360 px o más no hay recorte. |
| H5 | Observación | `apps/web/src/components/HourlyChart.svelte:82-` (ejes sin `label`) | Analítica pierde el título del eje y «Incidencias» y la lectura de la leyenda al pasar el puntero. La leyenda es por diseño: design.md dice «sin leyenda ni puntos» y Analítica usa el componente. El título del eje no se menciona. La alternativa textual sí existe: tabla oculta de 6 filas. |
| H6 | Observación | `Console.svelte:828-832` y `:1119` (`.sel-strip-slot`) | Si la incidencia abierta no está en la cola (simulación, cerrada o enlace directo), el hueco de la franja desaparece al llegar la cola y el detalle sube 58 px. A 1440 px da CLS 0,059: está por debajo de 0,10 y no es una de las pantallas que mide R34. |
| H7 | Cosmético | `Detail.svelte:1115` | Selector `.resolve-btn` huérfano. |
| H8 | Cosmético | `HourlyChart.svelte:64-65` | Formateador `value` sin uso. |
| H9 | Observación (proceso) | `progress/impl_ui-dashboard-redesign-fase-2.md` y `tasks.md` R19 (3) | El reporte no anota el tiempo de `/api/analytics?period=30d` (RD5). Lo medí yo; ver «R35». |
| H10 | Observación (proceso) | `e85e2b9`..`727ff1d` | Un commit intermedio con `ui-theme.spec.ts` en rojo. Está declarado. |
| H11 | Observación | `specs/ui-dashboard-redesign/traceability.md` | No cita `9a75608` (fase 1, revertido). |
| H12 | Observación | `Console.svelte:971` (`.col-queue { overflow: hidden }`, anterior a la fase) | El contorno de foco de la fila (2 px, con 2 px de separación) pierde sus lados izquierdo y derecho, unos 4 px que recorta la tarjeta. Arriba y abajo se ve, así que el foco sigue siendo visible. No lo cuento contra la fase. |
| H13 | Observación | Captura `apps/web/tests/screenshots/detalle-tive-live.png` (`audit-tive-live.spec.ts`, fuera de la matriz) | La versión de `b86883f` capturó el mapa en «Cargando mapa…». En mi ejecución salió con el mapa (4,2 % de píxeles distintos). La captura no es determinista en ese punto. |
| H14 | Cosmético | `HourlyChart` a 1920 px | El eje x pone marcas de media hora con datos por hora. |

**H1. La antigüedad se recorta en la cola en tabla.**
- **Qué falla.**
  - La tabla aparece desde 46rem de contenedor (R20). Las columnas mínimas de design.md suman 58rem.
  - Para que entre 46 y 58rem no haya desplazamiento horizontal, cada mínimo se limita a una parte del ancho: «Antigüedad» queda en `min(7rem, 12%)`.
  - `.row-age` no se parte (`white-space: nowrap`) y `.col-queue` recorta (`overflow: hidden`).
  - Resultado: cuando el texto no cabe en el 12 %, su final desaparece. El `title` de la celda es la fecha de México, no la edad, así que el dato no se recupera.
- **Comprobación independiente** (sonda sobre el `dist` con la fixture, en Monitoreo e Histórico sin selección, midiendo el borde derecho de `.row-age` frente a la tarjeta que recorta):

  | Letra | Edad | Ancho de ventana | Recorte |
  |---|---|---|---|
  | 16 px | «hace 18 min» (fixture) | 840 / 880 / 900 | 10,4 / 5,5 / 3,1 px |
  | 16 px | «hace 32 h 18 m» | 840 / 880 / 900 / 940 / 980 | 31,4 / 26,5 / 24,1 / 19,2 / 12,0 px |
  | 16 px | cualquiera | 760 (filas etiquetadas) y de 1024 a 1920 | 0 |
  | 20 px | «hace 18 min» | 1024 / 1100 / 1366 | 11,8 / 2,5 / 6,7 px |
  | 20 px | «hace 32 h 18 m» | 1024 / 1100 / 1180 / 1366 / 1440 | 38,8 / 29,5 / 17,0 / 33,7 / 24,6 px |

  En las capturas de la sonda se lee «hace 32 h 1» a 900 px con letra de 16 px y «hace 32 h» a 1024 px con 20 px. Las edades de una hora o más («hace 3 h 05 m») son normales en una cola real.
- **Por qué no lo ven los tests ni la matriz:**
  - `R20 (#25)` mide la tabla solo a 1440 px, con letra de 16 px y edades en minutos;
  - la matriz salta de 768 px (filas etiquetadas) a 1024 px (tabla holgada).

  design.md §«Diseño por ancho» dice que de 768 a 1023 px «el contenedor mide < 46rem». No es así de 805 a 1023 px: sin barra lateral, el contenedor llega a 46rem desde unos 805 px de ventana, y ahí ya sale la tabla.
- **Qué haría falta:**
  - que la antigüedad se lea entera en la tabla con cualquier contenedor de 46rem o más, con letra de 16 y de 20 px, y con edades en horas;
  - un test que lo compruebe en el umbral, por ejemplo a 900 px y a 1024 px con 20 px, con una edad de horas.

  No toca la API ni la lógica.

**H2. La reserva de los KPI solo coincide a 1440 y 390 px.**
- **Medición.** Comparé el alto de «Resumen del turno» con los KPI retenidos («Cargando KPIs…») y con los KPI cargados, en Histórico:
  - con letra de 16 px:
    - 390 px: +2;
    - 768, 1024 y 1280 px: +28;
    - 1440 px: 0;
    - 1920 px: +28;
  - con letra de 20 px:
    - 390 px: −24;
    - 768 px: −49;
    - 1024, 1280 y 1440 px: +2;
    - 1920 px: +43.

  Los 28 px vienen de «Fuera de meta», que debajo de 1440 px pasa a una línea propia bajo la cifra.
- **Efecto en el CLS** (peor de 10 cargas): 1280 `/history` llega a **0,103** en una carga, con 0,032 a 0,045 en las otras nueve. 1920 `/history` llega a 0,060.
- **Por qué es menor.** R34 fija el tope de 0,10 «a 390 y 1440 px», y ahí la reserva coincide. Pero la medida solo es estable en los dos anchos que mide el test.

**H3. J/K a 1280 × 720 px con una incidencia abierta.**
- R23 pide «Resumen del turno» también con el detalle abierto. A 1280 px son dos filas de tarjetas, unos 316 px.
- La cola empieza en y = 426, y su primera fila en y ≈ 648 (captura `monitoreo-detalle-1280x720-*`).
- Tras pulsar J, el detalle cambia y la marca pasa a la segunda fila, que queda en y = 793, fuera de la vista. `Console.svelte` no desplaza la fila marcada, ni antes ni ahora.
- A 1440 × 900 px la fila marcada sí queda dentro de la vista (y = 765, alto 120).
- **Por qué es menor.** Q6 (a) dice «Conserva J/K con la cola a la vista». J/K funciona y la cola está a la izquierda, como pide R23, pero a 720 px de alto apenas se ve media fila. El humano debe juzgarlo con esa captura.

### R25 — Funciones conservadas

- [x] **Ningún archivo de «Tests que siguen igual» tiene diff** en el rango. Tampoco los helpers de tests.
- [x] **Todos en verde en mi `./init.sh`** (223 de 223), con las funciones que cubren:
  - filtros, búsqueda, vistas guardadas y orden de la cola: `dashboard-filters` (2), `r7-list` (4) y `prototype-extras-console` (10);
  - J/K, Enter, `A`, `C` y la marca de la fila abierta de #21: `console-triage-fixes` (14) y `r12-keyboard` (2);
  - tiempo real con el resaltado de alta: `r10-live` (2) y `ui-redesign-a` (16, incluida la estabilidad con SSE);
  - sonido y voz: `audible-alerts` (7);
  - ubicación de #24 y búsqueda por dirección: `tive-location-mapping` (4);
  - panel de contexto y mapa, «Consultar en Tive» y cierre guiado: `r8-detail` (6), `ops-actions` (7), `ops-readonly` (1) y `audit-tive-live` (10);
  - exportación: `dashboard-export` (2);
  - estados y paginación por cursor: `r11-states` (5) y `r7-list`;
  - Guardia · Histórico: `ui-responsive` (2), `R20 (#25)` a 390 px y la matriz;
  - orden a 1024 px: `ui-responsive`.
- [x] **En el código:**
  - el atajo J/K (`Console.svelte:368-379`) sigue recorriendo `items`;
  - la píldora de altas, el resaltado, la exportación y «Siguiente» conservan sus handlers;
  - `ContextPanel` conserva el mapa y la bitácora.

### R35 — API y lógica sin cambios; petición nueva acotada

- [x] **No cambian `apps/api`, `packages/` ni `apps/web/src/lib/`:** el diff sobre esas rutas sale vacío.
- [x] **La gráfica usa `getAnalytics(new URLSearchParams({ period }))`**, el mismo endpoint y parámetro que Analítica (`Console.svelte:521`). Solo se pide con `showChart`, es decir sin Histórico, con presentación completa y sin incidencia abierta (`:507`).
- [x] **Peticiones medidas con mi sonda** (respuesta de 400 ms):
  - en la carga, 2. La segunda es la señal `ready` del SSE, que llega con la primera en vuelo y queda en cola;
  - con una ráfaga de 10 señales a 30 ms, 2 peticiones; con 30 señales a 10 ms, 3;
  - con 4 señales espaciadas, 4;
  - ninguna aparición de «Cargando gráfica…» con una señal: no parpadea;
  - en el detalle abierto por la SPA, 0 con 3 señales y 0 tras J y K;
  - al volver a Monitoreo, 1; en Histórico, 0; en el detalle por URL directa, 0;
  - la única consulta es `?period=7d`.

  No se multiplican con las señales. `chartQueued` admite como mucho una en vuelo y una pendiente, como pide design.md.
- [x] **`R35 (#25)` se endurece:** ahora exige `/api/analytics` en `/` y su ausencia en el detalle.
- [x] **RD5, medición del reviewer.** Hice 5 `GET` de cada periodo a la API local del humano (puerto 3000, público, sin sesión, solo lectura):
  - `period=30d`: de 8,2 a 10,0 ms y 56 KB;
  - `period=7d`: de 6,3 a 14,5 ms y 16 KB.

  Con la cola de peticiones, la carga en la API es despreciable.

### R36 — Tests existentes

Comparé el diff de `apps/web/tests/` con design.md §«Tests que cambian»:

| Archivo | Cambio | ¿En la tabla? |
|---|---|---|
| `ui-console.spec.ts` «R1» | Título «R1: KPIs, gráfica y cola en escritorio». Exige «Incidencias por hora» visible y Detalle y Contexto con `toHaveCount(0)`. Se quita la espera de «Selecciona…» | Sí (R17, R19, R23). Es la fila literal |
| `ui-theme.spec.ts:87` | `panelRadius` pasa de `.panel` a `.card`, con la misma expectativa de 12 px | Sí: la tabla nombra `ui-theme.spec.ts` para el radio de las tarjetas. Solo cambia el selector, porque `.panel` desaparece de Monitoreo sin selección |
| `ui-redesign-b.spec.ts` | Se quita `pendingUntilPhase2`: ahora exige las 152 rutas. Test nuevo que genera los 16 estados | `tasks.md` R37 |
| `ui-dashboard-redesign.spec.ts` (tests propios de la fase 1) | R6 mide el radio en la región de la gráfica. `CLS_PENDING` pierde 4 entradas y deja las 2 de Analítica con los mismos valores. R35 exige `/api/analytics` en `/` y lo prohíbe en el detalle | Son tests de esta feature. Los tres cambios endurecen o mantienen; ninguno afloja |

- Ningún `skip`, `only` ni `fixme` en `apps/web/tests/`.
- No se borró ningún test ni se aflojó ningún umbral. Desbordes ≤ 1 px, axe `serious`/`critical` y CLS ≤ 0,10 siguen igual o más estrictos.
- `R36 (#25)` en verde: ningún test lee el CSSOM.

### R34 — CLS medido por mí

Medí el peor valor de 10 cargas con `PerformanceObserver` sobre el `dist` y la fixture:

| Pantalla | Implementer (peor de 60) | Yo (peor de 10) | Tope |
|---|---|---|---|
| 390 `/` (Guardia) | 0,056 | 0,0006 | 0,10 |
| 390 detalle | 0,001 | 0,0009 | 0,10 |
| **390 `/history`** | 0,033 | **0,0325** | 0,10 |
| **1440 `/`** | 0,013 | **0,0133** | 0,10 |
| **1440 detalle** | 0,016 | **0,0157** | 0,10 |
| **1440 `/history`** | 0,034 | **0,0329** | 0,10 |
| 390 `/analytics` | 0,142 | 0,1419 | 0,142 + 0,03 (hasta R26) |
| 1440 `/analytics` | 0,055 | 0,0551 | 0,147 + 0,03 (hasta R26) |

Las cuatro pantallas que salen de `CLS_PENDING` quedan bien por debajo de 0,10. Analítica sigue acotada con los mismos valores hasta R26.

Fuera de R34 también medí:
- 1280 `/`: 0,020;
- 1280 detalle: 0,031;
- **1280 `/history`: 0,103 en 1 de 10 cargas** (H2);
- 1920 `/`: 0,039;
- 1920 detalle: 0,018;
- 1920 `/history`: 0,060;
- 1440 con la incidencia simulada: 0,059 (H6).

**Reservas** (sonda con la cola y los KPI retenidos):
- **`det-loading` (`100dvh`):** desaparece al cargar el detalle a 390 y 1280 px y en el estado de error. No deja hueco.
- **`.sel-strip-slot`:**
  - existe mientras carga la cola y se retira después;
  - con la incidencia en la cola, el título del detalle no se mueve;
  - fuera de la cola, sube 58 px (H6);
  - en Guardia (390 px), con `566a330`, no hay hueco: «Volver al listado» queda arriba del detalle.
- **`.kpi-wait`:** ver H2.

### R17–R24

- **R17.**
  - Hay seis tarjetas, en una rejilla de 2, 3 o 6 columnas según el contenedor: 3 × 2 de 768 a 1440 px y 6 × 1 a 1920.
  - Críticas muestra «N sin atender». La más antigua lleva «Fuera de meta» y «meta [X min]».
  - Los nombres accesibles de las tarjetas son «Etiqueta: valor».
- **R18.**
  - No hay insignias de tendencia, porcentajes ni flechas en el código (`KpiStrip.svelte`) ni en las capturas.
  - El test de guarda falla si se inserta «+12.5%».
- **R19.** La región «Incidencias por hora» (`section` con `h2`) está entre los KPI y la cola.
  - **Periodo:** grupo «Periodo de la gráfica» con `aria-pressed`, 7 días por defecto. Subtítulo con el rango, la hora de México y la nota sobre los filtros.
  - **Alturas:** 260 px en Monitoreo y 216 px en Analítica.
  - **Tema:**
    - con el tema oscuro, la línea es `rgb(228,228,231)` sobre `rgb(17,17,19)`, 14,86:1, y los ejes (`--subtle`) dan 5,88:1;
    - con el claro, la línea es `rgb(63,63,70)` sobre blanco, 10,44:1, y los ejes dan 5,95:1;
    - tras alternar el tema, los píxeles del lienzo cambian a los colores del tema nuevo, en Monitoreo y en Analítica. La lección H1 de la fase 1 está aplicada.
  - **Alternativa textual:** tabla oculta con `caption` «Incidencias por hora en Hora de México».
  - **Estados:** «Cargando gráfica…», «Ninguna incidencia en el periodo» y «Gráfica no disponible» con «Volver a cargar la gráfica», en el mismo alto. axe pasa en los tres y en los dos temas.
  - **Analítica sigue funcionando:**
    - rango «2026-12-02 – 2026-12-08 · hora de México», tabla de 6 filas y redibujo al alternar el tema;
    - «Cargando…» y «No se pudo cargar · Reintentar» sin cambios;
    - `analytics.spec.ts` (4) y `analytics-a11y.spec.ts` (2) en verde, sin diff.

    Solo pierde el título del eje y y la lectura de la leyenda (H5).
- **R20.** Cada fila es un único `a.q-row` con su UUID como nombre y una sola parada de tabulación: el orden de tabulación va de fila en fila, sin paradas internas.
  - La cabecera `.q-head` es `aria-hidden`.
  - Por debajo de 46rem, las filas son etiquetadas.
  - Con 16 px, de 1024 a 1440 px, el subgrid no desborda en Monitoreo ni en Histórico, con edades en minutos y en horas. Cada celda está alineada con su encabezado (desviación 0).
  - Ningún ancho de 768 a 1920 px, con 16 o 20 px, tiene desplazamiento horizontal del documento.
  - **Excepción:** el recorte de la antigüedad (H1).
- **R21.**
  - **Sobre las filas:** «Vistas guardadas» con sus conteos y «Exportar Excel» con sesión, a la derecha; luego la búsqueda, «Filtrar por estado» y «Filtros avanzados» en Histórico, y la píldora «Nueva incidencia».
  - **Bajo las filas:** la línea de criterio (`role="status"`) y «Siguiente».
  - **Vacío:** recuadro con borde discontinuo de `--line2`.
  - Las capturas lo confirman.
- **R22.**
  - **Decisión de marcar a mano:** conforme. Por R23, con una incidencia abierta la cola es de filas etiquetadas de 320 a 380 px a ≥ 1280 px, y se oculta por debajo de 1280. Por R20, la tabla nunca coincide con una selección real.
  - **Qué comprueba el test:** la marca real en filas etiquetadas a 1280, 1440 y 1920 px, y la regla CSS de la tabla con un `aria-current` puesto a mano a 1440 px en `/`, combinada con `new-arrival`.
  - Las reglas de #21 no cambian. `console-triage-fixes` y `prototype-extras-console` siguen en verde sin diff.
- **R23.** Con una incidencia abierta:
  - **a 1280 y 1440 px:** la cola está a la izquierda (x = 273, 380 px de ancho) y el detalle a la derecha, con el contexto debajo. J y K mueven la marca y cambian el detalle (H3);
  - **a 1920 px:** tres columnas;
  - **de 481 a 1279 px:** el detalle va a todo el ancho y no queda una columna vacía;
  - **a ≤ 480 px:** nada encima de «Volver al listado».
- **R24.**
  - El detalle va en tarjetas `.card`. «Atender» es `btn-primary`, y «Consultar en Tive» y «Resolver» son `.btn`.
  - «Tiempo sin cerrar» usa `--crit` cuando supera la meta.
  - El mapa queda aislado (`isolation: isolate`).
  - La gráfica de lecturas se ajusta al ancho con `ResizeObserver` (salvo H4).

### Accesibilidad (sondas propias)

- **Landmarks:** un `banner`, un `main` y un `h1` en `/`, `/history` y el detalle, a 1440 y a 390 px. El `h1` es «Monitoreo», «Histórico» o «Guardia».
- **Foco visible:** las filas tienen un contorno sólido de 2 px `rgb(161,161,170)` con 2 px de separación (H12). Los controles nuevos (periodo, exportar, búsqueda y vistas) también tienen contorno de 2 px.
- **Objetivos de 44 px:** «Hoy» (50 × 44), «7 días» (65 × 44), «30 días» (75 × 44), «Exportar Excel» (119 × 44), la búsqueda (44 de alto) y las cinco vistas guardadas (44 de alto).
- **Movimiento reducido:** las transiciones de `a.q-row`, el periodo, exportar y la búsqueda pasan a 0 s. Las tarjetas de KPI y de la gráfica no tienen transición.
- **Reflujo:** sin desplazamiento horizontal del documento:
  - a 320 px en `/`, `/history` y el detalle;
  - con letra de 20 px a 390, 768, 1024, 1280 y 1440 px.

  Hay recortes internos: H1 y H4.
- **axe** con todas las reglas, en los dos temas, en `/` a 1440 y 1024 px, `/history`, el detalle a 1280 px y los estados de error, vacío y carga de la gráfica. Solo aparece `label-content-name-mismatch` en los dos `.q-row`. Es A-01, fuera de alcance según R20, y ya está documentado en `fixture.ts:290`.

## Revisión visual

Abrí con Read la referencia `referencia-humano.png` y 21 capturas de `b86883f`, en los dos temas y a 360, 390, 768, 1024, 1280, 1440 y 1920 px:
- `monitoreo-resumen-1440x900-dark`, `-1920x1080-light` y `-768x1024-dark`;
- `monitoreo-detalle-1280x720-dark`, `-1440x900-light`, `-1920x1080-dark`, `-1024x768-dark` y `-360x800-light`;
- `historico-1024x768-dark`, `-1440x900-light`, `-360x800-dark` y `-768x1024-light`;
- `vistas-abierto-1024x768-dark` y `-390x844-light`;
- `analitica-1440x900-light`, comparada con la de la base;
- `guardia-historico-390x844-light`, `cierre-guiado-1440-light` y `detalle-sin-ubicacion-390x844-dark`.

Además miré siete capturas de mis sondas y `detalle-tive-live` de mi ejecución frente a la de `b86883f`.

- **Frente a la referencia.** La estructura coincide:
  - barra lateral;
  - KPI en tarjetas;
  - gráfica de área entre los KPI y la cola;
  - cola en tabla con «Severidad · Incidencia · Rastreador · Envío · Estado · Antigüedad»;
  - herramientas en la tarjeta.

  Las diferencias son las que declara el implementer, como los grupos segmentados del catálogo en lugar de botones unidos.
- **KPI.**
  - Hay 3 × 2 tarjetas de 768 a 1440 px y 6 × 1 a 1920 px.
  - «Fuera de meta» va arriba a la derecha a 1440 px y bajo la cifra a 768, 1024, 1280 y 1920 px (origen de H2).
  - No hay tendencias.
- **Gráfica.**
  - Sigue al tema en las dos variantes y no se ve recortada.
  - A 1920 px el eje x marca medias horas (H14).
- **Tabla.**
  - Las columnas están alineadas.
  - Los identificadores largos se parten por el guion (`TIVE-PRUEBA-` / `OMNISOURCE-0142`) sin desbordar, de 1024 a 1440 px.
  - En las capturas de la matriz no hay ningún recorte: las edades son de minutos y no hay ningún ancho entre 768 y 1024 px. H1 solo se ve en mis capturas (`edad-larga-900-16px-history`, `edad-larga-1024-20px-history`).
- **Filas etiquetadas** a 768 px y menos, legibles y sin solapes.
- **Detalle abierto:**
  - **1280 y 1440 px:** la cola a la izquierda, con «Vistas guardadas» en dos líneas, el detalle a la derecha, la fila marcada con la barra de `--accent` y el contexto debajo;
  - **1920 px:** tres columnas;
  - **por debajo de 1280 px:** el detalle a todo el ancho, sin columna vacía;
  - **1280 × 720 px:** la primera fila de la cola queda casi en el pliegue (H3).
- **Cosméticos menores, sin hallazgo propio:**
  - «0 de 2 pasos» se parte en la tarjeta estrecha del protocolo;
  - a 1280 px la tarjeta «Estado en Tive» baja sola a una fila completa;
  - la leyenda uPlot de la gráfica de lecturas («Time: -- · Temperatura (°C): --») es anterior a la fase.
- **Artefactos de captura de página completa:** la barra inferior de Guardia aparece a media página y los fondos de los paneles solo cubren la ventana. Ya pasaba en la fase 1.
- **Analítica:** sin roturas. Solo pierde el título del eje y y la leyenda (H5).
- **Guardia · Histórico y cierre guiado:** correctos.
- **Contraste:** no vi texto ilegible. Las mediciones de la gráfica están en R19.
- **Datos:** todos anonimizados (`TIVE-PRUEBA-OMNISOURCE-0142`, `GPS-DE-PRUEBA-02`, `ENV-DE-PRUEBA-0142`, `AL-DE-PRUEBA-0142`, `…@example.com`). No vi datos reales.

## Output de ./init.sh

Una sola ejecución completa, sin `--harness-only`, sobre `70053bb`. Salió con **exit 0** a la primera, sin `EADDRINUSE` ni el candado de reconciliación.

```
→ Verificando entorno...            ✅ node · pnpm · docker · graphify
→ Verificando variables de entorno  ✅ .env encontrado · DATABASE_URL definida
→ Instalando dependencias...        ✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
⚠️  Feature en progreso: ui-dashboard-redesign
✅ (24 features) supera los gates · ✅ Feature 'ui-dashboard-redesign' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
→ Build...                          ⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
$ pnpm -r test && node --test 'tests/**/!(*.integration).test.ts'
apps/api test: ℹ tests 479 · pass 479 · fail 0
apps/web test: ℹ tests 95 · pass 95 · fail 0
apps/web test (Playwright, vite build previo): 223 passed (7.6m)
raíz: ℹ tests 54 · pass 54 · fail 0
$ pnpm -r test:integration && node --test --test-concurrency=1 'tests/**/*.integration.test.ts'
apps/web test:integration: ℹ tests 0 · pass 0 · fail 0
apps/api test:integration: ℹ tests 204 · pass 204 · fail 0
raíz: ℹ tests 4 · pass 4 · fail 0
✅ Tests pasados (510 s)
→ Lint...
$ oxfmt --check
All matched files use the correct format. Finished in 766ms on 447 files using 16 threads.
✅ Lint sin errores
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
apps/web typecheck: COMPLETED 402 FILES 0 ERRORS 0 WARNINGS 0 FILES_WITH_PROBLEMS
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
  Features: 22/25 completadas | 0 pendientes
real	8m37.143s
EXIT=0
```

Por spec de Playwright: los 34 archivos pasan entero. Entre ellos están `ui-dashboard-redesign` (37), `ui-redesign-b` (25), `ui-redesign-a` (16), `console-triage-fixes` (14), `ui-console` (12), `prototype-extras-console` (10) y `audit-tive-live` (10).

**Capturas que reescribió la suite**, todas restauradas con `git checkout -- apps/web/tests/screenshots`:
- 12 heredadas: `admin-auditoria-oscuro`, `admin-oscuro`, `analitica-{claro,oscuro}`, `cierre-guiado-claro`, `detalle-tive-live`, `main-{claro,oscuro,franja-oscuro,sesion-claro,sesion-oscuro}` y `muro-{claro,oscuro}`;
- 7 de `ui-redesign/`: `guardia-mapa-390x844-dark`, `muro-{360x800,390x844}-{dark,light}` y `vistas-abierto-1024x768-light`.

Las diferencias son de píxeles sueltos, salvo `detalle-tive-live` (H13) y `main-sesion-claro` (1,4 %). Al final el árbol quedó limpio.
