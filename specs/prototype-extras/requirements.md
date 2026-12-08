---
feature: "prototype-extras"
status: approved
tags: [harness, spec]
---

# Requisitos — [[prototype-extras]]

> Feature #19 · TIV-19 · prioridad P2. R-ids inmutables tras la aprobación. El entorno local usa únicamente Omnisource con `TIVE_READ_ONLY=true`. Estas funciones consumen el tablero y Postgres existentes, sin llamadas nuevas a Tive. [Feature #19](../../feature_list.json) · [Análisis del prototipo](../../progress/analisis_prototipo.md) · [Enmienda de solo lectura](../webhook-live-test/amendment-omnisource-readonly.md)

| Criterio de aceptación | Requisitos |
| --- | --- |
| Dispositivos monitoreados, con incidencias y sin incidencias del periodo | R1–R2 |
| Franja de alarma de la incidencia activa | R3 |
| Selección o resaltado con las nuevas altas SSE | R4–R5 |
| Selección, persistencia y prueba de voz | R6–R7 |
| Sonidos locales distintos y política de reproducción | R8–R9 |

## Requisitos funcionales

### Analítica

- **R1**: WHEN se consulta `GET /api/analytics`, THE SYSTEM SHALL añadir tres enteros no negativos, `monitoredDeviceCount`, `devicesWithIncidentsCount` y `devicesWithoutIncidentsCount`, para el mismo intervalo `[from, to)` de #15 en hora de México. Un dispositivo monitoreado es un ID distinto con una lectura normalizada en el periodo o una incidencia elegible abierta en él. Los dispositivos con incidencias son los distintos IDs de esas incidencias, en cualquier estado humano, excluyendo simulaciones con la regla compartida. Los dispositivos sin incidencias son los monitoreados menos los que tienen incidencias. Un periodo vacío devuelve tres ceros. La API conserva su acceso público y el contrato de los demás indicadores. [Analítica #15 R1, R6 y R7](../analytics/requirements.md)
- **R2**: WHEN Analítica carga o cambia de periodo, THE SYSTEM SHALL mostrar «Dispositivos monitoreados», «Con incidencias» y «Sin incidencias» con las cifras de la respuesta vigente, junto a las tarjetas de #15. Un periodo con lecturas y sin incidencias conserva visibles los tres valores, incluidos los ceros. La vista distingue carga, error y cero y descarta respuestas de periodos anteriores. Las tarjetas heredan el tema y se recorren sin desplazamiento horizontal a 360 px. [Analitica.dc.html](../../docs/design/maqueta/Analitica.dc.html)

### Consola en vivo

- **R3**: WHILE la consola de Monitoreo tiene una incidencia seleccionada, THE SYSTEM SHALL mostrar una franja «SEVERIDAD · dispositivo · evento» con la severidad resuelta por #12, el identificador público del dispositivo y la misma etiqueta de evento que el detalle. Al cambiar de selección actualiza los tres datos y sin selección retira la franja. Usa texto además de color, conserva contraste en ambos temas y permanece estática con `prefers-reduced-motion: reduce`. Una simulación seleccionada se identifica como tal y no anima la franja. [Análisis del prototipo](../../progress/analisis_prototipo.md#pantallas-y-secciones) · [Main.dc.html](../../docs/design/maqueta/Main.dc.html) · [Catálogo #12](../alert-catalog/requirements.md)
- **R4**: WHEN Monitoreo recibe por SSE un alta confirmada en vivo y visible en la cola actual, THE SYSTEM SHALL seleccionar y resaltar la última alta no simulada de ese lote según el cursor de creación si el detalle se puede cambiar sin interrumpir al operador. Actualiza el detalle, la fila activa y la franja, conserva filtros y foco y no añade una entrada al historial de navegación. La carga inicial, los duplicados, los cambios de una incidencia existente y la recuperación de altas tras una desconexión no seleccionan otra incidencia. [Tablero #11](../web-dashboard/requirements.md) · [Altas #13 R2–R3](../audible-alerts/requirements.md)
- **R5**: IF el operador tiene foco en un control de edición, abrió un diálogo o el alta queda fuera de la cola visible, THEN THE SYSTEM SHALL conservar la selección, el foco, el borrador, el diálogo y los filtros y señalar discretamente el alta en la fila visible o mediante «Nueva incidencia» con acceso explícito al detalle. Al cerrar el diálogo o salir del campo no se aplica una selección atrasada. Las altas en vivo recuperadas por conciliación se señalan de esta forma sin sustituir el detalle. Desde Histórico, Analítica, Administración o Modo muro no se navega automáticamente a Monitoreo. [Consola #16](../ui-console/requirements.md) · [Cierre guiado #17](../ui-extensions/requirements.md) · [Recuperación #13 R14](../audible-alerts/requirements.md)

### Voz y sonidos

- **R6**: WHEN el visitante abre los controles de avisos, THE SYSTEM SHALL ofrecer un selector «Voz del navegador» distinto del selector de severidad. Incluye la opción automática y las voces españolas disponibles, actualizadas con `voiceschanged`. La selección se aplica a las nuevas locuciones y se recuerda al recargar ese navegador. Si la voz guardada desaparece, la opción efectiva sigue la prioridad automática `es-MX` y luego otra voz `es`. Sin voz española se conserva el sonido permitido y el aviso visual de #13. [#13 R9 y respuestas del humano](../audible-alerts/requirements.md)
- **R7**: WHEN el visitante pulsa «Probar voz» con una voz compatible mientras la reproducción está libre, THE SYSTEM SHALL pronunciar una frase fija de prueba con la voz efectiva solo como resultado de ese gesto. No genera una incidencia, un pitido ni una entrada en la bitácora y no modifica el modo de avisos ni activa avisos automáticos. Si está silenciado, sin voz o ocupado, informa el motivo sin superponer ni encolar una prueba. [Análisis del prototipo](../../progress/analisis_prototipo.md#voz-y-sonido) · [#13 R6–R9 y R11](../audible-alerts/requirements.md)
- **R8**: WHEN un aviso de #13 que cumple la política inicia su canal de sonido, THE SYSTEM SHALL generar localmente por Web Audio un patrón breve y distinguible para cada familia Light, Temperature, Shock, Humidity, ShipmentStopped, ShipmentArriveDepart y batería. Los tipos ausentes o sin patrón reconocido usan un sonido por defecto, distinto de los demás. La selección se basa en el tipo normalizado estable, sin clasificar por texto traducido ni cargar archivos de audio. [Contrato de alertas](../../docs/tive/webhook.md#campos-de-alert) · [#13 R4 y R8](../audible-alerts/requirements.md)
- **R9**: WHILE los avisos estén silenciados, el gesto de activación de #13 no se haya realizado o la incidencia quede excluida por severidad, simulación, conciliación o reconexión, THE SYSTEM SHALL omitir el patrón automático. Para una incidencia elegible conserva la cola, el límite de un ciclo por alta y la bitácora de #13. Cambiar a silencio cancela el sonido o la prueba en curso. Si Web Audio falla, se mantienen la locución permitida y el aviso visual según #13. [#13 R5–R14 y respuestas del humano](../audible-alerts/requirements.md)

## Fuera de alcance

- Inventario remoto de dispositivos, multicuenta, cambios en la política de solo lectura de Tive y modificaciones a atención, resolución, observaciones o catálogo.
- Sustituir SSE o la bitácora, nuevas reglas de simulación, sonidos de archivos o servicios externos y replicar comportamientos del prototipo ajenos a los cinco criterios de #19.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-08)
