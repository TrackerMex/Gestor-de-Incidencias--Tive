---
feature: "audible-alerts"
status: draft
tags: [harness, spec]
---

# Requisitos — [[audible-alerts]]

> Feature #13 · issue TIV-13 · prioridad P2. R-ids inmutables tras la aprobación.
> Ver [[design]] para el contrato incremental, el adaptador de audio y las pruebas.

El aviso se origina en una incidencia nueva del tablero de #11. #6 crea y deduplica incidencias, #12 proporciona la severidad y #10 registra la atención y la resolución. Cambiar el estado de una incidencia existente, recibir el cierre de su sensor o editar su severidad son cambios a la incidencia ya registrada. La maqueta ubica el selector de voz en la cabecera. [Maqueta](../../docs/design/maqueta.md#composición-de-la-consola-maindchtml) · [Worker #6](../event-worker/requirements.md#incidencias) · [Tablero #11](../web-dashboard/requirements.md) · [Catálogo #12](../alert-catalog/requirements.md) · [Estado #10](../alert-status-sync/requirements.md)

| Criterio de aceptación de #13 | Requisitos |
| --- | --- |
| Una incidencia nueva se anuncia por voz y sonido sin recargar | R1–R4, R7–R10, R12 |
| Se puede silenciar y la preferencia se recuerda | R5–R6 |
| La bitácora lista los avisos emitidos | R11 |

## Requisitos

- **R1**: WHEN un visitante abre el tablero sin sesión, THE SYSTEM SHALL ofrecer el selector, la activación de audio y la bitácora, y consumir las altas mediante el SSE público de #11 y una lectura local pública. La acción de activar, seleccionar una modalidad o escuchar una incidencia no llama a la API de Tive, no muta la incidencia ni exige autenticación. [Tablero #11 — Enmienda](../web-dashboard/requirements.md#enmienda-2026-12-07) · [Tive — Autenticación](../../docs/tive/api.md#autenticación-y-cuenta)
- **R2**: WHEN una transacción confirma la creación de una incidencia, THE SYSTEM SHALL registrar exactamente una alta consultable por UUID local en un cursor incremental independiente de la fecha del sensor, el estado, el filtro y la paginación de la lista. El SSE existente conserva los eventos `ready` e `invalidate` sin datos. Una transacción revertida, un cierre o cambio de estado que actualice una fila existente, una apertura tardía que solo corrija la fecha, cambios de catálogo o nuevas lecturas no generan un alta nueva. Si un cierre recibido primero crea una incidencia según #6, esa creación cuenta una sola vez. [Tablero #11 — SSE](../web-dashboard/requirements.md#vistas-y-actualización-en-vivo) · [Worker #6 — Incidencias](../event-worker/requirements.md#incidencias) · [Tive — Entrega y orden](../../docs/tive/webhook.md#entrega-orden-y-reintentos)
- **R3**: WHEN el tablero recibe `ready` por primera vez, THE SYSTEM SHALL establecer una línea base de altas sin anunciar el histórico. Tras `invalidate`, consulta las páginas incrementales en orden y deduplica por UUID antes de encolar. Si se repiten señales, cambia la vista o filtro, llega una respuesta repetida o el SSE reconecta, una incidencia ya procesada no crea otro aviso. La recepción de una nueva señal mientras hay una consulta en curso deja una lectura posterior pendiente. Si una página falla, conserva el cursor de la última página procesada. La política para altas aún no vistas durante una desconexión queda en la pregunta 2.
- **R4**: WHEN una incidencia elegible inicia reproducción con audio habilitado y una voz compatible, THE SYSTEM SHALL emitir un sonido breve y pronunciar «Nueva incidencia [severidad]. [tipo de alerta]. Dispositivo [dispositivo]» por Web Speech API, solicitando `es-MX`. Obtiene severidad y etiqueta del tipo del contrato de #12 y el identificador público del dispositivo de la incidencia. Con tipos desconocidos reutiliza la resolución de #12. Si el tipo falta, usa «Tipo no disponible»; si la severidad todavía no se pudo obtener, no inventa un valor y reintenta la lectura conforme al diseño antes de clasificar el alta. [Catálogo #12 — R3 a R5](../alert-catalog/requirements.md) · [Web Speech API](https://webaudio.github.io/web-speech-api/)
- **R5**: WHEN el operador selecciona un modo de voz, THE SYSTEM SHALL guardar la preferencia en el navegador y restaurarla al recargar. «Críticas y relevantes» incluye `critica` y `relevante`; «Solo críticas» incluye `critica`; «Todas» incluye también `ordinaria`; «Silenciada» suprime sonido y voz. Si no hay una preferencia válida, aplica el modo que apruebe el humano en la pregunta 1. Si falla el almacenamiento, el selector sigue operando durante la visita.
- **R6**: IF el operador selecciona «Silenciada», THEN THE SYSTEM SHALL cancelar la reproducción de #13 en curso, vaciar sus avisos pendientes y seguir avanzando la detección de altas sin encolarlas. Al salir de este modo, solo evalúa altas nuevas a partir de ese momento. Para otros cambios de modo, verifica la elegibilidad de los avisos pendientes antes de iniciar cada uno. El silencio afecta al audio, y el tablero sigue actualizándose.
- **R7**: WHILE el documento no haya recibido un gesto explícito en «Activar audio», THE SYSTEM SHALL mantener ambos canales de reproducción inactivos, incluso si hay una modalidad audible guardada, y mostrar el control accesible para activarlos. Al pulsarlo con teclado o puntero intenta habilitar el sonido en ese gesto. Si el navegador deniega el audio, informa que hace falta volver a activarlo y continúa la vista en vivo. Activar el audio no pronuncia un aviso simulado ni reproduce las altas procesadas antes de la activación. [Web Audio API](https://webaudio.github.io/web-audio-api/#allowed-to-start) · [Chrome — política de autoplay](https://developer.chrome.com/blog/autoplay/)
- **R8**: WHEN llegan varias altas elegibles mientras el audio está activo, THE SYSTEM SHALL encolarlas por orden de alta y terminar o cancelar el sonido y la voz de una antes de comenzar la siguiente. Cada alta activa como máximo un ciclo de voz y sonido en esa pestaña. Un error o la ausencia de señal de fin durante 20 s desde el inicio del ciclo libera el turno y permite continuar con el siguiente aviso. Si el fallo indica bloqueo de autoplay, prevalece R7.
- **R9**: WHEN se selecciona una voz, THE SYSTEM SHALL preferir una voz cuyo idioma sea `es-MX`, comparar las etiquetas sin distinguir mayúsculas y actualizar las candidatas si el navegador emite `voiceschanged`. IF Web Speech API no está disponible o no hay una voz permitida por la política de idioma de la pregunta 3, THEN THE SYSTEM SHALL degradar a sonido y un aviso visual «Voz no disponible», manteniendo visible el contenido del anuncio. Si tampoco está habilitado el sonido, se conserva el aviso visual y el motivo que informa R7. La aparición posterior de una voz solo afecta a los ciclos aún no iniciados.
- **R10**: WHEN se emite un aviso, THE SYSTEM SHALL señalar la incidencia mediante un aviso visual con severidad, tipo y dispositivo y un enlace al detalle de #11. La llegada no cambia la selección actual, el filtro ni la ruta. Un fallo de reproducción o del servicio de altas deja operativo el listado y el stream de #11; la vista indica el canal afectado. Los avisos locales no contienen observaciones, notas, identidad de operadores ni estado de sincronización.
- **R11**: WHEN comienza al menos un canal de audio de un aviso, THE SYSTEM SHALL añadir una sola entrada a la bitácora de esa pestaña con UUID/enlace de incidencia, severidad, tipo, dispositivo, hora de emisión en `America/Mexico_City` y los canales efectivamente iniciados. Un canal que falla, se interrumpe o queda indisponible se distingue de uno que termina. Los avisos silenciados, filtrados, bloqueados antes de todo inicio o solo visuales no cuentan como emitidos en la bitácora. Rige el alcance de conservación que se apruebe en la pregunta 4.
- **R12**: WHEN se ejecuta la suite de #13, THE SYSTEM SHALL verificar de forma determinista el orden, el gesto, los cuatro modos, el silencio, los eventos `voiceschanged`/inicio/fin/error, el timeout, la degradación y la deduplicación tras reconexión. Los tests usan un fake de `speechSynthesis`, reloj y sonido controlados y señales SSE simuladas o fixtures locales. El harness ejecuta estas pruebas sin depender de un altavoz, voces instaladas, Tive real o red externa.

## Fuera de alcance

- Creación, deduplicación y normalización de incidencias de #6. #13 observa sus inserciones confirmadas.
- Diseño de permisos, auditoría de administración y exportaciones (#9 y #14), edición del catálogo (#12), y atención, observaciones o resolución de incidencias (#10).
- Sustituir el stream, la lista o el detalle de #11, y analítica de incidencias (#15).
- Reconocimiento de voz, grabación de micrófono, síntesis gestionada por el servidor, notificaciones fuera de la pestaña y coordinación de audio entre pestañas o dispositivos.

## Decisiones tomadas (2026-12-07)

1. **Anuncio de llegada.** La voz menciona que llegó una incidencia nueva y dice su severidad, tipo y dispositivo. Se acompaña de un sonido. La antigüedad del evento del sensor no determina si la incidencia acaba de crearse.
2. **Acceso público.** Sin sesión solo se lee. Todo lo que llega por webhook es público. El selector y la bitácora son locales al navegador. Lo que usa la API de Tive exige sesión y queda fuera de este aviso.
3. **Roles y auditoría.** Monitorista puede cambiar el estado de incidencias o alertas, escribir observaciones, consultar Tive en vivo y exportar a Excel. Admin suma conciliación manual, usuarios y catálogo de severidad. Las acciones administrativas y las exportaciones quedan en `audit_log` de #9.
4. **Observaciones y estados.** Las observaciones se guardan solo en el sistema local y se ven con sesión. El cierre del sensor (`closed_at`) no resuelve la incidencia. El estado de atención y la resolución salen de #10 y sus cambios no se anuncian como altas.
5. **Catálogo y hora visible.** Crítica, Relevante y Ordinaria salen del catálogo resuelto de #12. La bitácora usa `America/Mexico_City`, igual que #11.

## Preguntas para el humano

1. **Modo inicial.** ¿Qué modalidad queda seleccionada cuando no hay preferencia guardada? **Recomendación.** «Críticas y relevantes», con audio inactivo hasta el gesto explícito.
2. **Altas durante una desconexión.** ¿Se anuncia una incidencia nunca vista que ya existía al reconectar? **Recomendación.** Mantener la relectura visual de #11 y usar un nuevo límite de altas al reconectar, sin reproducir el intervalo desconectado. Conservar la deduplicación para incidencias ya procesadas.
3. **Variante de voz.** Cuando no hay una voz `es-MX`, ¿se permite otra voz en español? **Recomendación.** Preferir otra voz `es` disponible, conservando el sonido y aviso visual como alternativa si tampoco existe una voz en español.
4. **Conservación de bitácora.** ¿Deben conservarse avisos emitidos tras recargar el documento y durante cuánto tiempo? **Recomendación.** Mostrar hasta 100 avisos de la pestaña, guardarlos en `sessionStorage` para sobrevivir a la recarga y descartarlos al cerrar la pestaña. Restaurar la bitácora sin repetir su audio.

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__)
