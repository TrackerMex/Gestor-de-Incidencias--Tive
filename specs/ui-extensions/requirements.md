---
feature: "ui-extensions"
status: approved
tags: [harness, spec]
---

# Requisitos — [[ui-extensions]]

> Feature #17 · TIV-17 · prioridad P2. R-ids inmutables tras la aprobación.
> #16 entrega la consola, la cabecera, el tema y los atajos. #17 reutiliza esa base en `apps/web`.
> La maqueta local guía la composición y las specs aprobadas rigen los datos y las acciones. [Maqueta](../../docs/design/maqueta.md)

| Criterio de aceptación | Requisitos |
| --- | --- |
| Muro público de sala a 1920 × 1080 en vivo | R1–R6 |
| Cierre guiado mediante la resolución de #10 | R7–R10 |
| Guardia móvil de hasta 480 px | R11–R13 |
| Accesibilidad, capturas verificadas y regresiones | R14–R16 |

## Requisitos funcionales

### Modo muro

- **R1**: WHEN una persona abre «Modo muro» desde la cabecera de #16 o su enlace directo, THE SYSTEM SHALL mostrar la misma vista de sala de solo lectura con o sin sesión. A 1920 × 1080, la cabecera con reloj, los cinco KPIs, el mapa, la lista de críticas y la cinta caben en el viewport sin desplazamiento de página. La vista incluye «Vista pública» y el estado real del webhook. No ofrece acciones operativas, exportación, controles de voz, ni atajos de consola. La atribución del mapa conserva su enlace. [VideoWall](../../docs/design/maqueta/VideoWall.dc.html) · [Tablero #11 y enmienda](../web-dashboard/requirements.md#enmienda-2026-12-07) · [Indicador #8](../gap-detection/requirements.md)
- **R2**: WHILE el muro esté visible, THE SYSTEM SHALL actualizar cada segundo el reloj en formato de 24 horas y mostrar la fecha civil con el día de la semana en `America/Mexico_City`, con indicación «Hora de México». Un cambio de día en esa zona actualiza ambas indicaciones aunque el navegador esté en otra zona y el SSE esté desconectado. El reloj no provoca peticiones por segundo. Las horas absolutas visibles de las tres pantallas usan la misma zona. [Muro](../../docs/design/maqueta/VideoWall.dc.html) · [Tablero #11](../web-dashboard/requirements.md)
- **R3**: WHEN se carga o actualiza el resumen del muro, THE SYSTEM SHALL mostrar, en este orden, «Críticas sin atender», «Abiertas», «Relevantes», «Más antigua sin atender» y «Resueltas en el turno», con los respectivos valores de #14 `criticalUnattendedCount`, `openCount`, `relevantCount`, `oldestUnattended` y `resolvedInShiftCount`. La antigüedad es una duración y muestra un estado sin dato cuando no hay incidencia sin atender. Los conteos incluyen los ceros que devuelve el API. El turno sigue la definición de #14 y una condición cerrada por el sensor no incrementa las resoluciones humanas. Los KPIs del muro son independientes de los filtros privados o de consola. [KPIs y turno #14](../dashboard-filters/requirements.md) · [Resolución #10](../alert-status-sync/requirements.md)
- **R4**: WHEN se consultan las alertas aún abiertas para el muro, THE SYSTEM SHALL mostrar en el mapa las incidencias `open` e `in_progress` con ubicación válida, incluso con condición del sensor cerrada, y una leyenda Crítica, Relevante y Ordinaria. Usa coordenadas exactas, severidad resuelta por #12 y teselas OSM con atribución visible «© OpenStreetMap contributors». Distingue los pines mediante texto accesible y color o forma. Una ubicación ausente no genera pin. La lista contigua incluye las críticas de ambos estados, incluidas las que no tienen ubicación, distingue «Sin atender» de «En progreso» y conserva el estado de condición cerrada cuando aplica. Muestra el dispositivo, el tipo y la antigüedad cuando están disponibles, sin identificar al operador. [Muro](../../docs/design/maqueta/VideoWall.dc.html) · [Tablero #11](../web-dashboard/requirements.md) · [Catálogo #12](../alert-catalog/requirements.md) · [Filtros #14](../dashboard-filters/requirements.md)
- **R5**: WHEN la cinta del muro recibe una lectura válida, THE SYSTEM SHALL mostrar los tres eventos públicos más recientes del conjunto descrito en [[design#Cinta pública|Cinta pública]], o los que haya, con hora de México, tipo de evento y dispositivo cuando se conoce. Ordena por instante de evento descendente y presenta cada evento una sola vez. Marca «Simulación» únicamente conforme a la clasificación pública existente. La cinta excluye observaciones, notas de cierre, operadores, sincronización y datos de auditoría, incluso si hay una sesión abierta. No depende del historial local de audio. [Muro](../../docs/design/maqueta/VideoWall.dc.html) · [Tablero #11](../web-dashboard/requirements.md) · [Audio #13](../audible-alerts/requirements.md)
- **R6**: WHEN el SSE compartido emite `ready` al conectar o reconectar, o `invalidate`, THE SYSTEM SHALL refrescar los datos visibles del muro sin recargar ni abrir otra conexión SSE. Una señal recibida durante una carga deja una relectura pendiente. La vista conserva los últimos datos válidos y señala reconexión o desactualización mientras no se recuperen el canal y la lectura. Distingue carga inicial, vacío y error por panel. El fallo de una tesela o de una ubicación individual deja operativas la lista, la leyenda, la cinta y los KPIs. [SSE y estados #11](../web-dashboard/requirements.md)

### Cierre guiado

- **R7**: WHEN un monitorista o admin con sesión vigente elige «Resolver» en una incidencia `open` o `in_progress`, THE SYSTEM SHALL abrir el diálogo modal «Resolver incidencia» sobre la vista actual, con el resumen de la incidencia y las tres secciones de la maqueta. El botón y el atajo de #16, donde aplique, abren el mismo diálogo. Una incidencia resuelta o un visitante sin sesión no pueden iniciar el flujo ni enviar la acción. Se puede resolver directamente desde «Sin atender». [CierreGuiado](../../docs/design/maqueta/CierreGuiado.dc.html) · [Auth #9](../auth-roles/requirements.md) · [#10 R1–R3](../alert-status-sync/requirements.md)
- **R8**: WHILE el diálogo esté abierto, THE SYSTEM SHALL presentar los pasos de #12 en su orden con casillas y el contador de hechos, y advertir si quedan pasos pendientes. La advertencia no afirma que las notas cubran algún paso ni impide confirmar. Cuando no hay pasos, muestra «Protocolo no disponible». El grupo de resultado exige una de las cuatro opciones de #10: «Resuelta con el responsable», «Falsa alarma», «Escalada» y «Falla del rastreador». Las notas de cierre son obligatorias después de recortar espacios. La confirmación inválida informa el campo y no envía una petición. El contenido del protocolo que se envía representa tanto los pasos marcados como los pendientes. [#10 R3 y R13](../alert-status-sync/requirements.md) · [Catálogo #12](../alert-catalog/requirements.md) · [CierreGuiado](../../docs/design/maqueta/CierreGuiado.dc.html)
- **R9**: WHEN un operador confirma datos válidos, THE SYSTEM SHALL enviar la acción existente de #10 con el estado esperado, el resultado, las notas, el protocolo y la clave de idempotencia del intento. Bloquea un segundo envío simultáneo. Tras el recibo `200` o `202`, cierra el diálogo y refleja la resolución local, con el estado de sincronización separado y visible solo con sesión. Ante un conflicto, actualiza el estado y conserva la edición sin reenviar automáticamente. Ante una sesión vencida o permiso insuficiente usa las guardias de #9. Los fallos conservan la edición en memoria mientras corresponda a la misma incidencia y sesión del operador, con error visible y sin anunciar éxito. [#10 R4, R6, R8, R12 y R14](../alert-status-sync/requirements.md) · [Auth #9](../auth-roles/requirements.md)
- **R10**: WHEN se abre el cierre guiado, THE SYSTEM SHALL mover el foco al diálogo nombrado por su título, impedir interactuar con el fondo y mantener Tab y Mayús+Tab dentro. «Cancelar» y Escape cierran sin enviar un formulario. Si un envío ya salió, cerrar el diálogo no lo revierte. Al cerrar, el foco vuelve al disparador o a un destino visible de la incidencia si ya no existe el disparador. Un salto al login por sesión vencida deja un solo diálogo activo y un destino de foco en el flujo de sesión. [CierreGuiado](../../docs/design/maqueta/CierreGuiado.dc.html)

### Guardia móvil

- **R11**: WHILE la vista de operación tenga un ancho de hasta 480 px CSS, THE SYSTEM SHALL mostrar «Guardia» con aviso del número de críticas sin atender cuando sea mayor que cero y tarjetas de incidencias con severidad, tipo, dispositivo y estado. Presenta «Ver detalle» y, para la incidencia `open` y operador autorizado, «Atender», cada uno con un área de al menos 44 × 44 px CSS. «Atender» reutiliza #10 y refresca el estado tras el recibo local. El detalle reutiliza #11 y sus datos públicos, incluido el envío y la ubicación exacta cuando existe. Los estados y el recuento se actualizan con el SSE compartido. A 360 y 480 px la página carece de desplazamiento horizontal, y a 481 px se conserva la presentación de consola de #16. [Movil](../../docs/design/maqueta/Movil.dc.html) · [Tablero #11](../web-dashboard/requirements.md) · [#10 R2](../alert-status-sync/requirements.md)
- **R12**: WHEN se elige una de las cuatro pestañas de Guardia, THE SYSTEM SHALL indicar la sección activa y ofrecer el contenido descrito en [[design#Navegación de Guardia|Navegación de Guardia]]. «Alertas» presenta la cola operativa; «Mapa», las ubicaciones de incidencias abiertas; «Histórico», el listado y filtros de #14; y «Turno», el resumen del periodo vigente de #14. La barra inferior queda disponible sin tapar contenido o foco. Atrás y adelante en el navegador restauran la sección y la URL conserva los filtros que corresponden. [Movil](../../docs/design/maqueta/Movil.dc.html) · [Histórico y turno #14](../dashboard-filters/requirements.md)
- **R13**: WHILE una persona navega Guardia sin una sesión autorizada, THE SYSTEM SHALL mantener disponibles los datos públicos de las cuatro pestañas y el detalle. Atender, Resolver, Consultar en Tive, escribir observaciones y Exportar Excel requieren sesión con los permisos existentes. Las observaciones, las notas de cierre, la identidad de otros operadores y la sincronización permanecen fuera de la vista pública. El detalle con sesión reutiliza las acciones y la bitácora existentes. [#11 Enmienda](../web-dashboard/requirements.md#enmienda-2026-12-07) · [#10 R1 y R12](../alert-status-sync/requirements.md) · [#14 R4 y R8](../dashboard-filters/requirements.md)

### Calidad y entrega

- **R14**: WHEN se verifican muro, cierre guiado y Guardia con Playwright, THE SYSTEM SHALL pasar axe sin violaciones serias ni críticas en las vistas y temas cubiertos y permitir operar los controles con teclado, con foco visible, nombre, rol y estado accesibles. El mapa y la leyenda tienen alternativa en texto, la navegación indica la vista activa y el reloj evita anuncios por lector de pantalla cada segundo. Verificar a 360 px también con el modal abierto.
- **R15**: WHEN se genera la evidencia visual de entrega, THE SYSTEM SHALL producir y versionar en `apps/web` las capturas Playwright de muro (1920 × 1080), cierre guiado abierto y Guardia en Alertas a ancho móvil, en oscuro y claro. Se capturan con datos ficticios, reloj fijo, SSE simulado y respuestas locales o interceptadas, y teselas locales o interceptadas. El reviewer registra la comparación de cada captura con su tablero local y sus diferencias justificadas según las specs aprobadas. [VideoWall](../../docs/design/maqueta/VideoWall.dc.html) · [CierreGuiado](../../docs/design/maqueta/CierreGuiado.dc.html) · [Movil](../../docs/design/maqueta/Movil.dc.html)
- **R16**: WHEN se ejecuta la verificación de la entrega, THE SYSTEM SHALL mantener verdes las pruebas e2e existentes de `apps/web` con sus expectativas funcionales, actualizando selectores si cambia la ubicación o el rol visual del control. La suite cubre las tres superficies nuevas con sus R-ids y el conjunto de cambios de implementación queda en `apps/web`. Las peticiones usan los contratos existentes y el frontend no consulta Tive directamente. [Arquitectura](../../docs/architecture.md) · [Proceso SDD](../../docs/specs.md)

## Fuera de alcance

- Cambios de API, base de datos, SSE, métodos de Tive, permisos, auditoría, reglas de cola y conciliación, resolución o catálogo.
- Implementar de nuevo la cabecera, el tema, la consola y los atajos de #16, o rediseñar Analítica, Administración e Iniciar sesión.
- Crear una bitácora global de eventos, agregar datos protegidos al muro, implementar voz automática de sala o un planificador de horarios y asignaciones.

## Respuestas del humano (2026-12-08)

> Vinculantes; prevalecen sobre cualquier otra redacción de esta spec.

1. **Cinta pública:** altas y cambios de condición de las incidencias recientes con los datos ya publicados, incluidas las simulaciones etiquetadas. Un histórico exhaustivo sería otra feature.
2. **Guardia · Histórico:** abre filtrado a resueltas, conserva los filtros de #14 y permite volver a otras vistas.
3. **Resultado inicial del cierre:** «Resuelta con el responsable» preseleccionado; las cuatro opciones y las notas obligatorias de #10 siempre visibles.
4. **«Consultar en Tive»:** no se muestra hasta la feature #18.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-08)
