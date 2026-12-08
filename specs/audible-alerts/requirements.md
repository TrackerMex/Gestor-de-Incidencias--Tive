---
feature: "audible-alerts"
status: approved
tags: [harness, spec]
---

# Requisitos — [[audible-alerts]]

> Feature #13 · issue TIV-13 · prioridad P2. R-ids inmutables tras la aprobación.
> Ver [[design]] para el contrato incremental, el adaptador de audio y las pruebas.

El tablero de #11 puede sonar y leer en voz alta la severidad, el tipo de alerta y el dispositivo cuando llega una incidencia nueva. Funciona sin sesión tras activar el audio con un gesto. #6 crea y deduplica incidencias, #12 proporciona la severidad y #10 registra la atención y la resolución. Cambiar el estado de una incidencia existente, recibir el cierre de su sensor o editar su severidad son cambios a la incidencia ya registrada. La maqueta ubica el selector de voz en la cabecera. [Maqueta](../../docs/design/maqueta.md#composición-de-la-consola-maindchtml) · [Worker #6](../event-worker/requirements.md#incidencias) · [Tablero #11](../web-dashboard/requirements.md) · [Catálogo #12](../alert-catalog/requirements.md) · [Estado #10](../alert-status-sync/requirements.md)

| Criterio de aceptación de #13 | Requisitos |
| --- | --- |
| Una incidencia nueva se anuncia por voz y sonido sin recargar | R1–R4, R7–R10, R12–R14 |
| Se puede silenciar y la preferencia se recuerda | R5–R6 |
| La bitácora lista los avisos emitidos | R11, R14 |

## Requisitos

- **R1**: WHEN un visitante abre el tablero sin sesión, THE SYSTEM SHALL ofrecer el selector, la activación de audio y la bitácora, y consumir las altas mediante el SSE público de #11 y una lectura local pública. La acción de activar, seleccionar una modalidad o escuchar una incidencia no llama a la API de Tive, no muta la incidencia ni exige autenticación. [Tablero #11 — Enmienda](../web-dashboard/requirements.md#enmienda-2026-12-07) · [Tive — Autenticación](../../docs/tive/api.md#autenticación-y-cuenta)
- **R2**: WHEN una transacción confirma la creación de una incidencia, THE SYSTEM SHALL registrar exactamente una alta consultable por UUID local en un cursor incremental independiente de la fecha del sensor, el estado, el filtro y la paginación de la lista. El SSE existente conserva los eventos `ready` e `invalidate` sin datos. Una transacción revertida, un cierre o cambio de estado que actualice una fila existente, una apertura tardía que solo corrija la fecha, cambios de catálogo o nuevas lecturas no generan un alta nueva. Si un cierre recibido primero crea una incidencia según #6, esa creación cuenta una sola vez. [Tablero #11 — SSE](../web-dashboard/requirements.md#vistas-y-actualización-en-vivo) · [Worker #6 — Incidencias](../event-worker/requirements.md#incidencias) · [Tive — Entrega y orden](../../docs/tive/webhook.md#entrega-orden-y-reintentos)
- **R3**: WHEN el tablero recibe `ready` por primera vez, THE SYSTEM SHALL establecer una línea base de altas sin anunciar el histórico. Tras `invalidate`, consulta las páginas incrementales en orden y deduplica por UUID antes de encolar. Si se repiten señales, cambia la vista o filtro, llega una respuesta repetida o el SSE reconecta, una incidencia ya procesada no crea otro aviso. La recepción de una nueva señal mientras hay una consulta en curso deja una lectura posterior pendiente. Si una página falla, conserva el cursor de la última página procesada. La política para altas aún no vistas durante una desconexión queda en la pregunta 2.
- **R4**: WHEN una incidencia elegible inicia reproducción con audio habilitado y una voz compatible, THE SYSTEM SHALL emitir un sonido breve y pronunciar «Nueva incidencia [severidad]. [tipo de alerta]. Dispositivo [dispositivo]» por Web Speech API, solicitando `es-MX`. Obtiene la severidad exclusivamente del resolvedor del catálogo de #12 y la etiqueta del tipo de su contrato público. #13 no lee ni interpreta campos de severidad de Tive. El identificador de dispositivo procede de la incidencia pública. La política de #12 para tipos desconocidos se aplica en su resolvedor. Si el tipo falta, usa «Tipo no disponible»; si la severidad todavía no se pudo obtener, no inventa un valor y reintenta la lectura conforme al diseño antes de clasificar el alta. [Catálogo #12 — R3 a R5](../alert-catalog/requirements.md) · [Web Speech API](https://webaudio.github.io/web-speech-api/)
- **R5**: WHEN el operador selecciona un modo de voz, THE SYSTEM SHALL guardar la preferencia en el navegador y restaurarla al recargar. «Críticas y relevantes» incluye `critica` y `relevante`; «Solo críticas» incluye `critica`; «Todas» incluye también `ordinaria`; «Silenciada» suprime sonido y voz. Si no hay una preferencia válida, aplica el modo que apruebe el humano en la pregunta 1. Si falla el almacenamiento, el selector sigue operando durante la visita.
- **R6**: IF el operador selecciona «Silenciada», THEN THE SYSTEM SHALL cancelar la reproducción de #13 en curso, vaciar sus avisos pendientes y seguir avanzando la detección de altas sin encolarlas. Al salir de este modo, solo evalúa altas nuevas a partir de ese momento. Para otros cambios de modo, verifica la elegibilidad de los avisos pendientes antes de iniciar cada uno. El silencio afecta al audio, y el tablero sigue actualizándose.
- **R7**: WHILE el documento no haya recibido un gesto explícito en «Activar audio», THE SYSTEM SHALL mantener ambos canales de reproducción inactivos, incluso si hay una modalidad audible guardada, y mostrar el control accesible para activarlos. Al pulsarlo con teclado o puntero intenta habilitar el sonido en ese gesto. Si el navegador deniega el audio, informa que hace falta volver a activarlo y continúa la vista en vivo. Activar el audio no pronuncia un aviso simulado ni reproduce las altas procesadas antes de la activación. [Web Audio API](https://webaudio.github.io/web-audio-api/#allowed-to-start) · [Chrome — política de autoplay](https://developer.chrome.com/blog/autoplay/)
- **R8**: WHEN llegan varias altas elegibles mientras el audio está activo, THE SYSTEM SHALL encolarlas por orden de alta y terminar o cancelar el sonido y la voz de una antes de comenzar la siguiente. Cada alta activa como máximo un ciclo de voz y sonido en esa pestaña. Un error o la ausencia de señal de fin durante 20 s desde el inicio del ciclo libera el turno y permite continuar con el siguiente aviso. Si el fallo indica bloqueo de autoplay, prevalece R7.
- **R9**: WHEN se selecciona una voz, THE SYSTEM SHALL preferir una voz cuyo idioma sea `es-MX`, comparar las etiquetas sin distinguir mayúsculas y actualizar las candidatas si el navegador emite `voiceschanged`. IF Web Speech API no está disponible o no hay una voz permitida por la política de idioma de la pregunta 3, THEN THE SYSTEM SHALL degradar a sonido y un aviso visual «Voz no disponible», manteniendo visible el contenido del anuncio. Si tampoco está habilitado el sonido, se conserva el aviso visual y el motivo que informa R7. La aparición posterior de una voz solo afecta a los ciclos aún no iniciados.
- **R10**: WHEN se emite un aviso, THE SYSTEM SHALL señalar la incidencia mediante un aviso visual con severidad, tipo y dispositivo y un enlace al detalle de #11. La llegada no cambia la selección actual, el filtro ni la ruta. Un fallo de reproducción o del servicio de altas deja operativo el listado y el stream de #11; la vista indica el canal afectado. Los avisos locales no contienen observaciones, notas, identidad de operadores ni estado de sincronización.
- **R11**: WHEN comienza al menos un canal de audio de un aviso, THE SYSTEM SHALL añadir una sola entrada a la bitácora de esa pestaña con UUID/enlace de incidencia, severidad, tipo, dispositivo, hora de emisión en `America/Mexico_City` y los canales efectivamente iniciados. Un canal que falla, se interrumpe o queda indisponible se distingue de uno que termina. Los avisos silenciados, filtrados, bloqueados antes de todo inicio o solo visuales no cuentan como emitidos en la bitácora. Una entrada informativa de recuperación de R14 se identifica como «Recuperada por conciliación · sin audio» y no cuenta como aviso emitido. Rige el alcance de conservación que se apruebe en la pregunta 4.
- **R12**: WHEN se ejecuta la suite de #13, THE SYSTEM SHALL verificar de forma determinista el orden, el gesto, los cuatro modos, el silencio, los eventos `voiceschanged`/inicio/fin/error, el timeout, la degradación y la deduplicación tras reconexión. Los tests usan un fake de `speechSynthesis`, reloj y sonido controlados y señales SSE simuladas o fixtures locales. El harness ejecuta estas pruebas sin depender de un altavoz, voces instaladas, Tive real o red externa.
- **R13**: WHEN el clasificador compartido con #14 y #15 identifica una simulación, THE SYSTEM SHALL distinguir esa alta de una incidencia real y aplicar la política de aviso que se apruebe en la pregunta 5. Ningún mensaje de voz de una simulación confirmada puede presentarla como real. Mientras #4 no confirme una marca fiable, los datos sin clasificación concluyente se mantienen como indeterminados y no se excluyen como simulación ni se etiquetan como tales.
- **R14**: WHEN #7 crea una incidencia a partir de una alerta recuperada y la procedencia de su creación está confirmada, THE SYSTEM SHALL distinguirla de una llegada por webhook antes de clasificar el audio. Aplica la política de retraso que se apruebe en la pregunta 6. Si esa política omite un aviso por retraso, registra una entrada informativa local, con UUID, tipo, severidad, dispositivo y hora de México, sin marcar que se emitió audio. Una alerta recuperada que solo completa una incidencia existente sigue sin generar otra alta.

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
5. **Catálogo y hora visible.** Crítica, Relevante y Ordinaria salen exclusivamente del catálogo resuelto de #12. La bitácora usa `America/Mexico_City`, igual que #11.

## Respuestas del humano (2026-12-07)

> El humano aprobó la spec y aceptó todas las recomendaciones. Estas respuestas son vinculantes y prevalecen sobre cualquier redacción anterior de esta spec.

1. Modo inicial: «Todas». El audio sigue inactivo hasta que se pulsa «Activar audio».
2. Altas durante una desconexión: no se anuncian por voz ni con sonido. Se ven en la lista (relectura de #11) y quedan en la bitácora, y se procesan igual para no repetirlas después.
3. Voz: se prefiere `es-MX`; si no existe, otra voz `es`. Si no hay ninguna voz en español, suenan solo el pitido y el aviso en pantalla.
4. Bitácora: hasta 100 entradas en `sessionStorage`. Sobrevive a la recarga sin repetir el audio y se borra al cerrar la pestaña.
5. Simulaciones: sin voz ni sonido; se ven en el tablero. Se reconocen con la regla única de abajo.
6. Recuperadas por conciliación (#7, `source = 'api'`): sin audio. Se ven en la lista y en la bitácora como «Recuperada por conciliación · sin audio».
7. **Regla única de simulación (compartida por #8, #13, #14 y #15).** Vive en un solo módulo: una función de dominio y una expresión SQL equivalente, con un test que compruebe que dan lo mismo. La crea la primera de #13, #14 o #15 que se implemente y las demás la reutilizan. Hasta que #4 confirme el campo real, una alerta es simulación solo si `raw.IsSimulation` es `true`. En cualquier otro caso (falso, ausente o indeterminado) se trata como real: se muestra, se cuenta y suena. Cuando #4 lo confirme, se cambia solo en ese módulo.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-07)
