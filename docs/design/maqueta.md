# Maqueta de diseño del front

La maqueta de referencia es el canvas de diseño **«Gestor de Incidencias — Rediseño Monitoreo»**:
https://claude.ai/code/artifact/4b2eab62-727c-43b7-a9f5-75a2bb40106d

Es **referencia visual**: estructura, jerarquía, colores, tipografía (IBM Plex Sans / Mono) y temas oscuro y claro.
Las specs mandan. Si la maqueta y una spec aprobada no coinciden, gana la spec.

## Pantallas

| Pantalla | Archivo del canvas | Feature |
|---|---|---|
| Consola de operación: KPIs, cola de atención, detalle, protocolo, observaciones, mapa y bitácora | `Main.dc.html` | #11 (lista, detalle, mapa, en vivo); #12 (severidad y protocolo); #13 (voz); #14 (filtros, búsqueda, KPIs y Excel); #10 (estado y observaciones) |
| Modo muro, para la pantalla de la sala | `VideoWall.dc.html` | #11 y #15 |
| Cierre guiado: resolver la incidencia | `CierreGuiado.dc.html` | #10 |
| Guardia móvil | `Movil.dc.html` | #11 (diseño adaptable) |

## Cómo se alineó con las decisiones de producto (2026-12-07)

- **Sesión:** la maqueta tiene la propiedad `sesion` (monitorista, admin o sin sesión). Sin sesión, el tablero es de solo lectura pero muestra todo lo que llega por webhook. Atender, resolver, consultar Tive, escribir observaciones y exportar a Excel piden sesión.
- **Estados:** «Sin atender», «En progreso · <persona>» y «Resuelta» corresponden a NotStarted, InProgress y Resolved de Tive (#10). No hay asignación de operadores.
- **Cierre del sensor (H1):** «Condición cerrada» / «Abierta · condición cerrada». La incidencia sigue abierta hasta que una persona la resuelve.
- **Observaciones:** se guardan solo en este sistema; no se envían a Tive.
- **En vivo:** por SSE, no por consultas cada N segundos. Las horas se muestran en hora de México.
- **Mapa:** teselas de OpenStreetMap con atribución visible.
- **Severidad** (crítica, relevante, ordinaria) y **protocolo:** vienen del catálogo editable de #12. Mientras #12 no exista, #11 no muestra severidad.
