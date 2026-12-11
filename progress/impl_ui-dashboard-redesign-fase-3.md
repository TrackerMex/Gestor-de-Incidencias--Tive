# impl: ui-dashboard-redesign — fase 3 (resto de pantallas y cierre)
Fecha: 2026-12-11

Rama `TIV-25-fase-3`, que sale de `TIV-25-ui-dashboard-redesign` con las fases 1 y 2 fusionadas (`6f076a9`).

Alcance: `specs/ui-dashboard-redesign/tasks.md`:
- § «Fase 3», R26–R31;
- el cierre de «Transversal», R32–R37, para toda la app.

No hay cambios en la API ni en la lógica:
- `apps/api` y `packages/` sin diff;
- `apps/web/src/lib/` solo añade `theme-colors.ts`, de la fase 1.

La cola de atención no se toca: ni su paginación ni `basePath()`, `currentPath()` o `syncUrl()` de `Console.svelte`.

Pendientes de las fases anteriores resueltos aquí:
- **R34:** sale `CLS_PENDING`. Analítica queda en ≤ 0,10 sin cotas propias.
- **R28 N1:** `12345:06` cabe entero de 320 a 1440 px.
- **R28 N2:** las cinco cifras del muro comparten tamaño. La más urgente ya no baja sola a 28 px.
- **N2 de la fase 2:** el test R12 de `audit-tive-live` ya no pide teselas externas.
- **R37:** la carpeta tiene los 152 estados y `docs/design/maqueta.md` está al día.

## Commits

| Hash | Mensaje |
|---|---|
| `eb343b9` | test(web): el test R12 de audit-tive-live no pide teselas externas (#25, TIV-25) |
| `e417b79` | feat(ui-dashboard-redesign): Analítica in cards with 4 + 3 KPIs, severity bars and R20 tables (R26,R34) |
| `d3a19d2` | feat(ui-dashboard-redesign): Administración sections as a wrapping segmented group with card content (R27) |
| `fec246f` | feat(ui-dashboard-redesign): wall room scale from 1440 px, KPI cards sharing one figure size, pin legend (R28) |
| `9a55279` | feat(ui-dashboard-redesign): map pins with an opaque 2 px --pin-halo ring that follow the theme (R29) |
| `119c18a` | feat(ui-dashboard-redesign): Guardia cards with the common primary and secondary 44 px buttons (R30) |
| `89e19f7` | feat(ui-dashboard-redesign): session and guided-close dialogs as one modal card with a shared title (R31) |
| `86fe710` | test(web): capturas de la fase 3 (#25, TIV-25) |
| `14a2e06` | docs(ui-dashboard-redesign): specs/ui-dashboard-redesign is the current visual reference, the old mockup is historical (R37) |

Después va un commit `docs(ui-dashboard-redesign)` con la trazabilidad (hashes de la fase 3) y este reporte.

`0982a69` (chore(harness): registrar #27…) está intercalado en la rama, pero no es de este implementer: lo hizo el leader durante la sesión.

Cada test `R<n> (#25)` de R26–R31 se escribió antes que el código y se vio en rojo:

| Test | Rojo observado |
|---|---|
| R26 | El periodo no estaba en una `.card` |
| R27 | El grupo de secciones daba `rgb(17, 17, 19) 12px grid nowrap` |
| R28 (1920) | Títulos de panel a 18 px, conexión a 12, etiquetas de KPI a 14, tipo de evento a 16, leyenda a 13 y eventos a 14 |
| R28 (cifras) | `56, 56, 56, 28, 56` a 320, 360 y 768 px; `12345:06` recortado a 320, 768 y 1280 |
| R29 | Contorno = color de severidad (`rgb(255, 180, 180)`…), no `--pin-halo` |
| R30 | «Atender» con borde transparente y peso 600; «Ver detalle» con borde `--line2` |
| R31 | Diálogo de sesión con radio 12 |

## Archivos creados
- `progress/impl_ui-dashboard-redesign-fase-3.md` — este reporte.

No hay componentes ni módulos nuevos. Tampoco PNG nuevos: la matriz ya tenía los 152 estados desde la fase 2.

## Archivos modificados
- `apps/web/src/pages/Analytics.svelte` — R26, reescrito:
  - periodo y rango libre en una tarjeta;
  - 7 KPIs en tarjetas, en 4 + 3 desde 56rem de contenedor;
  - «Evolución por hora» con `HourlyChart` (R19);
  - «Por tipo» y «Por severidad» en barras;
  - Top 10 y Reincidentes como tablas de R20 a sangre;
  - mientras carga, las 7 tarjetas con «…» y una reserva de `100dvh` (R34).
- `apps/web/src/pages/Admin.svelte` — R27:
  - secciones en un `nav.segmented` que se ajusta (4 en una fila desde 1024 px);
  - cada sección en `.card.admin-card`, con las tablas a sangre;
  - Editar, Cancelar, Guardar, «Conciliar ahora» y «Reintentar» con el catálogo de botones;
  - «Volver al listado» oculto desde 1280 px.
- `apps/web/src/components/AuditLogView.svelte` — R27: la tabla de auditoría, a sangre dentro de su tarjeta.
- `apps/web/src/pages/Wall.svelte` — R28:
  - escala de sala desde 1440 px;
  - grupo de tamaño común para las cinco cifras, con los grupos nuevos `xlong` (8 caracteres) y `xxlong` (9–10);
  - reservas de alto del resumen a 390, 768 y 1440 px.
- `apps/web/src/components/OpenAlertsMap.svelte`:
  - R28: en el muro, la leyenda muestra la muestra del pin y el texto de sala, de 20 px desde 1440;
  - R29: relleno opaco de severidad y contorno opaco de 2 px en `--pin-halo`;
  - R29: repintado al cambiar `data-theme` (`onThemeChange` → `themeTick`).
- `apps/web/src/pages/GuardMobile.svelte` — R30:
  - «Atender» con `btn btn-primary`; «Ver detalle» y «Reintentar» con `btn`;
  - fuera las reglas de botón locales y los colores literales de reserva (`#d83242`, `white`).
- `apps/web/src/components/GuidedCloseDialog.svelte` — R31:
  - `dialog.dialog-card` y `h2.dialog-title`;
  - Cancelar y Confirmar con `btn` y `btn btn-primary`;
  - fuera el borde `--line2`, las reglas de botón locales y el `white` de reserva.
- `apps/web/src/App.svelte` — R31: diálogo de sesión con `dialog-card` (antes `panel`) y título `dialog-title`.
- `apps/web/src/app.css`:
  - R26/R27: `.adaptive-table th` con el encabezado de la cola de R20 (banda de 44 px en `--panel2`, 12 px `--muted`). Afecta a Analítica, el catálogo y la auditoría;
  - R31: `.dialog-card`, `.dialog-card::backdrop` y `.dialog-title`. `.session-dialog` conserva solo su ancho, alto y relleno.
- `apps/web/tests/ui-dashboard-redesign.spec.ts`:
  - tests nuevos R26, R27, R28 (×2), R29, R30 y R31;
  - R34 sin `CLS_PENDING` ni `CLS_NOISE`;
  - funciones nuevas `analyticsBlocks`, `cardLook`, `rowsOf`, `fontSizes`, `withLongOldest`, `pinsForAll` y `dialogLook`.
- `apps/web/tests/audit-tive-live.spec.ts` — `await stubTiles(page)` tras `unrouteAll` en el test «R12: 429…» (N2).
- `docs/design/maqueta.md` — R37: la referencia vigente es `specs/ui-dashboard-redesign/`; la maqueta y sus tokens quedan como históricos.
- `specs/ui-dashboard-redesign/tasks.md`:
  - casillas de R26–R31;
  - casillas del implementer en R32–R37.
  - Quedan sin marcar, porque no son del implementer: R35 (3), que pide también el `./init.sh` del reviewer; R36 (3), del reviewer; y R37 (3), del leader.
- `specs/ui-dashboard-redesign/traceability.md` — filas de R26–R31 y la parte de la fase 3 de R32–R37, con hashes. Ninguna fila queda «pendiente».
- 89 PNG de `apps/web/tests/screenshots/ui-redesign/` (ver «Capturas para aprobación»).

## Requisitos cubiertos
- **R26** Analítica en tarjetas:
  - periodo; KPIs en 4 + 3; «Evolución por hora» de R19;
  - por tipo y por severidad en barras (las de severidad en `--crit`, `--rel` y `--ord`, con su `.sev` y el %);
  - Top 10 y Reincidentes como tablas de R20, a 390 px en filas etiquetadas.
- **R27** Administración:
  - su `h1`;
  - secciones en un grupo segmentado que se ajusta (`aria-current`, `--selected`);
  - contenido en tarjetas;
  - «Volver al listado» de 44 px por debajo de 1280.
- **R28** Modo muro a 1920 × 1080:
  - mínimos de design.md (cifra 56, reloj 48, títulos y tipo de evento 24, el resto 20);
  - cinco KPIs en una fila y `scrollHeight` ≤ 1080;
  - N1 y N2 de la fase 1.
- **R29** pines:
  - contorno opaco de 2 px en `--pin-halo` y relleno opaco;
  - ≥ 3:1 frente a `#dce5d8` y entre relleno y contorno, en el muro y en Guardia · Mapa, en los dos temas;
  - repintado al alternar el tema.
- **R30** Guardia ≤ 480 px:
  - tarjetas de radio 12 y `.sev` común;
  - «Atender» primario y «Ver detalle» secundario, de 44 px;
  - pestaña activa en `--selected`;
  - una sola barra fija inferior.
- **R31** diálogos:
  - `--panel`, borde 1 px `--line`, radio 14, título 18/600 común y `::backdrop` en `--backdrop`;
  - la sesión sigue en 440 px y el cierre guiado en 768 px a 1440.
- **R32** landmarks y tabulación sobre Analítica, Administración y el muro nuevos (el test ya los recorría); axe sin `serious` ni `critical` en los 152 estados.
- **R33** sin desbordes en los 152 estados; cifras del muro enteras con 8 caracteres (N1).
- **R34** CLS ≤ 0,10 en Monitoreo, el detalle, Histórico y Analítica, sin excepciones. El muro sigue en ≤ 0,10 con SSE (`ui-redesign-a`).
- **R35** rutas de la API iguales; diff vacío en `apps/api` y `packages`.
- **R36** ningún test existente cambia de expectativa (ver «Tests que cambiaron»).
- **R37** la carpeta coincide con la matriz de 152; `docs/design/maqueta.md` al día. El registro de aprobaciones y el ajuste de #22 son del leader.

## Línea base
Medida en `44db663` (el padre de `eb343b9`) con `./init.sh` completo, antes de tocar nada: exit 0 en 8 min 42 s.
- API unit 479/479; web unit 95/95; tooling 54/54;
- Playwright: 229 pasaron (7,6 min);
- integración: API 204/204, web 0/0 y tooling 4/4;
- lint correcto; typecheck: 402 archivos, 0 errores.

Log: `/tmp/claude-1000/s/880479300233/scratchpad/init-baseline.log`.

## Tests que cambiaron
Contrastados con design.md § «Tests que cambian»:

| Archivo · test | Cambio | Fila de la tabla |
|---|---|---|
| PNG de `screenshots/ui-redesign/` | 89 estados con el aspecto de la fase 3 | Sí (R37) |
| `audit-tive-live.spec.ts` · «R12: 429…» | Solo preparación: vuelve a servir las teselas locales (`stubTiles`) tras `unrouteAll`. No cambia ningún selector ni ninguna expectativa | No aplica: no es un cambio de expectativa. Lo pidió la revisión de la fase 2 (N2) |

Tests de #25 ajustados en `ui-dashboard-redesign.spec.ts`:
- **R34:** sale `CLS_PENDING`, la lista de excepciones con cotas propias de Analítica. Ahora las ocho pantallas cumplen ≤ 0,10. Es más estricto que antes. El título pasa a «CLS ≤ 0,10 en la carga a 390 y 1440 px en Monitoreo, el detalle, Histórico y Analítica».

Ningún otro test existente cambió. En particular:
- `R19 (#25)` sigue localizando la gráfica de Analítica con `.chart`, porque `Analytics.svelte` conserva ese envoltorio;
- `R33 (#25)` de la cifra del muro no se tocó: N1 y N2 van en un test R28 nuevo.

## CLS
Medido con `R34 (#25): CLS ≤ 0,10…` y `--repeat-each=20` sobre el build final. Son 20 de 20 en verde; como el test carga cada pantalla 3 veces, hay 60 cargas por pantalla. Los valores salen de la anotación `CLS` del informe JSON.

| Pantalla | Fase 2 (peor de 60) | Fase 3 (peor de 60) | Cota |
|---|---|---|---|
| 390 `/` | 0,056 | 0,0562 | 0,10 |
| 390 detalle | 0,001 | 0,0009 | 0,10 |
| 390 `/history` | 0,033 | 0,0325 | 0,10 |
| 390 `/analytics` | 0,142 | 0,0041 | 0,10 (antes 0,142 + ruido) |
| 1440 `/` | 0,013 | 0,0133 | 0,10 |
| 1440 detalle | 0,016 | 0,0157 | 0,10 |
| 1440 `/history` | 0,034 | 0,0337 | 0,10 |
| 1440 `/analytics` | 0,055 | 0,0125 | 0,10 (antes 0,147 + ruido) |

Monitoreo, el detalle e Histórico no cambian respecto a la fase 2: la fase 3 no los toca.

En Analítica, una sonda temporal con las fuentes de `PerformanceObserver` (60 cargas por ancho, ya borrada) dio los mismos picos, 0,0041 y 0,0125. Lo que queda son desplazamientos mínimos:
- a 390 px, cuando carga la fuente, en las tarjetas de KPI (18 px);
- a 1440 px, cambios de ancho de las herramientas de la cabecera, del formulario y del botón «30 días».

Reservas de Analítica:
- mientras carga, las 7 tarjetas de KPI con la misma estructura que las cargadas;
- una reserva de `100dvh` para el resto;
- el rango en su propia línea con `min-height`.

Muro:
- **Reservas:**
  - el resumen reserva 24.5rem por debajo de 768 px, 7.5rem desde 768 y 9.125rem desde 1440;
  - la línea de cada cifra mide siempre 3.5rem, así que cambiar de tamaño no mueve nada.
- **Medidas:** `R12: estabilidad del muro con SSE y movimiento reducido` a 390 y 1440 px sigue ≤ 0,10.


## Peticiones externas (N2)
- **Sonda:** temporal en `audit-tive-live.spec.ts`. Un `test.beforeEach` con `context.route` abortaba y anotaba toda petición a un host no local. Se retiró antes del commit.
- **Antes** de `eb343b9`: 16 peticiones a `https://tile.openstreetmap.org`, todas del test «R12: 429…», abortadas por la sonda.
- **Después:** 0.
- **Resultado:** los 10 tests de `audit-tive-live.spec.ts`, en verde en las dos ejecuciones.
- **Logs:** `/tmp/claude-1000/s/880479300233/scratchpad/n2-before.log` y `/tmp/claude-1000/s/880479300233/scratchpad/n2-after.log`.

En el resto de la fase no hubo peticiones a Tive ni a servicios externos. Los e2e usan la fixture (`page.route('**/api/**')`) y teselas SVG locales. Tampoco se tocaron el puerto 3000 ni el 5173 del humano.

## Capturas para aprobación
- **Commit:** `86fe710`.
- **Condiciones:** reloj fijo y datos ficticios de la fixture.
- **Ubicación:** todas en `apps/web/tests/screenshots/ui-redesign/`.
- **Estados:** la carpeta sigue con 152. Cambian 89, ninguno nuevo.

| Grupo | PNG | Por qué cambian |
|---|---|---|
| `analitica-{360x800,390x844,768x1024,1024x768,1440x900,1920x1080}-{dark,light}` | 12 | R26 |
| `admin-{usuarios,catalogo,auditoria,conciliacion}-{360x800,390x844,768x1024,1024x768,1440x900,1920x1080}-{dark,light}` | 48 | R27 y el encabezado de tabla de R20 |
| `muro-{360x800,390x844,768x1024,1024x768,1440x900,1920x1080}-{dark,light}` | 12 | R28 y R29 |
| `guardia-alertas-{360x844,390x844}-{dark,light}` | 4 | R30 |
| `guardia-mapa-{360x844,390x844}-{dark,light}` | 4 | R29 (contorno del pin) |
| `vistas-abierto-390x844-{dark,light}` | 2 | R30: el panel «Vistas» se abre sobre Guardia y se ve «Ver detalle» con el borde nuevo |
| `cierre-guiado-{390,768,1440}-{dark,light}` | 6 | R31 |
| `login-dialogo-expirado-320x440-light` | 1 | R31 |

No cambian `guardia-historico-*` ni `guardia-turno-*`: no tienen botones de tarjeta.

Revisión visual con Read, frente a la referencia (que solo cubre Monitoreo) y a las capturas anteriores:
- **Analítica:** 1440 oscuro y 390 claro (tras R26); 1024 claro y 390 oscuro (matriz final). Correctas: 4 + 3 KPIs, gráfica, barras y tablas con la banda de encabezado.
- **Administración:**
  - tras R27: catálogo a 1440 oscuro, auditoría a 390 claro y conciliación a 1440 oscuro;
  - en la matriz final: usuarios a 390 oscuro y catálogo a 1440 claro.

  Correctas: grupo segmentado, tarjetas y tablas a sangre.
- **Muro:**
  - 1920 oscuro y claro: una sola vista, cinco KPIs en una fila, texto de sala y leyenda con la muestra del pin. En claro, el pin tiene el anillo blanco;
  - 768 claro: los cinco KPIs en una fila con 56 px;
  - 360 oscuro y claro: cifras de 28 px, todas iguales.
- **Guardia:** alertas a 390 oscuro y claro, y mapa a 390 claro. Correctas: «Ver detalle» con el borde `--outline` y la pestaña activa en `--selected`.
- **Diálogos:**
  - cierre guiado a 1280 oscuro (`ui-extensions`) y a 390 claro (matriz);
  - sesión expirada a 320 × 440 claro.

  Correctos: radio 14, borde `--line` y el título de 18/600 en los dos.

## Diferencias con la referencia
La referencia (`referencia-humano.png` y `dashboard-design.dc.html`) solo cubre Monitoreo, así que en estas pantallas se compara con la spec:

1. **Muro a 360 px:**
   - entre el estado del webhook y el reloj queda un hueco de unos 3.5rem: la reserva de la línea «Actualizando datos» (R34, de fases previas);
   - las tarjetas de KPI son altas, porque el resumen reserva 24.5rem para las tres filas con nota.

   Es estable, pero se ve aire vacío.
2. **Muro, críticas abiertas:** la etiqueta `.sev` sigue en 12 px junto a texto de 20 y 24 px. R4 exige una sola apariencia de `.sev` en todas las vistas, así que no se agranda en el muro. La leyenda del mapa sí cambia: en `room`, muestra del pin más texto.
3. **Muro a 1920 × 1080:** caben 4 críticas enteras (105 px cada una en una lista de 40vh = 432 px). El resto se desplaza dentro de la lista (RD11, anotado en tasks.md).
4. **Catálogo:** se muestran «1 pasos» y «2 pasos· Verificar…» (falta el plural y el espacio). Es texto previo a #25 y no se cambió, porque no es presentación.
5. **Guardia · Mapa en la matriz:** el mapa sale gris, sin la tesela de prueba. Ya pasaba en las fases 1 y 2. Leaflet hace un fundido de opacidad con JavaScript, y Guardia no tiene la regla de movimiento reducido que el muro sí tiene (`.leaflet-tile-loaded { opacity: 1 !important }`). El pin y su anillo se ven bien.
6. **Diálogo de sesión a 320 × 440:**
   - el diálogo es más alto que la ventana y «Cancelar» queda bajo el desplazamiento interno, como antes;
   - en la captura, «Cancelar» sale en `--hover`. El ratón quedó encima tras el clic previo en «Conciliación con Tive»: es un efecto del test, no un estilo.
7. **Analítica:** los campos de fecha muestran `dd/mm/yyyy`, el formato del Chromium de Playwright. En un navegador mexicano saldría `dd/mm/aaaa`.

## Decisiones de diseño
- **R26, envoltorio `.chart`.** Se conserva alrededor de `HourlyChart`, porque `R19 (#25)` localiza ahí la gráfica de Analítica. Así ese test no cambia.
- **R26 y R27, encabezados de tabla.** Se cambió `.adaptive-table th` en `app.css` y no en cada página. Así Analítica, el catálogo y la auditoría comparten el encabezado de la cola de R20.
- **R27, secciones.** Siguen siendo enlaces con `href` y `aria-current`, no botones: se conservan la navegación y la URL. El grupo usa `.segmented` con `flex-wrap`. Cada enlace lleva `flex: 1 1 12rem` y su descripción en 13 px `--muted`.
- **R28, tamaño común.**
  - Las cinco cifras toman el grupo de longitud de la más larga (`figureLength`), no cada una el suyo. Así comparten tamaño (N2) y la más urgente nunca es la más pequeña.
  - Los umbrales de cada grupo siguen la fórmula ya documentada: 0,6 em por carácter + 4 px, redondeado a 0,25rem.
  - Los grupos nuevos son `xlong` (8) y `xxlong` (9–10). Los tamaños bajan por la escala de R5: 56, 48, 28, 24, 20 y 16.
- **R28, escala de sala.**
  - Va en una `@media (min-width: 1440px)` dentro de `Wall.svelte`. El indicador del webhook se ajusta con `:global(.wh-pill)` acotado a `.wall .wall-status`, sin tocar `WebhookIndicator.svelte`.
  - Por debajo de 1440 rige la escala de escritorio, como pide design.md.
- **R28, leyenda del mapa.** En `room`, cada entrada es la muestra del pin (relleno de severidad con anillo `--pin-halo`) más su nombre. Guardia conserva sus `.sev`.
- **R29, repintado.** `OpenAlertsMap` incrementa un `$state` (`themeTick`) desde `onThemeChange`. El efecto que pinta los marcadores lo lee y los vuelve a crear con los tokens vigentes. No hace falta recargar ni un segundo observador.
- **R30 y R31, botones.** Pasan al catálogo de R16 (`.btn`, `.btn-primary`). Consecuencia visible: deshabilitados, la opacidad es la del catálogo (0,5), no la local (0,65).
- **R31, clases comunes.** `.dialog-card` y `.dialog-title` viven en `app.css`, y cada diálogo conserva su ancho. `.dialog-card` usa `box-sizing: border-box`, así que la sesión mide exactamente 440 px (antes, `width` más relleno).

## Verificación de la entrega
`./init.sh` completo tras `14a2e06`, con la trazabilidad y este reporte sin commitear: **exit 1 en 0,4 s, en la comprobación del harness y no en el código.**

```
✅ Dependencias instaladas · ✅ Archivos del harness presentes · ✅ feature_list.json válido
⚠️  Feature en progreso: ui-dashboard-redesign
✅ … supera los gates (las 25 features anteriores, ui-dashboard-redesign para in_progress)
Feature 'elevenlabs-unit-voice': specs/elevenlabs-unit-voice/requirements.md debe tener status: approved en el frontmatter
❌ Feature 'elevenlabs-unit-voice' no supera los gates de aprobación/trazabilidad
```

La causa es `0982a69` (chore(harness): registrar #27 elevenlabs-unit-voice con su spec (spec_ready)):
- registra #27 como `spec_ready`;
- pero `specs/elevenlabs-unit-voice/requirements.md` sigue con `status: draft`.

Ese commit no es de este implementer: entró en la rama durante la sesión, entre `fec246f` y `9a55279`. Cuando se midió la línea base no existía, y `./init.sh` daba exit 0.

No se tocó: `feature_list.json` y las specs de otra feature quedan fuera del alcance. Lo resuelve el leader, aprobando la spec o devolviendo #27 a `pending`. Log: `/tmp/claude-1000/s/880479300233/scratchpad/init-final.log`.

Para tener la misma evidencia, se ejecutaron a mano los pasos que siguen en `init.sh`, con los comandos de `init.config.sh` (`TEST_CMD`, `LINT_CMD` y `TYPECHECK_CMD`) en el mismo orden. Resultado: **exit 0 en 8 min 58 s**.

```
docker compose up -d --wait && playwright install chromium && pnpm test && pnpm test:integration
   apps/api test               479/479
   apps/web test (node:test)    95/95
   apps/web test (playwright)  236 passed (7.9m)
   tooling                      54/54
   apps/web test:integration     0/0
   apps/api test:integration   204/204
   tooling (integración)         4/4
pnpm fmt:check   → All matched files use the correct format (894 archivos)
pnpm typecheck   → svelte-check 402 archivos, 0 errores, 0 avisos; tsc sin errores
EXIT=0
```

Log: `/tmp/claude-1000/s/880479300233/scratchpad/init-steps-final.log`.

Otras comprobaciones:
- **Playwright:** pasa de 229 tests en la línea base a 236. Son los 7 nuevos: R26, R27, R28 (×2), R29, R30 y R31.
- **Intermitencias conocidas:** ni `EADDRINUSE` ni fallos de `postgres-reconciliation-lock` en ninguna ejecución de esta fase.
- **R35, diff de la API y de la lógica:**
  - `git diff --name-only main...HEAD -- apps/api packages` sale vacío;
  - `git diff --name-only main...HEAD -- apps/web/src/lib` solo da `apps/web/src/lib/theme-colors.ts`, de la fase 1.
- **Archivos del leader:** los commits de este implementer no tocan `feature_list.json`, `STATUS.md`, `progress/current.md` ni `progress/impl_ui-dashboard-redesign.md`. Sus cambios en la rama son de `f2245b2` y `0982a69`, del leader.
- **Matriz completa:** `ui-redesign-a.spec.ts` y `ui-redesign-b.spec.ts`, 41 de 41, con axe y desbordes en los 152 estados.
- **Suites de cada pantalla**, en verde tras su commit:
  - `analytics`, `analytics-a11y`, `ui-a11y`, `ui-responsive`, `admin-catalog`, `reconciliation`, `audit-tive-live`, `ui-paginas` y `auth-session`;
  - `ui-extensions`, `r12-keyboard`, `dashboard-a11y`, `console-triage-fixes`, `dashboard-filters`, `ops-actions` y `ui-theme`.
- **Grafo:** `graphify update .` ejecutado; además, el hook de cada commit lanza la reconstrucción.
- **Procesos:** no queda ninguno en segundo plano (ni servidores ni navegadores de Playwright ni watchers). Postgres de `docker compose` sigue como lo deja `init.sh`. No se tocaron la API del puerto 3000 ni el Vite del 5173.

## Notas para el reviewer
- **`./init.sh` sale con exit 1 por #27, no por #25.** Lo detalla «Verificación de la entrega». Hay que volver a ejecutarlo cuando el leader corrija el gate de `elevenlabs-unit-voice`. Por eso la casilla R35 (3) queda sin marcar.
- **Ruido de capturas.** Tras la ejecución final, sin cambios de código desde `86fe710`, se reescribieron:
  - 4 PNG de la matriz: `muro-1024x768-light` (AE 4029), `muro-360x800-dark` (1881), `muro-390x844-dark` (2042) y `muro-1920x1080-light` (0,1);
  - los PNG sueltos de `screenshots/` que escriben `ui-a11y` y `ui-extensions`: `main-*`, `muro-*`, `guardia-*`, `cierre-guiado-*`, `admin-*`, `analitica-*` y `detalle-tive-live`.

  Las diferencias son de suavizado: no se ven en un recorte a tamaño real. Ya se anotaron en la fase 2. Se restauraron con `git checkout -- apps/web/tests/screenshots`. El árbol de capturas es el de `86fe710`.
- **Los PNG sueltos no van en el commit de capturas.** Son los que no forman parte de la matriz (`screenshots/main-*`, `muro-*`, `guardia-*`…). Con la fase 3 cambiarían de aspecto (muro, Guardia, diálogos y Administración), pero design.md los da como efecto lateral fuera de la matriz, y la fase 2 tampoco los versionó.
- **`R33 (#25)` de la cifra del muro** sigue igual. N1 (8 caracteres) y N2 (tamaño común) van en un test R28 nuevo que mide a 320, 360, 768, 1280 y 1440 px, con y sin `12345:06`.
- **R29 en Guardia · Mapa** usa la fixture con las tres severidades abiertas y con ubicación (`pinsForAll`). En el muro, el tema se cambia con `data-theme`, como hace el selector, porque el muro no tiene botón de tema. En Guardia se usa el botón real (`toggleTheme`).
- **Cómo abre R31 el diálogo de sesión.** «Iniciar sesión» de la barra navega a `/login`. Por eso el test abre el diálogo como `ui-redesign-a`: un 401 al pulsar «Conciliar ahora». Así se comprueba también el retorno del foco.
- **Opacidad de los botones deshabilitados.** En Guardia y en el cierre guiado pasa de 0,65 a 0,5, la del catálogo. Ningún test la mide.
- **Pendiente del leader (R37 (3)):** el registro de aprobaciones de las tres fases en `progress/impl_ui-dashboard-redesign.md` y el encargo a `spec_author` del ajuste de #22.
- **Puntos de las «Diferencias con la referencia» que quizá quiera decidir el humano:**
  - (1) el hueco del muro a 360 px;
  - (4) el texto «1 pasos» del catálogo;
  - (5) el fundido de las teselas de Guardia con movimiento reducido.

  Los tres son previos a la fase 3 y no se cambiaron, para no salir del alcance.

## Correcciones tras la revisión
Revisión: `progress/review_ui-dashboard-redesign-fase-3.md` (`1717ea3`), con cambios pedidos. Las correcciones van en la misma rama `TIV-25-fase-3`, sobre `701e8b2` (nota del leader sobre H10). Cada test nuevo o ampliado se vio en rojo antes del código.

No se tocan, como pidió el leader:
- H10: lo anota el leader en design.md (`701e8b2`);
- H7: aceptado;
- «1 pasos» del catálogo (diferencia 4);
- el hueco del muro a 360 px (diferencia 1): lo decide el humano.

### Commits

| H | Hash | Mensaje |
|---|---|---|
| H1 | `ed07016` | test(ui-dashboard-redesign): R28–R31 leave the page blank before dropping routes, no tile requests escape (R28) (H1) |
| H3, H4 | `87dcebb` | fix(ui-dashboard-redesign): wall header on a grid, the clock never changes row and the wall fits one view at 1440 × 900 and 1536 × 864 (R28,R34) (H3,H4) |
| H2 | `9ba7f99` | fix(ui-dashboard-redesign): the Auditoría card keeps one column that never grows with its content, nothing clipped at 320 px with 20 px type (R27) (H2) |
| H5 | `db9d353` | fix(ui-dashboard-redesign): the theme repaints map pins in place with setStyle, the user's zoom and framing stay (R29) (H5) |
| H11 | `720db5b` | fix(ui-dashboard-redesign): with reduced motion, map tiles show without Leaflet's fade in Guardia · Mapa as on the wall (R6) (H11) |
| H6 | `0368b4e` | fix(ui-dashboard-redesign): disabled buttons in Administración, login and the session dialog at 0.5 like the catalogue (R16) (H6) |
| H8, H9 | `d02472b` | fix(ui-dashboard-redesign): Analítica KPI and Administración section spacing on the scale, orphan .an-controls selector removed (R6,R26) (H8,H9) |
| H3 | `61e9bea` | fix(ui-dashboard-redesign): the wall's status line keeps its two parts together (R28) (H3) |
| Capturas | `a802d47` | test(web): capturas de la fase 3 corregidas (#25, TIV-25) |

Después va un commit `docs(ui-dashboard-redesign)` con la trazabilidad (hashes de estas correcciones) y esta sección.

Commits del leader intercalados, que no son de este implementer: `701e8b2` (nota de H10 en design.md) y `9a0cdee` (chore(harness): spec de #27 aprobada, `spec_ready`).

### H1: teselas externas en el test R28
- **Causa:** tras `unrouteAll`, el cambio de tamaño de `open()` llegaba a un mapa vivo sin el stub de teselas.
- **Corrección:** helper `fresh()`. Pasa por `about:blank` y después llama a `unrouteAll({ behavior: 'wait' })`. Lo usan los tests de R28 (cifras), R29, R30 y R31, en lugar de `unrouteAll` a secas. Las expectativas no cambian.
- **Sonda de red propia** (la del reviewer ya no existía):
  - un proxy HTTP local en `127.0.0.1:18999` anota y rechaza con 403 toda petición o `CONNECT` que le llega, y no reenvía nada;
  - Chromium arranca con `--proxy-server=http://127.0.0.1:18999` desde una copia de `playwright.config.ts`. Loopback no pasa por el proxy, así que todo lo que llega a él va a un host externo;
  - lo que la fixture sirve con `page.route` no sale a la red ni llega al proxy.
- **Archivos de la sonda:** `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/proxy.mjs`, `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/ext.config.ts` y `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/run.sh`.

| Ejecución | Tests | Peticiones externas | Log del proxy |
|---|---|---|---|
| R28–R31 con `--repeat-each=3`, sin `fresh()` (stash) | 15 passed | **22** `CONNECT tile.openstreetmap.org:443` | `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/h1-before-proxy.log` |
| R28–R31 con `--repeat-each=3`, con `fresh()` | 15 passed | **0** | `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/h1-after-proxy.log` |
| **Suite e2e completa** (34 archivos, 241 tests), tras `d02472b` | 237 passed, 1 failed, 3 did not run | **0** | `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/full-proxy.log` |
| `r7-list.spec.ts` otra vez (el fallo de arriba) | 4 passed | **0** | `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/full-rerun-r7-proxy.log` |
| `ui-dashboard-redesign`, `ui-redesign-a` y `ui-redesign-b`, tras `61e9bea` | 96 passed | **0** | `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/delta-proxy.log` |

- **El fallo de la suite completa** es la intermitencia conocida de `EADDRINUSE`:
  - `beforeAll` de `r7-list.spec.ts` no pudo levantar su API en el puerto 47212;
  - el test y los 3 siguientes del archivo no corrieron;
  - el archivo, ejecutado otra vez por la sonda, pasa 4 de 4.

  Entre las dos ejecuciones cubren los 241 tests.
- **Informes de Playwright:**
  - `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/full-run.log` y `/tmp/claude-1000/s/880479300233/scratchpad/netprobe/full-results.json`;
  - lo mismo con `full-rerun-r7-*` y `delta-*`.

### H3 y H4: el muro vuelve a caber en una vista
**Test:** el de R28 a 1920 × 1080 pasa a `R28 (#25): muro a 1920 × 1080, 1536 × 864 y 1440 × 900 con la escala de sala, el reloj en la primera fila, cinco KPIs en una fila, una sola vista y CLS ≤ 0,10`. Para cada tamaño exige:
- la escala de sala de antes;
- el reloj en la fila del título y a la derecha;
- 5 KPIs en una fila;
- `scrollHeight ≤ alto` y `scrollWidth ≤ ancho`;
- CLS de carga ≤ 0,10, con la línea de estado llena («último evento hace…»).

Desde `61e9bea` comprueba además que la línea de estado no separa sus dos partes.

**Rojo observado:**
- `1536 × 864: el reloj baja a una segunda fila (100 ≥ 58)` y `el documento mide 942 px de alto`;
- `1440 × 900`: lo mismo, con 970 px;
- CLS: 0,0048 a 1920, 0,0467 a 1536 y 0,0688 a 1440.

**Corrección (`Wall.svelte`):**
- **Cabecera en rejilla desde 768 px:** `auto max-content minmax(0, 1fr) auto` (marca, título, estado y reloj).
  - El estado ocupa la columna central y se parte en sus dos líneas, que ya reserva (`minmax(2.25rem, auto)`, y `3.5rem` desde 1440).
  - Llenarse no mueve nada. El reloj ya no cambia de fila: va siempre en la segunda entre 768 y 1023 px, y siempre en la primera desde 1024.
- **Reserva de los KPIs (R34):** de 768 a 1439 px, cada etiqueta reserva dos líneas (`2.5rem`). Así la fila cargada mide siempre la reserva, `8.75rem`.
  - Desde 1440, las tarjetas quitan 4 px de relleno lateral y las etiquetas caben en una línea: «Más antigua sin atender» mide 230 px y la tarjeta deja 236.
- **Cuerpo:** desde 1440 admite `22rem` como mínimo, con el mapa de sala a `12rem` (`OpenAlertsMap.svelte`). A 1920 × 1080 sigue creciendo con `1fr`.
- **`61e9bea`:** el texto principal del estado ya no se estira (`flex: 0 1 auto`). Sin esto, a 768 y a 1920 px «· último evento hace 5 s» quedaba al otro extremo de su columna. Lo vi en las capturas de la matriz.

**Medidas:**

| Tamaño | Documento antes | Documento después | Reloj |
|---|---|---|---|
| 1440 × 900 | 970 px | **900 px** | primera fila |
| 1536 × 864 | 942 px | **864 px** | primera fila |
| 1920 × 1080 | 1080 px | **1080 px** | primera fila |

**CLS de carga del muro (H4):**
- **Anotación del test R28, tras `61e9bea`:** 1920 → 0,0083; 1536 → 0,0088; 1440 → 0,0132. Informe: `/tmp/claude-1000/s/880479300233/scratchpad/r28.json`.
- **Peor de 8 cargas por ancho**, con las fuentes de `PerformanceObserver`, sobre `87dcebb`. Es una sonda temporal que no se versiona, el mismo método del reviewer:

| Ancho | Base (reviewer) | Fase 3 (reviewer) | Tras `87dcebb` |
|---|---|---|---|
| 768 | 0,0693 | 0,0841 | **0,0109** |
| 1024 | 0,0636 | 0,0813 | **0,0091** |
| 1440 | 0,0117 | 0,0687 | **0,0132** |
| 1536 | — | — | **0,0129** |
| 1920 | — | — | **0,0082** |

Lo que queda son desplazamientos de 1 a 4 px:
- el reloj, cuando carga la fuente mono;
- la cinta y las ubicaciones del mapa, cuando llegan.

### H2: Auditoría a 320 px con letra de 20 px
- **Test:** `R27 (#25): la tarjeta de Auditoría no recorta el campo de búsqueda ni los valores a 320 px con letra de 20 px`. Recorre la tarjeta y falla con:
  - cualquier descendiente o texto que salga de su caja de relleno;
  - cualquier texto recortado.

  Ignora lo que solo leen los lectores de pantalla y lo que tiene desplazamiento propio. Además llama a `horizontalOverflow`.
- **Rojo:** 27 entradas. Ejemplos: `input#audit-log-search … sale de la tarjeta (16, 18)` y `div.cell-value sale de la tarjeta (153, 16)`.
- **Causa:** la tarjeta (`.admin-card`) y el panel (`.audit-panel`) eran rejillas con una columna implícita `auto`. El correo y el UUID más largos a 20 px las ensanchaban 18 px, y el `overflow: clip` de la tarjeta los cortaba.
- **Corrección:**
  - las dos rejillas pasan a una columna `minmax(0, 1fr)`;
  - los valores de la auditoría parten con `overflow-wrap: anywhere`;
  - el `clip` se queda, porque recorta las esquinas de las tablas a sangre.
- **Comprobación visual:** captura de la tarjeta a 320 px con 20 px. El campo de búsqueda sale entero. El correo se parte en tres líneas dentro de la tarjeta («guardia-», «admin@examp», «le.test»), y el UUID también.

### H5: el tema ya no reencuadra Guardia · Mapa
- **Test:** `R29 (#25): al cambiar el tema, Guardia · Mapa repinta los pines y conserva el zoom y el encuadre del usuario`.
  - Pulsa «+» del mapa, espera a que el zoom se asiente y anota dónde caen los tres pines en la pantalla.
  - Cambia a claro con el botón real.
  - Exige el contorno `--pin-halo` y los rellenos del tema claro, con los pines en el mismo sitio.
- **Rojo:** los pines vuelven al encuadre de `fitBounds` (`17,235` → `122,424`…).
- **Corrección (`OpenAlertsMap.svelte`):**
  - el efecto de los pines ya no lee `themeTick`, y anota cada pin con su severidad;
  - un efecto aparte, que solo depende de `themeTick`, llama a `setStyle({ color: --pin-halo, fillColor })` en cada pin, sin `fitBounds`;
  - cada señal SSE sigue reencuadrando como antes (es de #26).
- **R29 sigue en verde:** contorno opaco de 2 px y 3:1, en el muro y en Guardia, al alternar el tema.

### H11: fundido de las teselas en Guardia · Mapa
- **Test:** `R6 (#25): con movimiento reducido, Guardia · Mapa muestra las teselas sin fundido, como el muro`. Todas las `.leaflet-tile-loaded` deben tener opacidad 1.
- **Rojo:** opacidad `0`. El reloj de las pruebas está fijo, así que el fundido de Leaflet, que va por JavaScript, no avanza. Por eso las capturas salían grises.
- **Corrección:** la regla `@media (prefers-reduced-motion: reduce) { .map-host :global(.leaflet-tile-loaded) { opacity: 1 !important } }` pasa a `OpenAlertsMap.svelte`, para todos los mapas. Se quita la copia de `Wall.svelte`.

### H6: botones deshabilitados a 0,5
- **Test:** `R16 (#25): los botones deshabilitados quedan a opacidad 0,5 en Administración y en el acceso, como fija el catálogo`. Mide dos botones:
  - «Anterior» de Auditoría, en la primera página;
  - «Verificando…» del acceso, con la petición de entrada retenida.
- **Rojo:** `Expected "0.5", Received "0.65"` en «Anterior».
- **Corrección:** la regla antigua de `app.css` (Administración, acceso y diálogo de sesión) pasa a `opacity: 0.5`. No se quita: también alcanza a los botones sin clase de esas pantallas, como «Anterior» y «Verificando…».

### H8 y H9: selector huérfano y espaciado de 6 px
- **Test:** `R6 (#25): espaciado de la escala en las tarjetas de KPI de Analítica y en las secciones de Administración`. Usa la escala `0, 2, 4, 8, 12, 16, 20, 24, 32, 40`.
- **Rojo:** `KPI de Analítica: row-gap 6` y `sección de Administración: padding-top 6` y `padding-bottom 6`.
- **Corrección:**
  - **Analítica:** `gap: 6px` pasa a `var(--space-2)`, 8 px, como en las tarjetas de KPI de Monitoreo (`KpiStrip`).
  - **Secciones de Administración:** `6px 12px` pasa a `var(--space-1) var(--space-3)`. Cada enlace de dos líneas mide 46 px, y el mínimo es 44.
  - **H8:** `.an-controls` sale de los cinco selectores de `app.css`. No queda ninguna referencia en `apps/web/src`.

### Capturas (`a802d47`)
Se regeneraron con `ui-redesign-a.spec.ts` y `ui-redesign-b.spec.ts`. Se versionan solo los 69 PNG de la matriz que cambian con estas correcciones, todos en `apps/web/tests/screenshots/ui-redesign/`:

| Grupo | PNG | Por qué |
|---|---|---|
| `admin-{usuarios,catalogo,auditoria,conciliacion}-*` | 48 | H9: enlaces de sección 4 px más bajos. H6: «Anterior» de Auditoría a 0,5 |
| `analitica-{768x1024,1024x768,1440x900,1920x1080}-*` | 8 | H9: 8 px entre etiqueta y cifra |
| `muro-{768x1024,1024x768,1440x900,1920x1080}-*` | 8 | H3 y H4: cabecera en rejilla. A 1440 × 900 la captura pasa de 970 a 900 px de alto |
| `guardia-mapa-{360x844,390x844}-*` | 4 | H11: las teselas se ven enteras, ya no en gris |
| `login-dialogo-expirado-320x440-light` | 1 | H9: la página de Administración tras el diálogo mide 16 px menos |

**Revisión visual con Read:**
- **Muro:** los 8 cambiados. Reloj en su fila, pin centrado, y estado y hora juntos.
- **Guardia · Mapa:** los 4, comparados con los de antes. Antes, grises; ahora, con teselas y pin.
- **Auditoría:** a 320 px con letra de 20 px.

**Ruido restaurado** con `git checkout`: `muro-360x800-light` (AE 1851) y `muro-390x844-dark` (AE 2021), que no cambian con estas correcciones. La carpeta sigue con 152 estados y no hay ninguno nuevo.

**Intermitencia de las capturas con mapa.** Es anterior a estas correcciones; la anoto para el leader:
- Durante `page.screenshot({ fullPage: true })` de `verify()`, el mapa del muro mide un instante 82 × 224 px y vuelve a su tamaño. Lo vi con una sonda temporal (`ResizeObserver` en `.map-host`).
- Leaflet se reajusta y a veces la captura lo coge a medias: una banda gris a la izquierda y el pin fuera de la vista.
- Le pasó dos veces a `muro-768x1024-light` y una a `guardia-mapa-390x844-light`. Repetí esos estados hasta tener una captura limpia; los 12 PNG con mapa que se versionan tienen su pin.
- La versión de `86fe710` de `muro-390x844-dark` ya salió así. Como no cambia con estas correcciones, se queda como está.
- El usuario no lo ve: solo pasa al capturar más allá de la ventana. Estabilizar `verify()` queda fuera de este alcance.

### Verificación
`./init.sh` completo, tras `a802d47`, con la trazabilidad y este reporte sin commitear: **exit 0**. Los tests tardan 510 s y #27 ya supera su gate como `spec_ready`.

```
✅ … supera los gates (ui-dashboard-redesign para in_progress, elevenlabs-unit-voice para spec_ready)
✅ STATUS.md sincronizado con feature_list.json
docker compose up -d --wait && playwright install chromium && pnpm test && pnpm test:integration
   apps/api test               479/479
   apps/web test (node:test)    95/95
   apps/web test (playwright)  241 passed (7.5m)
   tooling                      54/54
   apps/web test:integration     0/0
   apps/api test:integration   204/204
   tooling (integración)         4/4
✅ Lint sin errores (oxfmt --check, 894 archivos)
✅ Typecheck sin errores (svelte-check 402 archivos, 0 errores, 0 avisos; tsc)
✅ Todo verde. Listo para trabajar.
init exit=0
```

- **Playwright:** pasa de 236 a 241 tests. Son los 5 nuevos de H2, H5, H6, H9 y H11; el de H3 y H4 sustituye al de R28 a 1920.
- **Intermitencias conocidas:** en esta ejecución no hubo `EADDRINUSE` ni fallos de `postgres-reconciliation-lock`. Sí hubo un `EADDRINUSE` en la ejecución de la sonda de red (ver H1).
- **Capturas:** `init.sh` reescribió 23 PNG, entre ellos los sueltos de `ui-a11y` y `ui-extensions`. Se restauraron con `git checkout -- apps/web/tests/screenshots`. El árbol de capturas es el de `a802d47`.

Log: `/tmp/claude-1000/s/880479300233/scratchpad/init-final.log`.

Otras comprobaciones:
- **Suites relacionadas, en verde tras cada commit:**
  - `ui-dashboard-redesign` (R4, R5, R6, R12, R16, R17, R26–R33);
  - `ui-redesign-a` (estabilidad del muro y matriz);
  - `ui-redesign-b`, `ui-extensions`, `audit-tive-live`, `ui-login`, `ui-a11y`, `analytics`, `analytics-a11y` y `ui-paginas`.
- **`svelte-check` y `tsc`:** 0 errores tras cada commit. `oxfmt` antes de cada commit.
- **R35:** sin cambios en `apps/api`, `packages/` ni `apps/web/src/lib`.
- **Archivos del leader:** sin tocar `feature_list.json`, `STATUS.md`, `progress/current.md`, `progress/impl_ui-dashboard-redesign.md`, `requirements.md` ni `design.md`.
- **Fuera de alcance:** ni la cola de atención ni `Console.svelte`.
- **Servidores del humano:** no se pararon ni recibieron peticiones la API del 3000 ni el Vite del 5173. Postgres sigue en Docker.
- **Procesos:** no queda ninguno de esta sesión: ni proxy, ni servidores de prueba, ni navegadores de Playwright, ni watchers.

**Notas de arriba que esta sección deja obsoletas:**
- «`./init.sh` sale con exit 1 por #27»: el leader lo resolvió en `42eb697` y `9a0cdee`.
- «Opacidad de los botones deshabilitados… Ningún test la mide»: ahora la mide el test de H6.
- La diferencia (5), el fundido de las teselas de Guardia: corregida en H11.

**Logs perdidos.** La sesión se cortó y el scratchpad se vació. Ya no existen estos logs que cita el reporte de la entrega:
- `init-baseline.log`, `n2-before.log`, `n2-after.log` e `init-steps-final.log`;
- el `init-final.log` de la primera entrega, que ahora es el de esta verificación.

Las cifras citadas son las que se anotaron entonces.


## Correcciones tras la revisión, ronda 2
Revisión: «# Segunda revisión» de `progress/review_ui-dashboard-redesign-fase-3.md` (`7b54eed`), con cambios pedidos por un solo hallazgo nuevo, H12. Además había que regenerar `muro-390x844-dark.png`.

Se trabaja en la misma rama, `TIV-25-fase-3`, desde `7b54eed`. Lo demás de la ronda 1 queda como está.

### Commits

| Qué | Hash | Mensaje |
|---|---|---|
| H12 | `4b37ade` | fix(ui-dashboard-redesign): the wall status time wraps in its column instead of being cut with 18 or 20 px type (R5,R33) (H12) |
| `verify()` | `83cc4ea` | test(web): verify() keeps each map's size during the full-page capture, no more half-framed wall maps (R37) |
| Captura | `8dea509` | test(web): muro-390x844-dark regenerada con el mapa entero y el pin (#25, TIV-25) |

Después va un commit `docs(ui-dashboard-redesign)` con esta sección y los hashes en la trazabilidad (R33 y R37).

### H12: el estado del muro cortaba la hora con letra de 18 y 20 px
**Test:** `R33 (#25): con letra de 18 y 20 px, el estado del muro no corta «· último evento…» a 1024, 1440 y 1536 px`. Con la raíz a 20 px, a 1024 × 768, 1440 × 900 y 1536 × 864, y a 18 px a 1440 × 900, exige tres cosas:
- la caja de `.wh-time` queda dentro de la de `.wh-pill`;
- su texto queda dentro de `.wh-pill`;
- `.wh-pill` no recorta nada (`scrollWidth ≤ clientWidth`).

**Rojo sobre `7b54eed`:** son las cifras del reviewer.
- 1024 × 768 con 20 px: 104 px;
- 1440 × 900 con 20 px: 157 px;
- 1536 × 864 con 20 px: 61 px;
- 1440 × 900 con 18 px: 2 px.

En cada caso fallan las tres comprobaciones.

**Corrección (`Wall.svelte`, desde 768 px):**
- `.wh-time` deja de ser `flex: none` dentro del estado del muro: pasa a `flex: 0 1 auto` y `min-width: 0`, con `overflow-wrap: anywhere`.
- Si la hora no cabe tras el estado, primero baja a la segunda línea (la píldora ya tenía `flex-wrap`). Si tampoco cabe allí, se parte dentro de su columna.
- No se toca la rejilla de la cabecera de `87dcebb`: el reloj no cambia de fila. `WebhookIndicator.svelte` tampoco cambia, así que la barra superior de las otras pantallas sigue igual.

**Barrido propio** con sondas temporales, que no se versionan:
- de 768 a 1920 px, de 8 en 8 (145 anchos), con letra de 16, 18 y 20 px;
- sobre el build de `7b54eed` (en un `outDir` aparte) y sobre el de `4b37ade`.

Por cada ancho mide:
- los píxeles cortados de `.wh-time`;
- los recortes de cualquier elemento de la cabecera con `overflow` oculto;
- los solapes entre marca, título, estado y reloj;
- el desborde de la cabecera y del documento;
- la fila del reloj: la primera desde 1024 px y la segunda por debajo.

| Letra | `7b54eed` | `4b37ade` | Alto de la cabecera, antes → después |
|---|---|---|---|
| 16 px | 0 px cortados | **0 px**, sin problemas | 64–136 px → 64–136 px, igual en los 145 anchos |
| 18 px | 2 px cortados a 1440 | **0 px**, sin problemas | 72–153 → 72–153. Solo cambia 1440 px (99 → 131), donde la hora baja de línea |
| 20 px | hasta 157 px, de 1024 a 1120 y de 1440 a 1592 | **0 px**, sin problemas | 80–170 → 80–227. Cambian 33 anchos, los de la hora partida |

- **Con 16 px nada cambia:** misma altura de cabecera en todos los anchos. Las capturas de la matriz del muro de escritorio salen idénticas a las de HEAD (AE 0), así que H12 no versiona capturas.
- **Vista única:** el test R28 sigue en verde. 1440 × 900 y 1536 × 864 miden 900 y 864 px, con el reloj en la primera fila.
- **CLS de carga del muro** (anotación del test R28 tras `4b37ade`): 1920 → 0,0082; 1536 → 0,0088; 1440 → 0,0132. Son los mismos valores que en la ronda 2. Informe: `/tmp/claude-1000/s/880479300233/scratchpad/r28-h12.json`.
- **Con 20 px la cabecera crece** hasta 57 px donde la hora se parte. Es el sitio que necesita el texto que antes se cortaba. Con letra de 20 px, el muro ya desplazaba antes de este cambio.
- **Resultados del barrido:** `/tmp/claude-1000/s/880479300233/scratchpad/sweep-old.txt` y `/tmp/claude-1000/s/880479300233/scratchpad/sweep-new.txt`.
- **Suites en verde tras el commit:**
  - `ui-dashboard-redesign`: R5, R12, R28 (×2) y R33 (×5, con el nuevo);
  - `ui-redesign-a`: estabilidad del muro;
  - `ui-extensions`: muro.

### `muro-390x844-dark.png` y la intermitencia de las capturas con mapa
**Causa encontrada.** Usé una sonda temporal con el recorrido de la matriz: `verify()` real, y registro de `resize`, `ResizeObserver`, transformaciones del mapa y `requestAnimationFrame`.
- La captura de página completa de Playwright deja la ventana en **1 × 1 px** un instante. El mapa del muro encoge a 82 × 224 px y vuelve a 308 × 224.
- Dos manejadores atienden ese cambio:
  - el `ResizeObserver` del componente, con `invalidateSize({ pan: false })`;
  - el `resize` de ventana de Leaflet (`trackResize`), que en el siguiente fotograma llama a `invalidateSize` con `pan`.
- **Cuándo falla.** Si el fotograma de Leaflet cae entre el encogido y la vuelta, el mapa se desplaza 113 px, que es (308 − 82) / 2. El pin se queda sin dibujar (`d="M0 0"`) y la captura sale con una banda gris y sin pin.
- **Cuándo sale bien.** Si el fotograma cae después de la vuelta, nada se mueve.

**Primer intento, descartado.** Bloquear el `resize` de la ventana desde `verify()` con un oyente de captura no sirve. En este Chromium, los oyentes del objetivo se llaman en orden de registro, y el de Leaflet se registró antes: lo comprobé con una sonda.

**Corrección (`83cc4ea`).** Es pequeña y solo toca `apps/web/tests/helpers/visual/fixture.ts`, como pedía el leader.
- Mientras dura la captura, `verify()` fija cada `.leaflet-container` a su ancho y alto calculados. Al terminar, le devuelve su atributo `style`, también si la captura falla.
- Así ni el `ResizeObserver` ni Leaflet ven un cambio de tamaño, y el mapa no se mueve.
- La captura sale igual, porque se hace con el tamaño normal del mapa.

**Medidas.**
- **Matriz real:** `ui-redesign-a.spec.ts`, «matriz 360 dark» y «matriz 390 dark», 20 veces. Cuenta las capturas del muro cuyo mapa difiere de una buena por más de 300 px (fuzz 2 %).
  - Antes: **8 de 40** con el mapa a medias. Las muestras están en `/tmp/claude-1000/s/880479300233/scratchpad/flake/antes-bad-*.png`.
  - Después: **0 de 40**.
- **Sonda con registro:** 20 recorridos.
  - Antes: 2 con el desplazamiento de 113 px y el mapa a medias.
  - Después: 0, y el `ResizeObserver` ya no ve el encogido de 82 px.
  - Los registros están en `/tmp/claude-1000/s/880479300233/scratchpad/flow/`.
- **Script de la medida:** `/tmp/claude-1000/s/880479300233/scratchpad/flakerate.sh`.
- **Matriz completa con el `verify()` nuevo:** 41 de 41 en verde. Comparé los 152 estados con HEAD píxel a píxel (fuzz 1 %):
  - cambia `muro-390x844-dark` (AE 2022), que es la corrección;
  - cambian `analitica-1920x1080-{dark,light}` (AE 656 y 790), ruido de suavizado de la gráfica que el reviewer ya vio sin este cambio. Se restauraron;
  - `muro-1440x900-dark` y `muro-1920x1080-dark` salen con AE 0. Se restauraron.

  El mensaje de `83cc4ea` dice «pixel-identical» y omite ese ruido de Analítica: la precisión queda aquí.

**Capturas.**
- **`muro-390x844-dark.png` (`8dea509`).** La miré antes del commit: el mapa está lleno de teselas y el pin crítico, centrado con su halo. Es la única captura que se versiona en esta ronda.
- **`muro-360x800-dark` y `muro-360x800-light`.** Las de HEAD están bien, con teselas y pin centrado. Las regeneradas con el `verify()` nuevo son iguales a ellas, así que no se tocan.

### Verificación de la ronda 2
`./init.sh` completo tras `8dea509`, con los hashes de la trazabilidad sin commitear: **exit 0, en el segundo intento**.

- **Primer intento:** exit 1. El `beforeAll` de `catalog-severity.spec.ts` no pudo levantar su API: EADDRINUSE en el puerto 47218, que eligió al azar. Ese test falló, 2 no corrieron y 239 pasaron. Al terminar, el puerto estaba libre y no quedaba ningún proceso de pruebas. Lo repetí una vez, como pide la indicación, sin tocar código. Entre los dos intentos solo restauré las capturas y añadí los hashes a la trazabilidad.
- **Segundo intento:** exit 0.
  - api: 479 de 479 unitarios y 204 de 204 de integración.
  - web: 95 de 95 unitarios y 242 de 242 e2e.
  - raíz del repo: 54 de 54 tests del workspace y 4 de 4 de arranque (Postgres e install).
  - lint: `oxfmt --check` sin errores.
  - typecheck: `tsc` y `svelte-check` con 0 errores y 0 avisos en 402 archivos.
- **Capturas:** la suite reescribió 23 en el primer intento y 25 en el segundo; las restauré con `git checkout -- apps/web/tests/screenshots`. Ninguna era `muro-390x844-dark` ni `muro-360x800-dark/light`: la suite las generó idénticas a las del commit.

Logs: `/tmp/claude-1000/s/880479300233/scratchpad/init-r3-try1.log` (primer intento) y `/tmp/claude-1000/s/880479300233/scratchpad/init-r3b.log` (segundo).

- **Red:** no hubo peticiones a Tive ni a hosts externos. Las sondas usan la fixture y `stubTiles`.
- **Servidores del humano:** no se tocaron los puertos 3000 y 5173 ni la base del humano.
- **Archivos del leader y de #27:** sin tocar `feature_list.json`, `STATUS.md`, `progress/current.md` ni nada de #27.
- **Sondas:** las temporales (`tmp-*.spec.ts`) se borraron.
- **Procesos:** no queda ninguno de esta sesión.
- **Capturas:** las que reescribió la suite se restauraron con `git checkout`.
