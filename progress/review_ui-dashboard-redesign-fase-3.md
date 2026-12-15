# review: ui-dashboard-redesign — fase 3 (#25, TIV-25)
Fecha: 2026-12-11 11:45 CST
Rama: `TIV-25-fase-3`. Revisé `TIV-25-ui-dashboard-redesign..TIV-25-fase-3`, con los 10 commits de #25 de la fase:
- `eb343b9` (N2 de la fase 2, teselas externas);
- `e417b79` (R26, R34), `d3a19d2` (R27), `fec246f` (R28), `9a55279` (R29), `119c18a` (R30) y `89e19f7` (R31);
- `86fe710` (capturas), `14a2e06` (maqueta.md, R37) y `ec5c761` (trazabilidad y reporte).

`44db663`, `f2245b2`, `0982a69`, `42eb697` y `294bd36` son del harness o de #26 y #27, y no los cuento como #25. La enmienda 1 (R38–R47) es la fase 4 y no cuenta como faltante.
Alcance: R26–R31, y el cierre de R32–R37 en toda la aplicación. Monitoreo, Histórico y el detalle no deben retroceder.
Veredicto: **RECHAZADO** (`changes_requested`)

> **Motivo único (H1).** El test nuevo `R28 (#25)` de `ui-dashboard-redesign.spec.ts:2551` pide teselas a `tile.openstreetmap.org` en cada ejecución. Lo vi con un proxy de registro sobre la suite completa: unas 8 conexiones por ejecución, 42 en 5 repeticiones.
> - Va contra `helpers/tiles.ts` («las pruebas nunca tocan la red externa») y contra el reporte, que da la fase por limpia.
> - Hace que cada `./init.sh` contacte un servicio externo.
> - Es el mismo patrón que la fase corrige en `eb343b9`: `unrouteAll` seguido de un cambio de tamaño sobre un mapa vivo.
> - El arreglo es de una o dos líneas en el test.
>
> **Todo lo demás está bien en lo esencial:**
> - `./init.sh` completo en verde a la primera (exit 0, 236 e2e);
> - la API, `packages/` y `apps/web/src/lib/` sin cambios en la fase;
> - ningún test relajado, y el test R34 sin las excepciones de CLS;
> - mis CLS de Analítica coinciden con el reporte (0,0041 y 0,0125), también con respuestas lentas;
> - sin desbordes ni recortes de 360 a 1920 px con letra de 16 y de 20 px en Analítica y Administración;
> - pines con 3:1 en los dos temas, repintados sin duplicar ni recrear el mapa;
> - diálogos con el mismo ancho y retorno de foco.
>
> H2, H3, H5 y H6 son menores: el implementer los corrige o el humano los acepta de forma explícita. El que más se ve es H3: el muro ya no cabe en una vista a 1440 × 900 ni a 1536 × 864. H4 y H7–H11 son observaciones o cosméticos.
>
> **Lo que hice y lo que no.**
> - No hice peticiones a Tive ni a servicios externos, salvo lo que la propia suite pide en `./init.sh` (ver H1). No leí `.env` ni `secret/`.
> - No paré ni reinicié la API del puerto 3000 ni Vite del 5173, no les hice peticiones y no escribí en la base local.
> - Mis sondas usan el `dist` de la rama, más un `dist` de `TIV-25-ui-dashboard-redesign` que construí en el scratchpad para comparar. Las dos van con la fixture simulada, en los puertos 58911–58916.
> - Restauré con `git checkout -- apps/web/tests/screenshots` las capturas que reescribieron mis dos ejecuciones de la suite.
> - El árbol solo tiene este archivo nuevo, más `.claude/worktrees/`, que ya estaba.
> - No toqué `feature_list.json`, `STATUS.md`, `progress/current.md` ni `specs/elevenlabs-unit-voice/`.
> - No quedan servidores, proxies ni navegadores míos vivos.

## Checklist C2 — Estado coherente
- [x] **Solo una feature en `in_progress`:** #25. Lo confirman `feature_list.json` e `init.sh` («Feature en progreso: ui-dashboard-redesign»).
- [x] **`progress/current.md` describe la sesión activa de #25,** con la fase 3 en la sub-rama `TIV-25-fase-3` y la fase 4 planificada.
- [x] **Los commits de #25 de la fase no tocan `feature_list.json`, `STATUS.md` ni `progress/current.md`.** Los cambios a esos archivos que salen en el diff de la rama vienen de `44db663`, `f2245b2`, `0982a69` y `42eb697`, que son del leader o de la otra sesión (#26, #27).

## Checklist C3 — Arquitectura
- [x] **domain, application e infrastructure sin cambios.** `git diff --name-only main...TIV-25-fase-3 -- apps/api packages` sale vacío.
- [x] **Web: `apps/web/src/lib/` solo cambia en `theme-colors.ts`,** como permite R35. `git diff --name-only main...TIV-25-fase-3 -- apps/web/src/lib` da solo ese archivo, que viene de la fase 1 (`9a62ac1`). Esta fase no toca `apps/web/src/lib/`, `apps/api` ni `packages/`: el diff del rango sobre esas rutas sale vacío.
- [x] **La fase no añade lógica de datos.** Toca `App.svelte`, `app.css`, `AuditLogView.svelte`, `GuidedCloseDialog.svelte`, `OpenAlertsMap.svelte`, `Admin.svelte`, `Analytics.svelte`, `GuardMobile.svelte` y `Wall.svelte`. Lo nuevo en los `<script>` es presentación:
  - `figureLength` en `Wall.svelte:30`;
  - `themeTick` con `onThemeChange` en `OpenAlertsMap.svelte:38-44`.

## Checklist C4 — TDD
- [x] **Cada R de la fase tiene un test que lo nombra.** Están en `apps/web/tests/ui-dashboard-redesign.spec.ts`:
  - `R26 (#25)` en `:2234` y `R27 (#25)` en `:2381`;
  - `R28 (#25)` en `:2481` y `:2551`;
  - `R29 (#25)` en `:2607`, `R30 (#25)` en `:2662` y `R31 (#25)` en `:2739`.

  R32–R34 se amplían a Analítica y Administración. `R37 (#25)` está en `ui-redesign-b.spec.ts:95`. Todos salen en verde en mi `./init.sh` (entradas 163–178 y 191–231 del log).
- [x] **Historial por requisito.** Hay un `feat` por requisito, de R26 a R31, cada uno con su test. Es el mismo patrón aceptado en las fases 1 y 2. El reporte del implementer documenta el rojo observado de cada test.
- [x] **Ningún test viejo pierde su R-id ni se relaja.** Lo cuento en «R36».

## Checklist C5 — Trazabilidad
- [x] **`traceability.md` no tiene filas «pendiente».** R26–R37 citan commit y test.
  - R26 → `e417b79`, R27 → `d3a19d2`, R28 → `fec246f`, R29 → `9a55279`, R30 → `119c18a` y R31 → `89e19f7`.
  - R32 (fase 3) → los commits de R26–R31; R33 → `fec246f`, `e417b79`, `d3a19d2` y `119c18a`; R34 → `e417b79`.
  - R35 → «sin commits propios»; R36 → `eb343b9`; R37 → `86fe710` y `14a2e06`.
- [x] **Los hashes existen.** Comprobé cada uno con `git log -1`: existen en la rama y el mensaje coincide. Son cortos, de 7 caracteres, como en las fases 1 y 2, y no son ambiguos. Hashes completos: `eb343b98d6d7…`, `e417b79d38ff…`, `d3a19d29f18a…`, `fec246f83cd3…`, `9a552794ae06…`, `119c18a14cf2…`, `89e19f798971…`, `86fe7108e001…`, `14a2e06ea32d…` y `ec5c7616269a…`.
- [x] **Formato de commits:** `feat(ui-dashboard-redesign): … (R<n>)`, `test(web): … (#25, TIV-25)` y `docs(ui-dashboard-redesign): …`.
- [ ] **Cabecera de `traceability.md`:** sigue con `status: draft` de la plantilla, como en las fases anteriores. No bloquea.

## Checklist C6 — Spec aprobada
- [x] **`requirements.md` tiene `status: approved` y la casilla humana marcada** (2026-12-09).
- [x] **Ningún commit de la fase toca `requirements.md` ni `design.md`.** `git log` sobre esas rutas en el rango sale vacío.

## Checklist C7 — Sin código huérfano
- [x] **Las clases que reemplaza la fase ya no se usan.** No queda ninguna en `src` ni en `tests`: `an-kpi-valor`, `an-stack`, `seg-crit`, `an-sev`, `an-grid`, `an-full`, `an-head`, `admin-active`, `admin-cols`, `recon-card`, `.attend`, `button.primary` y `an-bar-label`.
- [ ] **Queda un selector huérfano (H8):** `.an-controls`, en `apps/web/src/app.css:998`, `:1002`, `:1013`, `:1018` y `:1021`. Analítica ya no tiene esa clase. Es cosmético.
- [x] **Los tests no tienen nada que retirar.** La fase no elimina componentes.

## Observaciones

### Hallazgos

| ID | Severidad | Dónde | Hallazgo |
|---|---|---|---|
| H1 | **Media (bloquea)** | `apps/web/tests/ui-dashboard-redesign.spec.ts:2567-2568`, en el test `R28 (#25)` de `:2551`, y `open()` en `:27-41` | El test nuevo de R28 pide teselas a `tile.openstreetmap.org` en cada ejecución: 42 `CONNECT` en 5 repeticiones, y 4 en la suite completa. Contradice `helpers/tiles.ts:8` («las pruebas nunca tocan la red externa») y el reporte («En el resto de la fase no hubo peticiones…»). Detalle en «Peticiones externas». |
| H2 | Menor | `apps/web/src/pages/Admin.svelte:480` (`.admin-card { overflow: clip }`), con el campo de búsqueda y los valores de `AuditLogView.svelte` | A 320 px con letra de 20 px, la tarjeta de Auditoría recorta 17 px: el campo de búsqueda pierde el borde derecho y se cortan valores («guardia-admin@example.te\|st» y el UUID). Antes de la fase no pasaba. Queda fuera del sobre de R33: 320 px con 20 px equivalen a 256 px. Mi barrido F1 no encuentra recortes ni desbordes de 360 a 1920 px, con 16 ni con 20 px, en Analítica ni en las cuatro secciones de Administración. |
| H3 | Menor | `apps/web/src/pages/Wall.svelte:482-` (escala de sala desde 1440 px) y `:471` (`minmax(25rem, 1fr)`) | El muro ya no cabe en una vista a 1440 × 900 (970 px de documento) ni a 1536 × 864 (942 px). Antes de la fase cabía: 900 y 864 px. R28 solo fija 1920 × 1080, donde cabe (1080). design.md (`:353`, `:370`) pide «una sola vista sin desplazamiento». 1280 × 720 y 1366 × 768 ya se desplazaban antes. Hay que corregirlo o que el humano lo acepte al aprobar las capturas: `muro-1440x900-*` ya mide 970 px. |
| H4 | Observación | `Wall.svelte` (cabecera a partir de 1440 px) | El CLS de carga del muro sube. Medí el mayor de 8 cargas, con la fase y con la base: 768 px pasa de 0,0693 a 0,0841; 1024 px, de 0,0636 a 0,0813; 1440 px, de 0,0117 a 0,0687. Sigue bajo 0,10. R34 no mide el muro, y la estabilidad de `ui-redesign-a` pasa. A 1440 px, el reloj y el cuerpo bajan entre 72 y 104 px al llenarse la línea de estado, porque el reloj pasa a una segunda fila. Tiene la misma causa que H3. |
| H5 | Menor | `apps/web/src/components/OpenAlertsMap.svelte:113` (`void themeTick`) y `:139` (`fitBounds`) | Al cambiar el tema, Guardia · Mapa pierde el zoom y el encuadre del usuario. El efecto que repinta los pines termina en `fitBounds`. Con la base, el zoom se conservaba (sonda E1). Cada señal SSE ya reencuadraba, en la base y en la fase. Sugerencia: repintar con `setStyle` en un efecto aparte. Lo que pide R29 se cumple (P5). |
| H6 | Menor | `apps/web/src/app.css:1018-1019` (`opacity: 0.65`) frente a `:262-263` (`0.5`, catálogo) | En Administración, Login y el diálogo de sesión, los botones `.btn` deshabilitados quedan a 0,65. La regla antigua tiene especificidad (0,2,1) y gana a la del catálogo, (0,2,0). Mi sonda F4 da 0,65 en «Anterior» de Auditoría. Guardia y el cierre guiado quedan a 0,5. design.md fija 0,5. |
| H7 | Observación | `GuardMobile.svelte` («Atendiendo…» deshabilitado) | A 0,5, el contraste efectivo es de 1,91:1 en claro y 2,34:1 en oscuro. WCAG 1.4.3 lo exime y lo pide el catálogo. Lo acepto. |
| H8 | Cosmético (C7) | `apps/web/src/app.css:998`, `:1002`, `:1013`, `:1018` y `:1021` | Selector `.an-controls` huérfano. |
| H9 | Cosmético | `apps/web/src/pages/Analytics.svelte:452` (`gap: 6px`) y `apps/web/src/pages/Admin.svelte:461` (`padding: 6px 12px`) | Espaciado de 6 px, fuera de la escala. |
| H10 | Observación | `Wall.svelte:30` (`figureLength`) | Con 9 caracteres o más en la más antigua (1000 h o más sin atender, `123456:06`), a 1920 px las cinco cifras bajan a 48 px, por debajo de los 56 px de R28. R33 («sin recortes») manda, y el caso es extremo. Lo acepto y recomiendo anotarlo en design.md. |
| H11 | Observación (anterior a la fase) | Analítica a 320 px con letra de 20 px; Guardia · Mapa con movimiento reducido | Analítica desborda a 333 px, igual que en la base y fuera del sobre de R33. Guardia funde las teselas 200 ms aunque haya movimiento reducido; el muro sí lo anula (diferencia 5). |

Para pasar a `approved` basta corregir H1 y comprobarlo con una sonda que observe la red de toda la suite. H2–H6 y H8–H9 son menores y cosméticos: el implementer los corrige o el humano los acepta de forma explícita al aprobar las capturas, sobre todo H3, que se ve en `muro-1440x900-*`.

## R26 — Analítica
Medí todo con el `dist` de la rama y la fixture simulada (`helpers/visual/fixture.ts`), en un puerto propio. No usé la API del humano.

- **No se pierde nada.** `Analytics.svelte` conserva todo lo de antes:
  - el periodo «Hoy / 7 días / 30 días» como grupo segmentado, y el «Rango libre» con «Aplicar rango», deshabilitado hasta que el rango es válido;
  - los estados de carga («Cargando…» con 7 tarjetas de reserva), error («No se pudo cargar» con «Reintentar») y vacío («Sin incidencias en el periodo»). Los forcé en mi sonda P2: error a 1440 y vacío a 390, sin desbordes y con axe limpio;
  - «Evolución por hora» con `HourlyChart` y el eje titulado «Incidencias»;
  - «Por tipo» y «Por severidad», cada una con su tabla para lector de pantalla;
  - Top 10 y Reincidentes;
  - el pie, con «Exportar a Excel requiere sesión». Analítica nunca tuvo botón de exportar, ni antes ni ahora.
- **KPIs en 4 + 3.** Filas medidas en P2:
  - 4 + 3 a 1024, 1280, 1440 y 1920 px;
  - 2 + 2 + 3 a 768 px;
  - 2 + 2 + 2 + 1 a 360 y 390 px, con la última tarjeta a todo el ancho.

  Con letra de 20 px, la consulta de contenedor da 2 + 2 + 3 de 1024 a 1440 px y 4 + 3 a 1920 px. R26 mide con la raíz a 16 px, así que está bien.
- **Barras de severidad con color y nombre.** Cada barra lleva la etiqueta común, «Crítica: N», el porcentaje y un relleno de color por severidad (`.an-fill[data-severity]`). Lo cubre el test y se ve en las capturas.
- **Top 10 y Reincidentes en filas etiquetadas bajo 37rem.** Lo confirman las capturas a 390 px y P2.
- **`CLS_PENDING` retirado.** El test R34 (`ui-dashboard-redesign.spec.ts:2087`) quita `CLS_NOISE` y `CLS_PENDING`, y exige `max ≤ 0,10` sin excepciones. Es más estricto que antes.
- **Mi CLS en `/analytics` coincide con el reporte.**

  | Ventana | Respuesta normal (20 cargas) | Lenta, 400 ms (8 cargas) | Lenta, 1500 ms (8 cargas) | Reporte |
  |---|---|---|---|---|
  | 390 × 844 | máx. 0,0041 (lo típico es 0,0007) | 0,0043 | 0,0043 | 0,0041 |
  | 1440 × 900 | máx. 0,0125 | 0,0125 | 0,0125 | 0,0125 |

  Las fuentes son pequeñas:
  - a 1440, la cabecera de herramientas se ensancha al llegar la sesión, y el formulario del rango se mueve 9 px;
  - a 390, dos tarjetas KPI bajan 18 px.
- **La reserva de `100dvh` no deja hueco.** `.an-reserve` solo existe mientras carga:
  - después de cargar mide 0 en los 7 anchos, de 360 a 1920 px;
  - también mide 0 en los estados de error y vacío;
  - al cambiar de periodo vuelve durante «Cargando…» y se retira al llegar los datos. Es tras un gesto del usuario, así que no cuenta para el CLS.

## R27 — Administración
- **Los enlaces y la guardia se conservan.** Las cuatro secciones siguen siendo enlaces con `href="#sec-…"` y `aria-current="page"` en la activa, con sus textos y descripciones. La clase `admin-active` desaparece sin dejar rastro. Las guardias de acceso no cambian: pasan `admin-catalog`, `reconciliation`, `audit-tive-live` y `ui-paginas`.
- **El grupo segmentado se ajusta.** Filas medidas en P3:
  - con letra de 16 px: cuatro filas de uno a 320 y 390 px, 3 + 1 a 768 y una fila de cuatro a 1024 y 1440;
  - con letra de 20 px: cuatro filas de uno a 320 y 390 px, 2 + 2 a 768, 3 + 1 a 1024 y cuatro a 1440.

  En ningún caso hay desborde del documento, tampoco con el catálogo en edición. Cada sección tiene 1 main, 1 h1 y como mucho 1 banner.
- **El contenido va en tarjetas.** `.card.admin-card` con `--bleed` (`Admin.svelte:472-485`). El catálogo, la auditoría, los usuarios y la conciliación van dentro, y las tablas «a sangre».
- **«Volver al listado» mide 44 px** de 320 a 1024 px, con letra de 16 y de 20 px. Desde 1280 px se oculta, como antes (regla «Punto D» en `app.css:866-871`). La fase solo quita además la cabecera vacía.
- **El cambio global de `.adaptive-table th` no rompe otras tablas.** Solo usan `.adaptive-table` cuatro tablas de tres componentes: Top 10 y Reincidentes de Analítica, el catálogo y la auditoría (`AuditLogView`, que solo importa Administración). Las tablas ocultas de `HourlyChart` y Analítica son `<table>` sin esa clase.
  - Medí la banda de 44 px con texto de 12 px, que escala a 15 px con letra de 20 px. No hay desborde interno: catálogo de 768 a 1440 px, y Analítica a 768 (16 px), 1024 y 1440 (20 px).
  - Bajo 37rem, el `thead` queda oculto y las filas van etiquetadas, como antes.
- **Modo edición del catálogo.** Axe limpio a 1440 px.
- **Problemas:**
  - la auditoría a 320 px con letra de 20 px (H2);
  - la opacidad de los botones deshabilitados (H6).

## R28 — Modo muro
- **A 1920 × 1080 cumple.** Medí en P4:
  - cinco KPIs en una fila (5 × 355 px) con la cifra a 56 px;
  - documento de 1080 × 1920, que no se desplaza;
  - reloj de 48 px y etiquetas, leyenda y eventos de 20 px. Lo comprueba el test `:2481`, y la captura lo muestra.
- **N1: `12345:06` cabe de 320 a 1440 px.** Las cinco cifras comparten tamaño en cada ancho:

  | Ancho | 320 | 360 | 1440 | 1920 |
  |---|---|---|---|---|
  | Tamaño | 20 px | 24 px | 28 px | 56 px |

  No hay cortes, y el test `:2551` lo confirma de 320 a 1440 px. Con las cifras normales: 28 px de 320 a 768 px y 56 px a 1440 y 1920 px.
- **N2: decisión sobre `figureLength`.**
  - Elegir un solo tamaño según la cifra más larga se ajusta a R5: 16, 20, 24, 28, 48 y 56 están en la escala, y el texto está en `rem`.
  - También se ajusta a R33: no hay cortes en ningún ancho ni con 8 caracteres.
  - El precio es que en un teléfono las cifras cortas bajan a 28 px aunque cabrían más grandes. Es coherente con «comparten tamaño», y lo acepto.
  - El caso de 9 caracteres o más queda en H10.
- **Diferencia 1 (360 px):** aceptable. El detalle está en «Revisión visual».
- **Problemas:** el muro deja de caber en una vista a 1440 × 900 y 1536 × 864 (H3), y su CLS de carga sube (H4).

## R29 — Pines
- **Medí el contraste yo mismo (F3).** Leí el relleno y el trazo computados de cada pin y comparé con la tesela `#dce5d8`. En los dos temas el trazo es de 2 px y opaco, con opacidad 1/1.

  | Tema | Contorno | Contorno / tesela | Relleno / tesela | Relleno / contorno |
  |---|---|---|---|---|
  | Oscuro | `#0a0a0a` | 15,31:1 | 1,08–1,31:1 | 11,73–14,24:1 |
  | Claro | blanco | 1,29:1 | 6,11–7,48:1 | 7,90–9,68:1 |

  En claro, el contorno no llega a 3:1 frente a la tesela, pero el relleno sí, como admite R29. Cumple en los dos temas.
- **El tema cambia sin recargar, sin duplicar pines y sin recrear el mapa.** Lo medí en P5, en Guardia · Mapa (390 px) y en el Modo muro (1920 px). Alterné el tema cuatro veces:
  - siempre hay 3 `path`;
  - el mapa es el mismo contenedor de Leaflet, marcado con `data-probe`;
  - el trazo sigue a `--pin-halo`: `#fff` en claro y `#0a0a0a` en oscuro.

  Después lancé tres señales SSE (`invalidate`), y una más casi a la vez que el cambio de tema. Siguen 3 pines, en el mismo mapa y con el color correcto.
- **El efecto del mapa no depende de `themeTick`.** Solo depende de `leaflet`, `host` y `room`, así que el mapa no se recrea. Sí se vacía y se rehace el grupo de marcadores, y se vuelve a encuadrar (H5).

## R30 — Guardia
- **Una sola barra fija abajo.** En P6, con sesión de monitorista en los dos temas, el único elemento `position: fixed` es la navegación «Guardia móvil». Axe sale limpio y hay 1 banner, 1 main y 1 h1.
- **Botones.** «Atender» es `btn btn-primary`, y «Ver detalle» y «Reintentar» son `btn`.
  - Los dos de la tarjeta miden 44 px. Lo comprueba el test R30, y yo medí 44 × 161 px en «Atendiendo…».
  - Se van las reglas locales y los respaldos `#d83242` y `white`.
- **La pestaña activa va en `--selected`.** Lo comprueba el test R30 y se ve en las capturas.
- **La opacidad del deshabilitado baja de 0,65 a 0,5, como dice el catálogo de design.md.** Mi medida, con «Atendiendo…» deshabilitado sobre el fondo real (H7):

  | Tema | Contraste efectivo a 0,5 | A 0,65 sería |
  |---|---|---|
  | Claro | 1,91:1 | 3,24:1 |
  | Oscuro | 2,34:1 | 3,93:1 |

  WCAG 1.4.3 exime a los componentes inactivos, y el estado dura lo que la petición. Lo acepto como observación.
- **Sin regresiones.** `r12-keyboard` (2), `dashboard-a11y` (2) y `console-triage-fixes` (14) pasan en mi `./init.sh`, y la fase no cambia esos archivos.

## R31 — Diálogos
- **Los dos diálogos comparten la misma tarjeta.** El de sesión y el de cierre guiado usan `.dialog-card` y `h2.dialog-title` (`app.css`), con:
  - fondo `--panel` y borde 1 px `--line`;
  - radio `--radius-shell`, de 14 px;
  - título 600 en `--type-section`, de 18 px;
  - `::backdrop` en `--backdrop`.

  Lo comprueba el test R31 y se ve en las capturas de cierre guiado (390 claro y 1440 oscuro) y de sesión expirada (320 × 440).
- **`box-sizing: border-box` no cambia el ancho a 320 px.** Medí en P7, a 320 × 440, en los dos temas:
  - el diálogo de sesión mide 286 px de ancho, los mismos que en la fase 2 (x de 17 a 303). Manda el `max-width` del navegador;
  - mide 408 px de alto, con 34 px de desplazamiento interno vertical y ninguno horizontal;
  - tres Tab llevan el foco a «Cancelar», que queda visible;
  - Escape devuelve el foco al disparador.

  A 1440 px mide 440 px, los 27,5rem, que ahora incluyen relleno y borde. El foco vuelve igual.
- **El cierre guiado a 320 px** mide 286 px, sin desplazamiento horizontal y con axe limpio.

## R32–R37 en toda la aplicación
- **R32, accesibilidad: cumple.**
  - El test R32 (`:1865`) pasa: landmarks en `/`, el detalle, `/history`, `/analytics`, `/admin`, `/login` y `/muro`, a 1440 y 390 px.
  - En mis sondas, a 320 px y en los dos temas, Analítica, Muro, Login y las cuatro pestañas de Guardia tienen ≤ 1 banner, 1 main y 1 h1, con axe sin `serious` ni `critical` (P8). Muro y Login no tienen banner, como antes.
  - Axe sale limpio en Administración en modo edición, en Guardia con sesión y en el cierre guiado a 320 px.
  - El test solo mide el orden de tabulación en `/history`, así que lo medí yo (P9) en `/analytics`, `/admin` y Guardia, a 1440 y 390 px. Sigue las zonas salto → «Vistas» → sesión → herramientas → contenido, y dentro del contenido baja de arriba abajo. Las «inversiones» de la sonda son el ciclo de vuelta al principio de la página.
- **R33, reflujo y letra del usuario: cumple dentro de su sobre.**
  - A 320 px no hay desborde del documento en Analítica, Muro, Login, Guardia (4 pestañas) ni Administración (4 secciones), en P3 y P8.
  - A 390 y 1440 px con letra de 20 px, tampoco.
  - Mi barrido F1, de 360 a 1920 px en pasos de 12 px, con letra de 16 y de 20 px, no encuentra desbordes ni recortes de texto en Analítica ni en las cuatro secciones de Administración.
  - Fuera del sobre (320 px con 20 px) aparecen H2 (nuevo) y Analítica a 333 px (anterior, H11).
- **R34, movimiento y estabilidad: cumple.**
  - CLS de `/analytics`: ver R26. Los de Monitoreo, el detalle e Histórico los mide el test R34, ya sin excepciones, y pasa.
  - En mi sonda P10 no hay ninguna transición de geometría, con movimiento reducido ni sin él, en `/analytics`, `/admin`, `/muro`, Guardia y Guardia · Mapa.
  - El muro no entra en la medida de R34; ver H4.
- **R35, sin cambios en la API ni en la lógica: cumple.** `git diff --name-only main...TIV-25-fase-3 -- apps/api packages` sale vacío. Sobre `apps/web/src/lib/` solo sale `theme-colors.ts`, que es de la fase 1.
- **R36, tests sin relajar: cumple.**
  - **Archivos de test que cambian:** solo dos.
    - `ui-dashboard-redesign.spec.ts` añade los tests de R26–R31 y sus ayudantes. Lo único que quita es el bloque `CLS_NOISE`/`CLS_PENDING` del test R34, que así queda más estricto, y cambia el título de ese test para incluir Analítica.
    - `audit-tive-live.spec.ts:357` añade `await stubTiles(page)`. Es preparación, no una expectativa.
  - **Lo demás:** no cambia la configuración de Playwright ni ningún otro test, no hay umbrales relajados y no hay `test.skip`, `.only` ni `.fixme` en `apps/web/tests`.
  - **Tabla «Tests que cambian»:** esta fase no necesita ninguna entrada nueva. Las PNG sueltas cambian como efecto lateral, y lo prevé.
- **R37, capturas y documentación: cumple su parte.**
  - La carpeta tiene 152 PNG, y el test de `ui-redesign-b.spec.ts:95` lo comprueba.
  - `86fe710` cambia 89 y no añade ninguna.
  - `docs/design/maqueta.md` (`14a2e06`) declara `specs/ui-dashboard-redesign/` como referencia vigente y la maqueta como histórica («Si esta página y #25 no coinciden, gana #25»).
  - Quedan pendientes, como dice `tasks.md`, el registro de la aprobación (leader) y el ajuste de la spec de #22 (spec_author).

## Peticiones externas
**Cómo lo comprobé.** Corrí la suite e2e completa de `apps/web` (236 tests, 236 en verde) con la misma configuración que `playwright.config.ts`. Solo cambié una cosa: Chromium arrancó con `--proxy-server=http://127.0.0.1:18999`.
- En ese puerto escuchaba un proxy mío (`/tmp/claude-1000/s/880479300233/scratchpad/rev3/probe/proxy.mjs`). Anotaba cada petición y la rechazaba con 403, sin reenviar nada a la red.
- Chromium no pasa por el proxy lo que va a loopback, así que la API y el estático locales no se vieron afectados.
- Con el informe JSON de Playwright crucé la hora de cada petición con el test que corría en ese momento.

**Resultado (H1).** Solo hubo un host externo, `tile.openstreetmap.org:443`:
- **En la suite completa:** 4 `CONNECT` a las 17:27:10.364Z. Corría `ui-dashboard-redesign.spec.ts:2551`, que empezó a las 17:27:10.010Z y duró 1177 ms.
- **Ese test con `--repeat-each=5`:** 42 `CONNECT`, unas 8 por ejecución. Es sistemático, no ocasional.
- **Los otros dos tests de mapa nuevos:** `:2481` (R28 a 1920) y `:2607` (R29), también con `--repeat-each=5`, dieron 0.
- **Ningún otro spec de la suite pide hosts externos.** `audit-tive-live.spec.ts` ya no los pide: el arreglo de `eb343b9` funciona.

**Causa.** En el bucle del test (`:2567-2568`):
1. `page.unrouteAll` retira el stub de teselas;
2. `open()` (`:27-41`) llama a `page.setViewportSize` sobre la página que todavía muestra el muro anterior, antes de que `fixture()` vuelva a registrar `page.route('https://tile.openstreetmap.org/**')`;
3. el `ResizeObserver` de Leaflet (`OpenAlertsMap.svelte:100`) pide las teselas del área nueva, que ya no tiene ruta.

Lo esperable es que pase sobre todo cuando la ventana crece (de 360 a 768 px y de 1280 a 1440 px), porque aparece área nueva. No lo aislé por tamaño.

**Por qué el reporte no lo vio.** La sonda del implementer era un `beforeEach` temporal solo en `audit-tive-live.spec.ts`. El «resto de la fase» no se observó.

**Arreglo posible,** de una o dos líneas y solo en el test. Cualquiera de estas opciones vale:
- `await page.goto('about:blank')` antes de `unrouteAll`;
- registrar el stub de teselas antes de cambiar el tamaño;
- un `context.route` para las teselas que `unrouteAll` no retire.

Conviene comprobarlo con una sonda que observe la red de toda la suite, no solo la de un archivo.

**Consecuencia para esta revisión.** Mi `./init.sh` ejecutó ese test sin proxy, así que muy probablemente hizo esas peticiones a `tile.openstreetmap.org`. Lo mismo vale para cualquier `./init.sh` desde `fec246f`. Las ejecuciones con proxy no llegaron a la red: el proxy rechazó todo.

## Convenciones
- **Imports.** Los nuevos usan `@/` (`@/lib/theme-colors.ts`). `oxfmt --check` pasa sobre 894 archivos.
- **Svelte 5, según la referencia `svelte-core-bestpractices`:**
  - `figureLength` es un `$derived.by` puro;
  - los `#each` nuevos llevan clave;
  - no hay `$:`, `on:` ni `export let`.

  `themeTick` es un `$state` que sube desde un `MutationObserver` registrado en `onMount`, con limpieza (`OpenAlertsMap.svelte:38-44`). Con `createSubscriber` sería más idiomático, pero es el mismo patrón de `HourlyChart`, aceptado en la fase 2. No bloquea, aunque tiene un efecto secundario (H5).
- **Espaciado.** Los componentes reescritos usan px, como las pantallas de la fase 2, que se aceptaron así. Dos valores quedan fuera de la escala de espaciado (H9): `gap: 6px` en `Analytics.svelte:452` y `padding: 6px 12px` en `Admin.svelte:461`.
- **Tipografía.** Todos los tamaños nuevos están en la escala de design.md: 12, 13, 14, 16, 17, 18, 20, 24, 28, 48 y 56.

## Revisión visual
Leí 22 capturas de `86fe710`. Las saqué con `git show` al scratchpad, para no tocar el árbol. Añadí 5 de mis sondas.

| Captura | Qué veo |
|---|---|
| `analitica-1440x900-dark` | Bien. KPIs en 4 + 3, la gráfica con el eje «Incidencias», «Por tipo» y «Por severidad» con la etiqueta, el nombre y el %, y tablas con banda de cabecera. |
| `analitica-1024x768-light` | Bien. KPIs en 4 + 3, sin cortes. |
| `analitica-390x844-light` | Bien. Filas etiquetadas, y el id largo se parte en dos líneas («TIVE-PRUEBA-OMNISOURCE-» / «0142»), como permite R33. «Vistas» lleva el anillo de foco que deja el flujo de la prueba. «Aplicar rango» deshabilitado se ve tenue, y como inactivo está exento. |
| `admin-catalogo-390x844-light` | Bien. Cuatro secciones, una por fila; filas etiquetadas y «Editar» de 44 px. Muestra «1 pasos» y «2 pasos· Verificar»: diferencia 4. |
| `admin-catalogo-768x1024-dark` | Bien. Secciones en 3 + 1 y la tarjeta con tabla «a sangre». «Meta de atención» se parte en dos líneas dentro de la banda de 44 px. |
| `admin-catalogo-1440x900-dark` | Bien. Una fila de cuatro secciones; la última columna (acciones) no tiene título, como antes. |
| `admin-auditoria-390x844-dark` | Bien. «Buscar», con «Anterior» deshabilitado. |
| `admin-auditoria-1440x900-light` | Bien. Tabla con banda de cabecera y el UUID entero en «Detalle». |
| `admin-usuarios-390x844-light` y `admin-usuarios-1440x900-dark` | Bien. Secciones en cuatro filas a 390 y tarjetas de rol en `--panel2`. |
| `muro-1920x1080-dark` y `-light` | Cinco KPIs en una fila, reloj de 48 px, leyenda con muestra y texto de 20 px. Pines: relleno rosa con halo oscuro en oscuro, y rojo oscuro con halo blanco en claro. La etiqueta `.sev` «Crítica» mide 12 px junto a textos de 20 y 24 px (diferencia 2: una sola apariencia, R4). |
| `muro-1440x900-dark` | Escala de sala y sin cortes. El reloj baja a una segunda fila, bajo el estado del webhook, y la captura mide 970 px de alto: el muro ya no cabe en una vista (H3, H4). |
| `muro-768x1024-light` | Cinco tarjetas en una fila con cifras de 28 px. Bien. |
| `muro-360x800-dark` | La comparo con la de la fase 2. Ver «Diferencia 1» abajo. |
| `guardia-alertas-390x844-dark` y `-light` | Tarjetas de radio 12, `.sev`, «Ver detalle» secundario de 44 px y la pestaña activa en `--selected`. En la matriz no sale «Atender» porque no hay sesión; lo cubre el test R30. La barra fija aparece a media imagen por ser captura de página completa. |
| `guardia-mapa-390x844-dark` y `-light` | Mapa gris (diferencia 5). Los pines se ven con su halo. |
| `cierre-guiado-390x844-light` y `-1440x900-dark` | Tarjeta modal de radio 14, borde `--line`, título de 18 px y fondo `--backdrop`. Detrás, el mapa del panel de contexto está gris o cargando: es el N1 de la fase 2, anterior. |
| `login-dialogo-expirado-320x440-light` | Comparada con la fase 2: mismo ancho (286 px), título de 18 px. «Cancelar» queda bajo el desplazamiento interno y con color de hover (diferencia 6). Es artefacto de la captura, y en P7 el foco llega y se ve. |
| Sondas: `admin-320-dark`, `admin-768-light`, `analitica-vacia-390-light`, `muro-360-dark` y `auditoria-320-20px` | Bien, salvo la última, que muestra H2: el campo de búsqueda sin borde derecho y «example.te\|st» y el UUID cortados por la tarjeta. |

**Sin datos reales.** Correos `@example.test`, dispositivos `PRUEBA` y UUID de prueba.

**Diferencias del reporte que evalúo:**
- **Diferencia 1 (muro a 360 px): aceptable.** La mido en P4 y es cosmética.
  - **El hueco** de unos 74 px entre el estado y el reloj viene de `grid-template-rows: minmax(3.5rem, auto) auto` (`Wall.svelte:452`). Es la reserva de R34 para que el estado se parta sin mover el reloj, y ya estaba en la fase 2. No viene de la reserva de 24,5rem.
  - **Las tarjetas altas** (140 px) salen de `grid-auto-rows: 1fr` (`Wall.svelte:231`), que iguala todas a la más alta: «Más antigua sin atender», con la etiqueta en dos líneas, la cifra y «Meta». La sección mide 452 px, más que los 392 de la reserva, así que la reserva no manda.
  - El Modo muro en un teléfono es un uso marginal, y R28 solo fija 1920 × 1080. Lo dejo al humano al aprobar las capturas.
- **Diferencia 4 («1 pasos», «2 pasos· Verificar»): fuera de alcance.** El texto es anterior a #25. Es un defecto menor de redacción del catálogo (plural y espacio antes del punto medio). Recomiendo registrarlo aparte.
- **Diferencia 5 (mapa gris en Guardia · Mapa): artefacto de la captura.** El reloj fijo de la fixture congela el fundido de las teselas de Leaflet, que depende del tiempo. El muro no lo sufre porque fuerza `opacity: 1` a las teselas con movimiento reducido; Guardia no tiene esa regla. En el producto real, Guardia funde las teselas 200 ms incluso con movimiento reducido. Es anterior a la fase y lo anoto como observación de R34, sin bloquear.
- **Diferencias 2, 3, 6 y 7:** de acuerdo con el reporte. Son de diseño o de captura, y no afectan a ningún requisito.

## Output de ./init.sh

Una sola ejecución completa, sin `--harness-only`, sobre `42eb697`. Era la punta de `TIV-25-fase-3` al empezar; después el leader añadió `294bd36`, que solo toca documentos del harness. Salió con **exit 0** a la primera, en 8 min 56 s. No hubo `EADDRINUSE` ni el candado de reconciliación.

El chequeo del harness de #27 ya no falla: `42eb697` devolvió #27 a `pending`. No hizo falta correr los pasos a mano.

```
→ Verificando entorno...            ✅ node 26.14.0 · pnpm · docker · graphify
→ Verificando variables de entorno  ✅ .env encontrado · DATABASE_URL definida
→ Instalando dependencias...        ✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
⚠️  Feature en progreso: ui-dashboard-redesign
✅ (24 features) supera los gates · ✅ Feature 'ui-dashboard-redesign' supera los gates para in_progress
✅ STATUS.md sincronizado con feature_list.json
→ Build...                          ⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Tests...
  apps/api test             ℹ tests 479 · pass 479 · fail 0
  apps/web test             ℹ tests 95 · pass 95 · fail 0
  apps/web test:e2e         236 passed (7.8m)
  tooling                   ℹ tests 54 · pass 54 · fail 0
  apps/web test:integration ℹ tests 0
  apps/api test:integration ℹ tests 204 · pass 204 · fail 0
  tooling integration       ℹ tests 4 · pass 4 · fail 0
✅ Tests pasados (528 s)
→ Lint...   oxfmt --check: All matched files use the correct format. (894 files)   ✅ Lint sin errores
→ Typecheck...  svelte-check: 402 FILES 0 ERRORS 0 WARNINGS 0 FILES_WITH_PROBLEMS · tsc --noEmit   ✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.
  Features: 22/27 completadas | 2 pendientes
  Próxima feature: [#26] context-panel-live-refresh (P1)
real 8m55.545s
EXIT=0
```

La suite reescribió 24 capturas de `apps/web/tests/screenshots/`. Seis son de `ui-redesign/`:
- `analitica-1024x768-dark`;
- `guardia-mapa-360x844-dark`;
- `muro-1024x768-light`, `muro-1920x1080-light`, `muro-360x800-dark` y `muro-390x844-dark`.

Las demás son capturas sueltas. Las restauré con `git checkout -- apps/web/tests/screenshots`, y otra vez después de mi segunda ejecución de la suite (ver «Peticiones externas»).

Log completo: `/tmp/claude-1000/s/880479300233/scratchpad/rev3/init-full.log`.

---

# Segunda revisión

- **Fecha:** 2026-12-11, 13:06 CST.
- **Rango:** `701e8b2..5c7cf16`, con HEAD en `5c7cf16`.
- **Commits de #25:**
  - `ed07016` (H1);
  - `87dcebb` y `61e9bea` (H3 y H4);
  - `9ba7f99` (H2);
  - `db9d353` (H5);
  - `720db5b` (H11);
  - `0368b4e` (H6);
  - `d02472b` (H8 y H9);
  - `a802d47` (las 69 capturas);
  - `5c7cf16` (trazabilidad y reporte).
- **Commits que no son de #25:**
  - `701e8b2`, la nota del leader sobre H10 en `design.md`;
  - `9a0cdee`, de la otra sesión: pasa #27 a `spec_ready`.

  Es el único commit del rango que toca `feature_list.json`, `STATUS.md` o `progress/current.md`.

Veredicto: **RECHAZADO** (`changes_requested`). Hay un único motivo, un hallazgo nuevo (H12).

> **Motivo único: H12, una regresión de esta ronda.** Con la letra del navegador a 20 px, el muro corta la segunda parte del estado del webhook, «· último evento hace 5 s».
> - **Dónde corta.** Entre 1024 y 1127 px, y entre 1440 y 1599 px de ancho:
>   - a 1440 px corta 157 px y solo se lee «· último event»;
>   - a 1536 × 864 corta 61 px;
>   - a 1024 px corta 104 px;
>   - con letra de 18 px corta 2 px a 1440.
> - **Antes no cortaba.** Pasé el mismo barrido de 768 a 1920 px, de 8 en 8, con letra de 16, 18 y 20 px, sobre el build de `701e8b2` (ronda 1): 0 px cortados en todos los anchos.
> - **Causa.** `87dcebb` pone la cabecera del muro en una rejilla `auto max-content minmax(0, 1fr) auto` (`Wall.svelte:455-458`), y el estado queda en la columna `minmax(0, 1fr)`.
>   - `.wh-time` es `flex: none` (`WebhookIndicator.svelte:68-71`).
>   - `.wh-pill` tiene `overflow: hidden` (`WebhookIndicator.svelte:57`).
>
>   Cuando la hora no cabe en esa columna, ni baja ni se parte: se corta. Antes, con la cabecera en flex, el reloj cambiaba de fila (H3/H4), pero no se cortaba nada.
> - **Requisitos.** Va contra:
>   - R5: «WHEN cambia la raíz, THE SYSTEM SHALL escalar los textos en proporción»;
>   - R33: «sin recortes de datos».
>
>   Es el mismo criterio que H2 en la ronda 1: un recorte con letra de 20 px. Es menor, pero el implementer lo corrige o el humano lo acepta de forma explícita. Aquí, además, lo introduce la propia corrección.
> - **Ningún test lo ve.** El test R28 nuevo y las capturas usan letra de 16 px. Con 16 px no hay recorte en ningún ancho de 320 a 1920 px.
> - **Qué haría falta.**
>   - Que la hora del estado del muro, a partir de 768 px, se parta o tenga sitio en su columna, sin devolver el reloj a otra fila ni romper la vista única de 1440 × 900 y 1536 × 864.
>   - Un test que, con la raíz a 20 px, a 1024, 1440 y 1536 px, compruebe que el rectángulo de `.wh-time` queda dentro del de `.wh-pill`.
>
> **El resto de la ronda está corregido.** Lo verifiqué con sondas propias:
> - H1: la suite e2e completa a través de un proxy de registro: 241/241 y 0 peticiones a hosts externos;
> - H2, H3, H4, H5, H6, H8, H9 y el fundido de H11.
>
> Para aprobar basta una revisión corta de H12 y de su test.
>
> **`./init.sh`.**
> - **Primera ejecución:** exit 1 por la intermitencia conocida `EADDRINUSE` en un `beforeAll` (puerto 57214, `r11-states.spec.ts` y `ui-console.spec.ts`).
> - **Segunda ejecución completa:** exit 0 en 8 min 42 s, con 241 e2e.
>
> **`muro-390x844-dark.png`:** hay que regenerarla antes de enseñársela al humano (ver «Revisión visual»).

## Estado de cada hallazgo

| ID | Ronda 1 | Commit | Estado | Cómo lo comprobé |
|---|---|---|---|---|
| H1 | bloqueante | `ed07016` | **Corregido** | Proxy de registro sobre la suite e2e completa: 241 de 241 en 7,6 min, 0 peticiones externas (ver «Peticiones externas, ronda 2») |
| H2 | menor | `9ba7f99` | **Corregido** | Auditoría, Catálogo, Usuarios y Conciliación sin desbordes ni recortes de 320 a 1920 px, con letra de 16 y 20 px |
| H3 | menor | `87dcebb`, `61e9bea` | **Corregido, con la regresión H12** | El muro cabe en una vista; el reloj no cambia de fila |
| H4 | observación | `87dcebb` | **Corregido** | CLS del muro entre 0,009 y 0,028 en todos los anchos |
| H5 | menor | `db9d353` | **Corregido** | Zoom y encuadre conservados; sin pines duplicados |
| H6 | menor | `0368b4e` | **Corregido** | «Anterior» de Auditoría a opacidad 0,5 |
| H7 | aceptado | — | Sin cambios | Aceptado en la ronda 1 |
| H8 | cosmético | `d02472b` | **Corregido** | 0 apariciones de `an-controls` en `apps/web/src` |
| H9 | cosmético | `d02472b` | **Corregido** | Ambos espaciados, de la escala |
| H10 | observación | `701e8b2` (leader) | Anotado en `design.md` | — |
| H11 | observación | `720db5b` | **Fundido corregido.** El desborde de Analítica sigue (preexistente, fuera de esta ronda) | Teselas a opacidad 1; Analítica desborda +13 y +3 px |
| H12 | — (nuevo) | — | **Abierto**, menor; es una regresión de `87dcebb` | Ver el motivo del veredicto y «Medidas» |

Detalle de cada comprobación:

- **H2.**
  - Barrí de 12 en 12 px.
  - Comprobé que `overflow-wrap: anywhere` no parte palabras en 8 combinaciones de ancho y letra:
    - en filas: 320 px con 20 px y 390 px con 16 px;
    - en tabla: 700, 768, 1024, 1440 y 1920 px con 16 px, y 1024 px con 20 px.
  - Mi captura a 320 px con 20 px lo enseña todo visible: el buscador entra en la tarjeta y los valores se ajustan en varias líneas.
- **H3.**
  - Documento del muro, ronda 1 → ronda 2:
    - 1440 × 900: 970 → 900;
    - 1536 × 864: 942 → 864;
    - 1600 × 900: 900 → 900;
    - 1920 × 1080: 1080 → 1080;
    - 2560 × 1440: 1440 → 1440.
  - El reloj va en la primera fila desde 1024 px, y en la segunda por debajo.
  - La línea de estado mantiene juntas sus dos partes (`61e9bea`).
- **H4.**
  - Con el webhook retenido 1,5 s, el reloj no cambia de fila durante la carga entre 768 y 1920 px.
  - En la ronda 1 saltaba 68–76 px a 768, 900, 1024, 1440 y 1536 px.
  - El CLS está en «Medidas».
- **H5.** En Guardia · Mapa:
  - **Zoom y tema.** Tras zoom y arrastre, tres cambios de tema:
    - la vista se conserva;
    - el mapa es el mismo contenedor;
    - hay 3 trazados;
    - el halo es `#fff` / `#0a0a0a`.
  - **Señales.**
    - Tres señales SSE: 3 trazados, sin duplicados.
    - Tema y señal a la vez, o señal y luego tema: 3 trazados, con el halo del tema.
  - **Muro.** El muro repinta igual.
  - Las señales siguen reencuadrando. Eso es de #26, como dice el reporte.
- **H6.** Lo comprobé con mi sonda y en la captura `admin-auditoria-390x844-light`. El test nuevo cubre además «Verificando…» del acceso.
- **H9.**
  - `.an-kpi-top` usa `--space-2` (8 px).
  - Los enlaces de sección usan `--space-1 --space-3` (4 y 12 px).
  - Las dos medidas son de la escala de `design.md:130`.
- **H11.**
  - Guardia · Mapa con movimiento reducido: teselas a opacidad 1.
  - Analítica a 320 y 332 px con letra de 20 px desborda +13 y +3 px, igual que en la ronda 1. El leader solo autorizó corregir el fundido.

`fresh()` (H1) solo añade `goto('about:blank')` antes de `unrouteAll` en los bucles de R28–R31. No quita ni relaja ninguna expectativa, y el test R28 conserva todas las de la ronda 1. En el rango no hay `skip`, `only` ni `fixme` nuevos.

## Medidas de la ronda 2 (sondas propias)

Usé los dist de HEAD y de `701e8b2` (ronda 1), con datos locales de la fixture visual, API muerta en `127.0.0.1:1` y Chromium apuntando a un proxy inexistente (cualquier petición externa fallaría).

**CLS de carga del muro**, peor de 6 cargas:

| Ancho | Ronda 1 | Ronda 2 | Ronda 2, datos con 600 ms de retraso |
|---|---|---|---|
| 360 | 0,0232 | 0,0232 | 0,0169 |
| 390 | 0,0279 | 0,0279 | 0,0147 |
| 768 | 0,0775 | 0,0111 | 0,0039 |
| 1024 | 0,0799 | 0,0091 | 0,0087 |
| 1280 | 0,0097 | 0,0102 | 0,0064 |
| 1440 | 0,0670 | 0,0151 | 0,0129 |
| 1536 | 0,0467 | 0,0127 | 0,0127 |
| 1920 | 0,0063 | 0,0096 | 0,0054 |

Coinciden con las del reporte (0,0109 / 0,0091 / 0,0132 / 0,0129 / 0,0082) dentro del ruido.

**Cabecera, reservas y mapa de sala, de 320 a 1600 px** (de 16 en 16), y W1 de 1280 a 2560 px:
- **Con letra de 16 px:** ni desbordes, ni recortes, ni solapes entre estado, título y reloj. El ancho del estado nunca baja de 60 px.
- **Cuerpo y mapa:** el cuerpo mide 395 px a 1536 × 864 y 431 px a 1440 × 900, frente al mínimo de 352 px (`22rem`). En mi captura a 1536 × 864, el mapa de sala mide unos 204 px, por encima de su mínimo de 192 px (`12rem`). Muestra las teselas y el pin.
- **Con letra de 20 px:** solo aparece H12.
- **1280 × 720 y 1366 × 768:** siguen desplazando (791 px; en la ronda 1, 771). No están en R28 y lo dejo como observación.

**H12, píxeles cortados de `.wh-time` fuera de `.wh-pill`** (de 768 a 1920 px, de 8 en 8):

| Letra | Ronda 1 | Ronda 2 |
|---|---|---|
| 16 px | 0 | 0 |
| 18 px | 0 | 2 a 1440 px |
| 20 px | 0 | 104→8 de 1024 a 1120 px; 157→5 de 1440 a 1592 px (61 a 1536) |

Mis capturas a 1440 y 1024 px con 20 px lo enseñan: «· último event» y «· último even» cortados, sin puntos suspensivos. Están en:
- `/tmp/claude-1000/s/880479300233/scratchpad/rev3b/probe/shots/r2-muro-1440-20px.png`
- `/tmp/claude-1000/s/880479300233/scratchpad/rev3b/probe/shots/r2-muro-1024-20px.png`

**axe:** 0 incidencias serias o críticas en:
- `/analytics` a 1440 px, con los dos temas;
- `/admin` a 1440 y 320 px, con los dos temas;
- `/muro` a 1920 y 768 px, con los dos temas;
- `/` a 390 px, con los dos temas.

**Observación preexistente, no de esta ronda.** A 320 px con letra de 20 px, el `h1` «Administración» se parte como «Administració / n» (`overflow-wrap: anywhere`). El build de la ronda 1 hace lo mismo.

## Peticiones externas, ronda 2 (H1)

- **Método.** Un proxy HTTP local registra y rechaza con 403 toda petición y todo `CONNECT`, sin reenviar nada. Es una copia de la sonda del implementer en mi scratchpad, con mi propio registro y salida.
  - La config es la de `apps/web/playwright.config.ts`, más Chromium con `--proxy-server=http://127.0.0.1:18999`.
  - El loopback no pasa por el proxy, así que todo lo que llega a él es un host externo.
- **Suite e2e completa** sobre HEAD: **241 passed (7,6 min)**. El registro solo tiene la línea de arranque: **0 peticiones y 0 `CONNECT`**. Para comparar, en la ronda 1 hubo unas 8 por ejecución.
- **Fuera del navegador compartido.** Busqué en `apps/web/tests` `chromium.launch`, `launchPersistentContext`, `request.newContext` y URL externas. No hay ningún cliente fuera del navegador compartido.
  - Las únicas URL externas son el patrón de stub `https://tile.openstreetmap.org/**`, que intercepta las teselas sin pedirlas (`helpers/visual/fixture.ts:135` y `ui-extensions.spec.ts:101`).
  - Aparece también el namespace SVG de w3.org.
- El proxy está parado (lo comprobé por puerto y por proceso).

## Revisión visual de la ronda 2

Revisé 13 capturas de `a802d47`, más las 2 de `muro-390x844-dark`.

| Captura | Resultado |
|---|---|
| `muro-768x1024-light` | OK. Reloj en su segunda fila, a la derecha; etiquetas de KPI en dos líneas; teselas y pin. |
| `muro-1024x768-dark` | OK. Reloj en la primera fila; estado en dos líneas; pin centrado. |
| `muro-1440x900-dark` | OK. Cabe en 900 px; estado en dos líneas en la columna central; cinco KPIs; pin visible. |
| `muro-1440x900-light` | OK. Igual que el oscuro; «Más antigua sin atender» cabe en una línea. |
| `muro-1920x1080-light` | OK. Estado en una línea junto al título; mapa con el pin centrado. |
| `guardia-mapa-390x844-dark` | OK. Teselas, pin centrado con halo, leyenda y lista. |
| `guardia-mapa-360x844-light` | OK. Igual en claro. |
| `admin-auditoria-390x844-light` | OK. Filas; valores largos ajustados; «Anterior» a 0,5. |
| `admin-auditoria-1024x768-dark` | OK. Tabla; «Detalle» se ajusta sin recortes. |
| `admin-catalogo-390x844-dark` | OK. Aviso, filas y botones «Editar» completos. |
| `analitica-1440x900-light` | OK. 4 + 3 KPIs, gráfica, barras y tablas. |
| `analitica-768x1024-dark` | OK. 2 + 2 + 3 KPIs; nada recortado. |
| `muro-390x844-dark` (la versión de `86fe710`, la que está en la rama) | **No vale.** El mapa tiene una banda gris de unos 50 px a la izquierda y el pin no se ve. |

**Hay que regenerar `muro-390x844-dark.png` antes de enseñársela al humano.**
- Con el mismo código salió bien en mis dos ejecuciones de la suite (390 × 1586, mapa lleno de teselas y pin centrado).
- Es la intermitencia de captura que describe el reporte, no un fallo de la app. Aun así, la versión de la rama enseña justo el mapa del muro móvil sin su pin.

Cada ejecución completa de la suite reescribió 3 capturas de la matriz:
- `analitica-1920x1080-dark`;
- `login-dialogo-expirado-320x440-light`;
- `muro-390x844-dark`.

En la segunda ejecución de `./init.sh` también reescribió:
- `muro-1920x1080-dark`;
- `muro-360x800-dark`;
- `muro-360x800-light`.

Comparé cada una con la de HEAD, píxel a píxel (fuzz 2 %):
- `login-dialogo-expirado-320x440-light` y `muro-1920x1080-dark`: 0 píxeles distintos.
- `analitica-1920x1080-dark`: 652 píxeles en la zona de la gráfica; es ruido de antialiasing.
- `muro-360x800-*` y `muro-390x844-dark`: unos 1 800–1 900 píxeles, todos dentro del mapa (308 × 224 en y = 998).
  - La nueva `muro-360x800-dark` salió **sin pin**: el mapa quedó desplazado.
  - Las de HEAD a 360 px están bien.

El generador de las capturas del mapa del muro en móvil sigue siendo intermitente. Por eso, al regenerar `muro-390x844-dark.png`, hay que mirarla antes de commitearla. Lo ideal sería que `verify()` esperara a que el mapa termine de encuadrar, pero no lo exijo para cerrar.

Las restauré todas con `git checkout -- apps/web/tests/screenshots`.

## Output de ./init.sh, ronda 2

**Primera ejecución** (HEAD `5c7cf16`): **exit 1** en 7 min 52 s.
- La API pasó 479/479 y los tests unitarios de la web 95/95.
- e2e: **224 passed, 2 failed, 15 did not run**.
  - Fallaron `r11-states.spec.ts:36` y `ui-console.spec.ts:134`, los dos en `beforeAll` con `listen EADDRINUSE: address already in use 127.0.0.1:57214`. Es la intermitencia conocida.
  - Ninguno es de #25. No había nada mío en ese puerto: mis sondas no corrían entonces.
  - Al cortarse la cadena, tooling, integración, lint y typecheck no corrieron.
- Justo después, la suite e2e completa a través del proxy dio **241 passed**, incluidos los dos archivos afectados.

**Segunda ejecución** (mismo HEAD, completa, sin `--harness-only`): **exit 0** en 8 min 42 s. Sin `EADDRINUSE` ni candado de reconciliación.
- **Harness:**
  - archivos presentes y `feature_list.json` válido;
  - todos los gates en verde, con `ui-dashboard-redesign` en `in_progress` y `elevenlabs-unit-voice` en `spec_ready`;
  - `STATUS.md` sincronizado.
- **API:** 479/479.
- **Web, unitarios:** 95/95.
- **e2e:** **241 passed (7,6 min)**, sin flaky.
- **Tooling:** 54/54.
- **Integración:** web 0, API 204/204 y tooling 4/4.
- **Lint:** `oxfmt --check` sin cambios en 894 archivos.
- **Typecheck:** `svelte-check` dio 0 errores y 0 avisos en 402 archivos, y `tsc` terminó sin errores.
- Termina con «✅ Todo verde. Listo para trabajar.».

Las dos ejecuciones reescribieron capturas (ver arriba) y las restauré con `git checkout -- apps/web/tests/screenshots`.

## Lo que hice y lo que no, ronda 2

- **Red.**
  - No hice peticiones a Tive ni a servicios externos.
  - El proxy confirma 0 peticiones de la suite, y mis sondas iban contra un proxy inexistente.
  - No leí `.env` ni `secret/`. La config de la sonda carga `.env` igual que `playwright.config.ts`, sin imprimirlo.
- **Servidores del humano.**
  - No toqué los puertos 3000 ni 5173 ni su base.
  - Mis servidores usaron los puertos 58921–58933 (sondas) y 18999 (proxy). Al terminar no queda ninguno de esos puertos en escucha, y no queda ningún proceso mío (proxy, servidores ni navegadores).
- **Repositorio.**
  - Solo escribí en este archivo.
  - No toqué código, commits, ramas, `feature_list.json`, `STATUS.md`, `progress/current.md` ni nada de #27.
  - Las capturas que reescribieron `./init.sh` y la suite quedaron restauradas.
- **Material de las sondas:** `/tmp/claude-1000/s/880479300233/scratchpad/rev3b/`, con las sondas en `probe/` y el proxy en `net/`.

---

# Tercera revisión

- **Fecha:** 2026-12-11, 15:26 CST.
- **Rango:** `7b54eed..fce615f`, con HEAD en `fce615f`. Revisión corta: H12, el cambio de `verify()` y la captura regenerada.
- **Commits:**
  - `4b37ade`, H12;
  - `83cc4ea`, `verify()`;
  - `8dea509`, `muro-390x844-dark.png`;
  - `fce615f`, reporte y trazabilidad.

  Ninguno toca la API, `packages/`, `apps/web/src/lib/`, `feature_list.json`, `STATUS.md`, `progress/current.md` ni #27.

Veredicto: **APROBADO** (`approved`)

> - **H12, cerrado.** Pasé el mismo barrido de la ronda 2 (768–1920 px de 8 en 8, letra de 16, 18 y 20 px): **0 px cortados en todos los anchos.**
>   - Sin desbordes, recortes ni solapes nuevos en la cabecera de 320 a 1600 px, con 16 y 20 px.
>   - El reloj sigue en su fila (la primera desde 1024 px) también durante la carga.
>   - 1440 × 900 y 1536 × 864 siguen en una vista.
>   - El CLS de carga está en el rango de la ronda 2.
> - **El test nuevo falla sobre `7b54eed` y pasa sobre `4b37ade`.**
>   - En rojo da exactamente mis cifras: 104, 157, 61 y 2 px.
>   - No quita ni relaja ninguna expectativa.
> - **`verify()` solo estabiliza la captura.**
>   - Fija el mapa al tamaño que ya tiene, y solo mientras dura `page.screenshot`, después de axe y de la comprobación de desbordes.
>   - Tasa de mapas a medias, en árboles aislados: **antes, 4 de 40; ahora, 0 de 40**. Cuadra con el 8 de 40 → 0 de 40 del reporte.
> - **`muro-390x844-dark.png`** (`8dea509`): teselas y pin centrado. Es idéntica, píxel a píxel, a la buena que generé en la ronda 2.
> - **`./init.sh` completo:** exit 0 al primer intento, con 242 e2e en verde (las 241 de antes más el test nuevo).
>
> Dejo dos observaciones que no bloquean, O1 y O2.
> - **O1 es preexistente y de #17, no de #25.** Con dos cambios de tamaño reales seguidos, sin pausa, el mapa del muro puede quedar descentrado o sin pin. Pasa igual en el build de la ronda 1 y no pasa con una pausa de 1 s. El leader decide si merece un issue aparte.

## H12

**Sonda de la ronda 2 sobre el build de `4b37ade`.** Es el mismo `src` que `fce615f`: lo construí en un árbol aislado de mi scratchpad.

| Medida | Ronda 2 (`7b54eed`) | Ronda 3 (`4b37ade`) |
|---|---|---|
| Píxeles cortados de `.wh-time`, 768–1920 px de 8 en 8, letra de 16 px | 0 | **0** |
| Ídem con 18 px | 2 a 1440 | **0** |
| Ídem con 20 px | hasta 157 (1024–1120 y 1440–1592) | **0** |
| Cabecera de 320 a 1600 px (de 16 en 16), con 16 y 20 px: desbordes, recortes, solapes de estado, título y reloj, ancho del estado < 60 px | con 20 px: el corte de H12 | **ninguno** |
| Documento a 1440 × 900 / 1536 × 864 / 1920 × 1080 | 900 / 864 / 1080 | **900 / 864 / 1080** |
| Reloj en la primera fila desde 1024 px; en la segunda a 768 y 900 | sí | **sí** |
| Fila del reloj antes y después de cargar el estado (webhook retenido 1,5 s), 768–1920 px | no cambia | **no cambia** |
| Alto del estado con 16 px tras la carga (768–1280 / 1440–1920) | 36 / 56 px | **36 / 56 px** |

**CLS de carga del muro**, peor de 6 cargas, ronda 3. Entre paréntesis, el valor de la ronda 2.

| Ancho | Normal | Datos con 600 ms de retraso |
|---|---|---|
| 360 | 0,0232 (0,0232) | 0,0169 |
| 390 | 0,0279 (0,0279) | 0,0147 |
| 768 | 0,0105 (0,0111) | 0,0039 |
| 1024 | 0,0091 (0,0091) | 0,0087 |
| 1280 | 0,0102 (0,0102) | 0,0099 |
| 1440 | 0,0132 (0,0151) | 0,0115 |
| 1536 | 0,0113 (0,0127) | 0,0127 |
| 1920 | 0,0082 (0,0096) | 0,0054 |

**Cómo se ve con 20 px.** La hora se parte en su columna por los espacios, sin partir palabras.
- A 1024 px: «· último / evento hace / 5 s».
- A 1440 px el estado ocupa 5 líneas: «Webhook Tive / en línea / · último / evento hace 5 / s».

Todo se lee y nada se corta ni se solapa con el reloj o los KPIs. Las capturas:
- `/tmp/claude-1000/s/880479300233/scratchpad/rev3b/probe/shots/r3-muro-1440-20px.png`
- `/tmp/claude-1000/s/880479300233/scratchpad/rev3b/probe/shots/r3-muro-1024-20px.png`

**Test nuevo, `R33 (#25): con letra de 18 y 20 px, el estado del muro no corta «· último evento…» a 1024, 1440 y 1536 px`.** Lo corrí con la spec de `fce615f` en dos árboles aislados.
- **Sobre el `src` de `7b54eed`: falla.** Da 12 entradas: para cada caso, caja, texto y `scrollWidth`.
  - 1024 × 768 con 20 px: 104 px;
  - 1440 × 900 con 20 px: 157 px;
  - 1536 × 864 con 20 px: 61 px;
  - 1440 × 900 con 18 px: 2 px.
- **Sobre el `src` de `4b37ade`: pasa** (1 passed).
- **Nada relajado.** En el rango, las únicas líneas quitadas de `apps/web/tests` son la llamada a `page.screenshot` de `verify()`. Vuelve igual, con las mismas opciones, dentro del `try`.
- No hay `skip`, `only` ni `fixme`.
- La trazabilidad (R33 y R37) cita `4b37ade`, `83cc4ea` y `8dea509`, y los tres existen.

## `verify()` (`83cc4ea`)

**Qué hace.** Antes de `page.screenshot`, fija el `width` y el `height` en línea de cada `.leaflet-container` a sus valores calculados. Después, en un `finally`, le devuelve su atributo `style` tal como estaba (o lo quita si no tenía).

**Por qué no esconde un fallo de la app:**
- Las comprobaciones de `verify()` (axe y la lista de desbordes) corren antes y sin la fijación.
- La fijación usa el tamaño que el mapa ya tiene en esa vista. Por eso la captura enseña lo que vería un usuario con ese tamaño de ventana.
- Lo único que evita es que el propio `fullPage` de Playwright encoja la ventana un instante y el mapa reaccione a mitad de captura. Eso no es un estado que un usuario vea.
- El reporte compara los 152 estados con HEAD y solo cambian `muro-390x844-dark` (la corrección) y el ruido de la gráfica de Analítica. Mis comparaciones de esta ronda coinciden (ver «Output de ./init.sh, ronda 3»).

**Tasa de mapas a medias.**
- **Método.** Corrí «matriz 360 dark» y «matriz 390 dark» de `ui-redesign-a.spec.ts` 20 veces, en dos árboles aislados con el mismo `src` (`4b37ade`). Uno tenía el `fixture.ts` de `7b54eed` y el otro el de `fce615f`. Conté las capturas del muro cuyo mapa difiere de la buena en más de 300 px (fuzz 2 %).
- **`verify()` anterior: 4 de 40** con el mapa a medias. Los fallos fueron 3 a 360 px y 1 a 390 px.
- **`verify()` nuevo: 0 de 40.**
- Con el 8 de 40 → 0 de 40 del implementer, suman 12 de 80 → 0 de 80.

**O1, preexistente, no bloquea.** ¿Le pasa a un usuario lo mismo con cambios de tamaño reales? Lo probé con cambios reales de ventana en el muro (10 repeticiones por caso), sin capturas de por medio.
- **El origen.** El `ResizeObserver` del componente llama a `invalidateSize({ pan: false })` (`OpenAlertsMap.svelte:100`, desde `af92868`, #17), y el `resize` de ventana de Leaflet llama a `invalidateSize` con `pan`.
- **Cuándo pasa.** Con dos cambios seguidos y sin pausa, los dos compiten:
  - el mapa puede quedar descentrado 113–137 px;
  - al girar a 844 × 390 y volver enseguida, el pin queda sin dibujar en 6 de 10.
- **Mismo resultado en el build de la ronda 1 (`701e8b2`):** 6 de 10, y desplazamientos de 124 y 132 px.
- **Con 1 s entre un cambio y otro** (un giro real del móvil), el pin se ve siempre y queda a ≤ 39 px del centro, en los dos builds.
- No es de #25 ni lo empeora esta ronda, y `verify()` no tapa nada nuevo. Si el leader quiere, puede abrir un issue para alinear los dos `invalidateSize`.

## Captura `muro-390x844-dark.png` (`8dea509`)

- 390 × 1586.
- El mapa está lleno de teselas y el pin crítico, centrado con su halo, sin banda gris.
- Es idéntica (AE 0, fuzz 2 %) a la buena que generé en la ronda 2.
- Ya se puede enseñar al humano.

## Output de ./init.sh, ronda 3

**Una sola ejecución** sobre HEAD `fce615f`, completa y sin `--harness-only`: **exit 0 al primer intento**. No hubo `EADDRINUSE` ni candado de reconciliación.
- **Harness:**
  - gates en verde, con `ui-dashboard-redesign` en `in_progress` y `elevenlabs-unit-voice` en `spec_ready`;
  - `STATUS.md` sincronizado.
- **API:** 479/479.
- **Web, unitarios:** 95/95.
- **e2e:** **242 passed (7,8 min)**, las 241 de la ronda 2 más el test nuevo de H12.
- **Tooling:** 54/54.
- **Integración:** web 0, API 204/204 y tooling 4/4.
- **Lint:** `oxfmt --check` sin cambios.
- **Typecheck:** `svelte-check` dio 0 errores y 0 avisos en 402 archivos, y `tsc` terminó sin errores.
- Termina con «✅ Todo verde. Listo para trabajar.».

`time` marca 80 min 56 s, pero no es el tiempo de la suite: la máquina se suspendió dos veces durante la ejecución (un `sleep 20` mío tardó 34 min en volver). Playwright da 7,8 min para la e2e.

**Capturas reescritas por la suite.** Reescribió las de siempre fuera de la matriz y 6 de la matriz. Comparé cada una de la matriz con HEAD:
- `muro-1440x900-{dark,light}`, `muro-1920x1080-{dark,light}` y `login-dialogo-expirado-320x440-light`: AE 0 con fuzz 2 % y < 1 px sin fuzz. Es ruido de codificación.
- `analitica-1920x1080-dark`: AE 652, el ruido de la gráfica de siempre.
- **`muro-390x844-dark`, `muro-360x800-dark` y `muro-360x800-light` no se reescribieron:** salieron idénticas byte a byte a las de HEAD, ya con el `verify()` nuevo.

Las restauré todas con `git checkout -- apps/web/tests/screenshots`.

## Observaciones, ronda 3

- **O1** (preexistente, de #17): la competencia entre los dos `invalidateSize` del mapa ante dos cambios de tamaño seguidos. Está arriba, en «`verify()` (`83cc4ea`)». No bloquea.
- **O2** (cosmético): con letra de 20 px, a 1440 px el estado del muro ocupa 5 líneas y separa «5» de «s».
  - Un espacio de no separación entre la cifra y la unidad lo evitaría.
  - Es opcional y no bloquea.

## Lo que hice y lo que no, ronda 3

- **Red.**
  - No hice peticiones a Tive ni a servicios externos.
  - Mis árboles y sondas usaban un proxy inexistente, así que cualquier petición externa habría fallado.
  - No leí `.env` ni `secret/`.
- **Servidores del humano.** No toqué los puertos 3000 ni 5173 ni su base.
- **Repositorio.**
  - Solo escribí en este archivo.
  - No toqué código, commits, ramas, `feature_list.json`, `STATUS.md`, `progress/current.md` ni nada de #27.
  - Restauré las capturas que reescribió `./init.sh`.
- **Builds de comparación.** Los construí fuera del repo, en `/tmp/claude-1000/s/880479300233/scratchpad/rev3c/`:
  - `r2`: `src` de `7b54eed`;
  - `r3`: `src` de `4b37ade`;
  - `r3old`: `r3` con el `fixture.ts` de `7b54eed`.

  Los tres usan los tests de `fce615f` y enlazan simbólicamente `node_modules` y `apps/api` del repo, solo para leer.
- **Procesos.** No queda ningún proceso mío (servidores, navegadores ni proxy).
