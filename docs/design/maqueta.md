# Maqueta de diseño del front

> **Referencia vigente: [`specs/ui-dashboard-redesign/`](../../specs/ui-dashboard-redesign/)** (#25, TIV-25, spec aprobada
> el 2026-12-09). Desde #25, el aspecto del front lo fijan:
>
> - `requirements.md` y `design.md`: tokens de color y de tipo (Inter y IBM Plex Mono), radios, catálogo de controles,
>   escala del Modo muro y presentación de cada pantalla;
> - `reference/referencia-humano.png` y `reference/dashboard-design.dc.html`, la referencia visual de Monitoreo;
> - la paleta de [Tracker México GPS](https://www.trackermex.com/) adaptada a dos temas según [R48–R50](../../specs/ui-dashboard-redesign/requirements.md#enmienda-2--paleta-tracker-méxico-gps-2026-12-14), con morado `#4d2d6c` y verde `#80be48` para la marca y colores propios para las alertas,
> - la matriz de 164 capturas de `apps/web/tests/screenshots/ui-redesign/`, que muestra cada pantalla en los dos temas.
>
> **Esta maqueta queda como referencia histórica.** Documenta el diseño de #11–#20 y las decisiones de producto de
> 2026-12-07, que siguen valiendo. Sus tokens visuales (paleta, IBM Plex Sans, radios de 6/8/4 px, KPIs de 26 px en
> mono y acento azul) ya no son los del front. Si esta página y #25 no coinciden, gana #25.

La maqueta histórica es el canvas de diseño **«Gestor de Incidencias — Rediseño Monitoreo»**:
https://claude.ai/code/artifact/4b2eab62-727c-43b7-a9f5-75a2bb40106d

Fue **referencia visual**: estructura, jerarquía, colores, tipografía (IBM Plex Sans / Mono) y temas oscuro y claro.
Las specs mandan. Si la maqueta y una spec aprobada no coinciden, gana la spec.

## Pantallas

| Pantalla | Archivo del canvas | Feature |
|---|---|---|
| Consola de operación: KPIs, cola de atención, detalle, protocolo, observaciones, mapa y bitácora | `Main.dc.html` | #11 (lista, detalle, mapa, en vivo); #12 (severidad y protocolo); #13 (voz); #14 (filtros, búsqueda, KPIs y Excel); #10 (estado y observaciones) |
| Modo muro, para la pantalla de la sala | `VideoWall.dc.html` | #11 y #15 |
| Cierre guiado: resolver la incidencia | `CierreGuiado.dc.html` | #10 |
| Guardia móvil | `Movil.dc.html` | #11 (diseño adaptable) |
| Analítica (pública): KPIs, por tipo, evolución por hora, severidad, tasa de atención, top 10 y reincidentes | `Analitica.dc.html` | #15 (severidad: #12; tasa de atención: #10) |
| Administración (solo admin): usuarios y roles, catálogo de severidad, auditoría y conciliación manual | `Admin.dc.html` | #9 (usuarios y auditoría), #12 (catálogo), #7 (conciliación) |
| Iniciar sesión, con sus estados de error, sesión expirada y enviando | `Login.dc.html` | #9 / #11 |

## Cómo se alineó con las decisiones de producto (2026-12-07)

- **Sesión:** la maqueta tiene la propiedad `sesion` (monitorista, admin o sin sesión). Sin sesión, el tablero es de solo lectura pero muestra todo lo que llega por webhook. Atender, resolver, consultar Tive, escribir observaciones y exportar a Excel piden sesión.
- **Estados:** «Sin atender», «En progreso · <persona>» y «Resuelta» corresponden a NotStarted, InProgress y Resolved de Tive (#10). No hay asignación de operadores.
- **Cierre del sensor (H1):** «Condición cerrada» / «Abierta · condición cerrada». La incidencia sigue abierta hasta que una persona la resuelve.
- **Observaciones:** se guardan solo en este sistema; no se envían a Tive.
- **En vivo:** por SSE, no por consultas cada N segundos. Las horas se muestran en hora de México.
- **Mapa:** teselas de OpenStreetMap con atribución visible.
- **Severidad** (crítica, relevante, ordinaria) y **protocolo:** vienen del catálogo editable de #12. Mientras #12 no exista, #11 no muestra severidad.

## Tokens visuales (copiados de la maqueta; históricos, sustituidos por los de #25)

- **Fuentes:** IBM Plex Sans (400/500/600/700) para el texto; IBM Plex Mono (400/500/600) para IDs, horas, lecturas y contadores.
- **Tema oscuro** (por defecto): bg `#0C0F13`, panel `#13171D`, panel2 `#191E26`, hover `#1C222B`, line `#252C36`, line2 `#343C49`, text `#E7EBF0`, muted `#9AA4B2`; crítica `#FF7D7D` sobre `rgba(255,92,92,.14)`; relevante `#F2B648` sobre `rgba(242,182,72,.13)`; ordinaria `#A3B4CA` sobre `rgba(157,176,200,.12)`; ok `#5BE08E` sobre `rgba(74,222,128,.12)`.
- **Tema claro:** bg `#F2F4F7`, panel `#FFFFFF`, panel2 `#F8F9FB`, hover `#EEF2F7`, line `#E0E4EA`, line2 `#C9CFD8`, text `#101318`, muted `#535D6C`; crítica `#B42318`/`#FDECEA`; relevante `#8A4B00`/`#FFF3DC`; ordinaria `#3F4F66`/`#EBF0F6`; ok `#166534`/`#E5F5EA`.
- **Acento:** `#2563EB`.
- **Radios:** 6 px en controles, 8 px en paneles y 4 px en etiquetas. Texto base de 14 px; KPIs de 26 px en mono.

## Composición de la consola (`Main.dc.html`)

1. **Cabecera:** logo, título y vistas (Monitoreo, Histórico, Analítica, Modo muro y, solo para admin, Administración). A la derecha: el indicador «Webhook Tive en línea · último evento hace N s», el selector de voz, Actualizar y, con sesión, Exportar Excel + usuario (rol · turno) + Salir. Sin sesión: «Vista pública · solo lectura» + Iniciar sesión.
2. **Franja de KPIs:** abiertas, críticas (y cuántas sin atender), relevantes, ordinarias, la más antigua sin atender (contra la meta) y cerradas en el turno.
3. **Tres columnas:**
   - **Cola de atención** (unos 380 px): búsqueda, chips de vista y filas con severidad, ID, antigüedad, evento, dispositivo · envío · tipo, estado y las etiquetas «Simulación» y «Condición cerrada».
   - **Detalle:** severidad, ID, estado, título y dispositivo · envío · hora de recepción. Con sesión, las acciones Atender, Consultar en Tive y Resolver. Tarjetas de lectura de la alerta, tiempo sin cerrar y estado en Tive. Ubicación. Protocolo (checklist) y observaciones.
   - **Contexto** (unos 360 px): mapa con un pin pulsante y la atribución de OpenStreetMap; bitácora en línea de tiempo.
4. **Pie:** «En vivo (SSE) · último evento HH:MM:SS · hora de México» y los atajos (J/K para navegar, A para atender, C para resolver, / para buscar).
