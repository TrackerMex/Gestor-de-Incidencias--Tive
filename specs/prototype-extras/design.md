---
feature: "prototype-extras"
status: draft
tags: [harness, spec]
---

# Diseño — [[prototype-extras]]

[Requisitos](requirements.md) · [Arquitectura](../../docs/architecture.md) · [Análisis del prototipo](../../progress/analisis_prototipo.md)

## Analítica · R1–R2

Extender el DTO de #15 y calcular los conteos con agregados SQL en su repositorio. Formar el conjunto de IDs mediante la unión de lecturas con `entry_time` en el intervalo y las incidencias de #15 con `opened_at` en el mismo intervalo. Reutilizar el filtro de simulaciones al formar el conjunto de incidencias. Una alerta sin telemetría también demuestra monitoreo. Las observaciones repetidas no multiplican un dispositivo. Usar los datos ingresados y conciliados que ya expone el ámbito local de Omnisource. Reutilizar el flujo de periodo, respuesta tardía y error de Analítica. Las siete tarjetas mantienen el estilo y los tokens del tablero local. [Analitica.dc.html](../../docs/design/maqueta/Analitica.dc.html)

## Franja y selección · R3–R5

En Monitoreo, derivar la franja de la selección actual de #16 y reutilizar sus etiquetas, tokens y estados accesibles. Cualquier transición ornamental puede desactivarse por CSS según la preferencia de movimiento. Consume las altas de #13 desde el flujo existente, con cursor y UUID compartidos. La selección visual de #19 amplía la política de #13 R10 en Monitoreo y se mantiene independiente del motor de audio. El filtro de voz, la disponibilidad del navegador y la sesión no gobiernan la selección visual.

Con varias altas, la posición de creación decide la última candidata, sin reordenar la cola. El resaltado se aplica cuando se confirma que la fila sigue visible y no se inició una edición, un diálogo o una selección manual desde que se solicitó el refresco. Ante cambios, presentar un acceso voluntario con una notificación discreta y no mover el foco. La franja no se anuncia como una segunda alerta. [Main.dc.html](../../docs/design/maqueta/Main.dc.html) · [Móvil](../../docs/design/maqueta/Movil.dc.html)

## Voz y sonido · R6–R9

Conservar el selector de modos de #13 y añadir el selector de voz y la prueba a su control de avisos. Guardar la identidad estable de la voz del navegador (`voiceURI`) en almacenamiento local, separada del modo de severidad. En la locución usar la voz efectiva y su idioma. Con almacenamiento no disponible la elección funciona durante la visita. Gestionar la prueba con la misma exclusión de reproducción que los avisos, sin cambiar la puerta de activación automática. La prueba se puede cancelar al silenciar o suspender audio, como al entrar en Modo muro.

Pasar el tipo normalizado al adaptador de sonido de #13. Un mapa explícito resuelve las siete familias y el patrón por defecto. Los patrones se distinguen por secuencia de tonos o cadencia a volumen comparable. Los alias se limitan a tipos normalizados observados o documentados, incluidos los de batería. Reutilizar un contexto de Web Audio y la cola existentes, liberando los nodos al terminar o cancelar. La voz y el sonido no requieren sesión ni llaman a Tive. [Maqueta de Monitoreo](../../docs/design/maqueta/Main.dc.html) · [Avisos #13](../audible-alerts/design.md)

## Archivos afectados

| Ubicación | Responsabilidad |
| --- | --- |
| `apps/api/src/analytics/` | Contrato y agregados de periodo en el repositorio existente. |
| `apps/web/src/` | Tarjetas, franja, selección, controles de voz y catálogo local de patrones en adaptadores de audio. |
| `apps/api/src/analytics/`, `apps/web/tests/` | Integración con Postgres y pruebas de interfaz usando datos ficticios, SSE, reloj, síntesis y Web Audio simulados. |

## Alternativas descartadas

- Usar el inventario REST de Tive para los KPIs introduciría dispositivos sin evidencia de actividad en el periodo.
- Interpretar un refresco de lista como un alta perdería la distinción entre creación, actualización y reconexión.
