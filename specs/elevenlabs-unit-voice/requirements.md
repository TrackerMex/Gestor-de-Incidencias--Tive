---
feature: "elevenlabs-unit-voice"
status: approved     # draft | approved
tags: [harness, spec]
---

# Requisitos — [[elevenlabs-unit-voice]]

> Feature #27 · issue TIV-27 · prioridad P2. Notación EARS. Los R-ids no cambian después de la aprobación.
> Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]]
> para las reglas de capas. Esta spec se implementa **después de cerrar #25** (decisión 4).

Hoy (#13) el tablero dice «Nueva incidencia <severidad>. <tipo>. Dispositivo <deviceId>.» con la voz del navegador (Web Speech). El sistema descarta el `DeviceName` del webhook: ninguna columna lo guarda y solo queda dentro del JSON crudo (`tive_events_raw.payload` y `alerts.raw`). Con #27, cada incidencia nueva que llega por webhook se anuncia con una voz de ElevenLabs que dice primero la unidad. La frase la compone el servidor. Si ElevenLabs no está disponible, el navegador dice la misma frase. El resto de #13 se conserva. [Avisos #13](../audible-alerts/requirements.md) · [Extras #19](../prototype-extras/requirements.md) · [Webhook — campos de tracker](../../docs/tive/webhook.md#campos-de-tracker-y-shipment) · [Webhook — campos de alert](../../docs/tive/webhook.md#campos-de-alert)

## Decisiones del humano (2026-12-11), vinculantes

1. La «unidad» es el `DeviceName` del tracker en Tive. Llega en cada webhook y hay que guardarlo y exponerlo en el feed de altas.
2. La frase dice primero la unidad y después la severidad y el tipo. Ejemplo: «Unidad 45, incidencia crítica: temperatura alta».
3. La voz se genera con ElevenLabs. Si ElevenLabs falla, tarda demasiado, no tiene saldo o no está configurado, el navegador dice la misma frase con Web Speech.
4. Ahora solo se redacta la spec. Se implementa al cerrar #25.

## Restricciones del leader (2026-12-11)

- La clave de ElevenLabs vive solo en el backend. Las variables nuevas se documentan en `docs/conventions.md` y `.env.example` (R8, R18).
- El tablero de avisos es público. Por eso el endpoint de audio no acepta texto libre: recibe el ID de una incidencia existente y el servidor compone la frase. Tiene además límites de abuso (R6, R7, R11).
- Una frase ya sintetizada no se vuelve a pedir a ElevenLabs (R9).
- ElevenLabs tiene un tiempo límite medible. La bitácora registra cada vez que se usa el respaldo (R10, R13, R14).
- Las pruebas no salen a la red: ElevenLabs se simula detrás de un puerto (R17).
- Se conserva #13 completo y esta spec cita los R-ids que cambian ([§ Cambios](#cambios-a-13-y-a-features-relacionadas), R16).

## Datos que salen del sistema (aviso explícito)

- **A ElevenLabs** solo va el texto de la frase: el nombre de la unidad, la severidad y la etiqueta del tipo. Si falta el nombre, va el **ID del tracker** (R5). No se envían el UUID de la incidencia, coordenadas, envío, observaciones ni datos de operadores o sesión. El servidor por defecto es `https://api.elevenlabs.io`. ElevenLabs guarda el historial de generaciones salvo con `enable_logging=false` (sin retención), que solo está disponible en Enterprise. [Create speech](https://elevenlabs.io/docs/api-reference/text-to-speech/convert)
- **El feed público** `GET /api/dashboard/incident-arrivals` pasará a exponer sin sesión el `DeviceName` (`deviceName`) y la frase (`announcement`) de cada alta. El endpoint de audio, también público, devuelve esa frase hablada. Hoy ese feed ya expone el `deviceId` (pregunta 8).

## Correspondencia con los criterios de aceptación

| Criterio de #27 en `feature_list.json` | Requisitos |
| --- | --- |
| El `DeviceName` del webhook se guarda con la incidencia y llega al feed de altas | R1–R3 |
| Una incidencia nueva de webhook se anuncia con «Unidad <DeviceName>, incidencia <severidad>: <tipo>» generada con ElevenLabs | R4, R6, R12 |
| Sin `DeviceName`, la frase usa un respaldo fijado y nunca inventa una unidad | R5 |
| La clave solo existe en el backend y el endpoint rechaza texto libre | R6–R8, R11 |
| Fallo, tiempo límite, sin saldo o sin configurar → voz del navegador y bitácora | R10, R11, R13, R14 |
| Una frase ya sintetizada no se vuelve a pedir | R9 |
| Se conserva #13 | R12, R15, R16 |
| Pruebas sin red, variables documentadas, lint y typecheck en verde | R17, R18 |

## Cambios a #13 y a features relacionadas

#27 sustituye o amplía estos puntos. Todo lo que no aparece aquí sigue vigente sin cambios (R16).

| Origen | Qué decía | Qué cambia con #27 |
| --- | --- | --- |
| #13 R4 | Frase «Nueva incidencia [severidad]. [tipo de alerta]. Dispositivo [dispositivo]» pronunciada por Web Speech | **Se sustituyen** la frase y la voz principal. La frase es la de R4/R5 y la compone el servidor. La voz principal es ElevenLabs (R12) y Web Speech queda como respaldo con la misma frase (R13). Se mantienen la severidad de #12, «Tipo no disponible» (ahora en minúsculas dentro de la frase) y el reintento sin severidad. |
| #13 R9 | Sin Web Speech o sin voz permitida: sonido y aviso «Voz no disponible» | **Se amplía.** «Voz no disponible» solo aparece si falla ElevenLabs **y** el navegador no tiene voz (R13). Con audio de ElevenLabs, el aviso no se degrada aunque el navegador no tenga voces en español. |
| #13 R10 | El aviso visual muestra severidad, tipo y dispositivo | **Se amplía** con la unidad (R15, pregunta 4). |
| #13 R11 | La entrada de bitácora registra los canales iniciados | **Se amplía** con la fuente de la voz y el motivo del respaldo (R14). |
| #13 R12 | La suite usa un fake de `speechSynthesis`, sonido y reloj | **Se amplía** con un falso de ElevenLabs y de la reproducción del audio (R17). |
| #13 design, «Lectura pública incremental» | Item con `incidentId`, `deviceId`, `alertTypeLabel`, `severity`, simulación y procedencia | **Se amplía** con `deviceName` y `announcement` (R3). |
| #13 «Fuera de alcance» | «síntesis gestionada por el servidor» | **Deja de estar fuera de alcance** para la voz de los avisos (R6–R11). Siguen fuera el reconocimiento de voz, la grabación, las notificaciones fuera de la pestaña y la coordinación entre pestañas. |
| #19 R6 | Selector «Voz del navegador» | Se mantiene. Desde #27 solo decide la voz del **respaldo** (R13). |
| #19 R9 | Si Web Audio falla, se mantiene la locución permitida | Se mantiene. El audio de ElevenLabs se reproduce por Web Audio. Si ese canal falla antes de empezar, el respaldo dice la frase (R13). |
| #19 «Fuera de alcance» | Sin sonidos de archivos ni servicios externos | El **pitido** sigue siendo local (#19 R8). La **voz** pasa a venir de un servicio externo, como excepción explícita de #27. |
| #17 R1 / muro | Sin controles de voz y audio suspendido | Se mantiene. Con el muro suspendido no se piden audios (R16). |

## Términos

- **Nombre de unidad**: el `DeviceName` de Tive guardado con la incidencia (R1, R2). Puede ser nulo.
- **Frase**: el texto del aviso que compone el servidor (R4, R5). La misma frase se usa en el feed, en el audio y en el respaldo.
- **Llamada a ElevenLabs**: una petición `POST /v1/text-to-speech/{voice_id}` del backend.
- **Respaldo**: la frase dicha con Web Speech cuando no hay audio de ElevenLabs.
- **Alta reciente**: una incidencia cuya fila de `incident_audio_arrivals` (#13) tiene `recorded_at` de hace 15 minutos o menos.

## Requisitos funcionales

### Nombre de unidad y feed (API)

- **R1**: WHEN el worker de #6 crea una incidencia a partir de una alerta de webhook, THE SYSTEM SHALL guardar con la incidencia, en la misma sentencia que la crea, el nombre de unidad tomado de `Alert.DeviceName` o, si falta, del `DeviceName` de la raíz del payload. Es la misma precedencia que usa hoy `deviceId`. Un valor que no es string o que queda vacío al recortar espacios cuenta como ausente y se guarda nulo. Si la incidencia se crea a partir de un cierre (#6), se aplica la misma regla. Si la incidencia ya existe sin nombre, lo completa la siguiente fase de la misma alerta que lo traiga. Un nombre ya guardado no se sobrescribe. Se guarda el texto recortado, sin más transformaciones: la normalización para la voz es de R4. [Worker #6](../event-worker/requirements.md) · [Webhook — campos](../../docs/tive/webhook.md#campos-de-alert)
- **R2**: WHEN la conciliación de #7 crea una incidencia a partir de una alerta REST, THE SYSTEM SHALL guardar el `deviceName` de esa alerta con las reglas de R1. La lectura real `docs/payloads/rest/shipment-alerts.json` trae `deviceName` en cada alerta. Las incidencias creadas antes de la migración siguen con el nombre nulo (pregunta 7). [Conciliación #7](../reconciliation/requirements.md) · [Muestras REST](../../docs/payloads/README.md)
- **R3**: WHEN se consulta `GET /api/dashboard/incident-arrivals` con `after`, THE SYSTEM SHALL añadir a cada item dos campos: `deviceName`, que es el string guardado por R1–R2 o `null`, y `announcement`, que es la frase de R4–R5 o `null` mientras la severidad no esté resuelta. No cambian el acceso público, el cursor, la paginación, los códigos de estado ni los demás campos del contrato de #13. Un alta ya trae su nombre la primera vez que aparece en el feed. [Contrato de #13](../audible-alerts/design.md#lectura-pública-incremental)

### Frase

- **R4**: WHEN el servidor compone la frase de una incidencia que tiene severidad resuelta y nombre de unidad, THE SYSTEM SHALL producir exactamente `Unidad <unidad>, incidencia <severidad>: <tipo>`, sin punto final, donde:
  - `<severidad>` es `crítica`, `relevante` u `ordinaria`, resuelta por #12;
  - `<tipo>` es la etiqueta del contrato de #12 sin cambios, o `tipo no disponible` si falta;
  - `<unidad>` es el nombre normalizado para voz: se quitan los caracteres de control y `< > [ ] { }`, se colapsan los espacios seguidos, se recorta y se trunca a 48 caracteres.

  Si el nombre normalizado empieza por la palabra «unidad», sin distinguir mayúsculas, no se repite el prefijo: el nombre «Unidad 45» produce `Unidad 45, incidencia …` (pregunta 10). Ejemplo: `DeviceName` «45», severidad `critica` y etiqueta «Temperatura» producen `Unidad 45, incidencia crítica: Temperatura` (pregunta 9). Sin severidad resuelta la frase es `null` y se aplica el reintento de #13 R4. Una sola función de dominio produce la frase del feed (R3), la del audio (R6) y la del respaldo (R13).
- **R5**: IF la incidencia no tiene nombre de unidad o el nombre queda vacío tras normalizarlo, THEN THE SYSTEM SHALL componer `Dispositivo <deviceId>, incidencia <severidad>: <tipo>`. Usa el `deviceId` de la incidencia, normalizado igual que el nombre. No usa la palabra «Unidad» ni ningún nombre deducido (pregunta 3).

### Audio en el servidor

- **R6**: WHEN un cliente sin sesión pide `GET /api/dashboard/incidents/:id/announcement-audio` para una incidencia elegible según R7, THE SYSTEM SHALL responder `200` con `Content-Type: audio/mpeg`, `Cache-Control: no-store` y el audio de la frase que el servidor compone para esa incidencia con R4–R5. El sintetizador recibe exactamente esa frase. La ruta no admite texto:
  - un `id` que no es UUID devuelve `400` con `code: 'invalid_request'`;
  - cualquier parámetro de consulta, por ejemplo `?text=hola`, también devuelve `400` con `code: 'invalid_request'`;
  - los métodos distintos de `GET` no sintetizan nada (`404` o `405`).

  Ninguna respuesta de error de esta ruta llama a ElevenLabs.
- **R7**: IF la incidencia no existe, THEN THE SYSTEM SHALL responder `404` con `code: 'not_found'`. IF la incidencia existe pero ocurre alguna de estas condiciones, THEN THE SYSTEM SHALL responder `409` con `code: 'not_announceable'`:
  - es una simulación según la regla compartida;
  - procede de conciliación (`origin = 'api'`);
  - su severidad no está resuelta;
  - no tiene alta registrada o su alta no es reciente (más de 15 minutos, pregunta 11).

  En estos casos no llama a ElevenLabs ni consulta la caché de audio.
- **R8**: WHILE `ELEVENLABS_ENABLED` no sea `true` o falte `ELEVENLABS_API_KEY` o `ELEVENLABS_VOICE_ID`, THE SYSTEM SHALL arrancar la API con normalidad y responder `503` con `code: 'tts_not_configured'` a las peticiones elegibles, sin hacer ninguna petición de red. La clave:
  - solo se lee en `apps/api/src/config/config.ts`;
  - nunca aparece en respuestas, cabeceras devueltas, registros ni mensajes de error;
  - nunca aparece en el código ni en el bundle de `apps/web`.

  Un valor numérico fuera de rango o una URL base no permitida detiene el arranque con un error que nombra la variable sin mostrar la clave. `ELEVENLABS_API_BASE_URL` solo admite `https`, o `http` hacia `127.0.0.1` o `localhost` para las pruebas.
- **R9**: WHEN se pide el audio de una frase ya sintetizada con la misma voz, modelo, formato e idioma, THE SYSTEM SHALL servirlo desde la caché en Postgres sin llamar a ElevenLabs. Vale también después de reiniciar la API y para otra incidencia con la misma frase. Si en un mismo proceso llegan a la vez varias peticiones de una frase sin caché, se hace una sola llamada y todas reciben el mismo audio. Solo se guarda una respuesta `200` cuyo cuerpo mide entre 1 byte y 512 KiB. Un fallo no se guarda, y la siguiente petición lo vuelve a intentar salvo que lo impida R11.
- **R10**: IF ElevenLabs no entrega el audio completo en `ELEVENLABS_TIMEOUT_MS` (por defecto 3000 ms, rango 500–3500) contados desde el inicio de la llamada, THEN THE SYSTEM SHALL abortar la llamada y responder `503` con `code: 'tts_timeout'` antes de que pase ese límite más 250 ms. No guarda nada en la caché (pregunta 2).
- **R11**: IF ElevenLabs responde con error o no se le puede llamar, THEN THE SYSTEM SHALL responder `503` con un código fijo y sin reenviar el cuerpo de ElevenLabs:

  | Respuesta de ElevenLabs | `code` |
  | --- | --- |
  | `402`, o `401` con `detail.code` o `detail.status` igual a `quota_exceeded` | `tts_no_credit` |
  | `401`, `403` y cualquier otro `4xx` | `tts_rejected` |
  | `429` | `tts_rate_limited` |
  | `5xx`, error de red o cuerpo de audio no válido | `tts_unavailable` |

  Después de `tts_rejected`, `tts_no_credit` o `tts_rate_limited`, el proceso no llama a ElevenLabs durante 60 s y las peticiones sin caché responden ese mismo código. Además, un proceso hace como máximo `ELEVENLABS_MAX_REQUESTS_PER_HOUR` llamadas (por defecto 120) en cualquier ventana de 60 minutos. Con el cupo agotado responde `tts_rate_limited` sin llamar. Las respuestas desde caché no consumen cupo ni las bloquea la pausa (pregunta 11). [Errores de ElevenLabs](https://elevenlabs.io/docs/eleven-api/resources/errors)

### Tablero (web)

- **R12**: WHEN un alta que #13 y #19 deciden anunciar inicia su ciclo con el audio activado, THE SYSTEM SHALL pedir el audio de esa incidencia (R6) al comenzar el ciclo, en paralelo con el pitido de familia de #19 R8. Al terminar el pitido, lo reproduce con el `AudioContext` que desbloqueó el gesto «Activar audio». El canal `voice` cuenta como iniciado cuando empieza esa reproducción. Se conservan un solo ciclo por alta, la cola FIFO y el perro guardián de 20 s de #13 R8. La espera del audio está acotada por el límite de 4000 ms de R13. Silenciar, suspender el audio en el muro o cancelar el turno aborta la petición y la reproducción, y una respuesta que llega tarde no suena. [#13 R6–R8](../audible-alerts/requirements.md)
- **R13**: IF ocurre alguno de estos casos, THEN THE SYSTEM SHALL decir el `announcement` del feed en ese mismo ciclo con la voz del navegador:
  - la petición de audio responde con un estado distinto de `200`;
  - falla la red;
  - no hay audio decodificado 4000 ms después de iniciar la petición;
  - falla la decodificación o el arranque de la reproducción.

  La voz del navegador se elige con #13 R9 y #19 R6. No se repiten el pitido ni la petición. Si el audio de ElevenLabs ya empezó y falla a mitad, el canal se cierra como error y no se pasa al respaldo, para que no suenen dos voces. «Voz no disponible», junto al pitido y el aviso visual de #13 R9, solo aparece si además el navegador no tiene voz permitida. [#13 R9](../audible-alerts/requirements.md) · [#19 R6](../prototype-extras/requirements.md)
- **R14**: WHEN empieza la voz de un aviso, THE SYSTEM SHALL anotar en su entrada de bitácora (#13 R11) la fuente, «ElevenLabs» o «Voz del navegador». Si se usó el respaldo, anota también un único motivo:

  | Motivo | Caso |
  | --- | --- |
  | «ElevenLabs no configurado» | `tts_not_configured` |
  | «Tiempo agotado» | `tts_timeout`, o el límite de 4000 ms del navegador |
  | «Sin saldo» | `tts_no_credit` |
  | «Rechazado por ElevenLabs» | `tts_rejected` |
  | «Límite de uso» | `tts_rate_limited` |
  | «No disponible para esta incidencia» | `404` o `409` |
  | «Servicio no disponible» | cualquier otro fallo: otros `503`, red, decodificación o reproducción |

  La vista de la bitácora muestra la fuente y el motivo. Las entradas guardadas antes de esta feature se siguen leyendo, sin fuente. Las entradas informativas de #13 R11 y R14 no cambian.
- **R15**: WHEN se emite un aviso, THE SYSTEM SHALL mostrar el nombre de unidad (`deviceName`) en el aviso visual y en la entrada de bitácora, junto a la severidad, el tipo y el dispositivo de #13 R10. Sin nombre, se muestra el dispositivo, como hoy. El enlace al detalle de #11 y la exclusión de observaciones, notas, operadores y sincronización no cambian (pregunta 4). [#13 R10](../audible-alerts/requirements.md)
- **R16**: WHEN se da alguno de estos casos, THE SYSTEM SHALL aplicar sin cambios la política de #13 (R3, R5–R8, R11, R13, R14 y las respuestas 1–7 del humano), de #19 (R6–R9) y de #17 R1, y no pedir el audio de esa alta:
  - el alta es una simulación confirmada;
  - procede de conciliación;
  - llega en el hueco de una reconexión;
  - el modo la filtra;
  - su severidad no está resuelta;
  - el tablero está silenciado, sin el gesto de activación o suspendido en el muro.

  «Probar voz» (#19 R7) sigue usando solo la voz del navegador con su frase fija y no llama al endpoint de audio (pregunta 5).

### Pruebas, configuración y documentación

- **R17**: WHEN se ejecutan los tests unitarios, de integración y e2e, THE SYSTEM SHALL ejercitar ElevenLabs solo de dos formas: con un falso del puerto `SpeechSynthesizer`, o con un servidor simulado en `127.0.0.1` al que apunta `ELEVENLABS_API_BASE_URL`. Ninguna prueba sale a la red. Los helpers que arrancan la API en integración y e2e fuerzan `ELEVENLABS_ENABLED=false`, aunque el `.env` de la raíz tenga ElevenLabs configurado. La única excepción es una prueba que pase su propio servidor simulado. La suite cubre:
  - acierto y fallo de caché;
  - el tiempo límite;
  - cada código de R11;
  - la pausa y el cupo;
  - el rechazo de texto libre;
  - cada motivo de R14;
  - la conservación de R16.
- **R18**: WHEN se cierra la feature, THE SYSTEM SHALL:
  - registrar cada variable nueva en `CONFIG_ENV_VARS`;
  - documentarla en la tabla «Variables de entorno» de `docs/conventions.md` como «#27 elevenlabs-unit-voice»;
  - documentarla en `.env.example` con valores de ejemplo que dejen ElevenLabs desactivado (`ELEVENLABS_ENABLED=false`);
  - dejar en verde lint, formato y typecheck.

  Un test comprueba que las variables están en ambos documentos.

## Fuera de alcance

- Mostrar la unidad en la lista, el detalle, Histórico, el muro, la exportación a Excel o Analítica. El nombre solo llega al feed de altas y a los avisos.
- Recargar nombres de incidencias anteriores (pregunta 7) y consultar `GET /Devices` para completar nombres.
- Seguir los renombres de una unidad en Tive. Se conserva el primer nombre conocido (R1).
- Elegir voces o modelos de ElevenLabs desde la interfaz. Voz y modelo se configuran por entorno.
- «Probar voz» con ElevenLabs (pregunta 5).
- Streaming o WebSocket de ElevenLabs, diccionarios de pronunciación, etiquetas SSML o de audio y normalización de números en el servidor.
- El modo sin retención de ElevenLabs (`enable_logging=false`), que es solo Enterprise.
- Limitar el abuso por IP, compartir cupo, pausa o `single-flight` entre varias instancias de la API, y purgar la caché de audio.
- Anunciar cambios de estado, cierres, simulaciones, recuperadas o altas de un hueco. Todo eso sigue como en #13.
- Detallar el tipo como «alta» o «baja» (por ejemplo «temperatura alta»). El tipo es la etiqueta del catálogo de #12 (pregunta 9).

## Preguntas para el humano

1. **Voz y modelo de ElevenLabs.** El `voice_id` lo elige el humano en su cuenta (`GET /v2/voices`). Los modelos con español son:
   - `eleven_flash_v2_5`: ~100 ms de latencia del modelo y la mitad de precio por carácter.
   - `eleven_multilingual_v2`: lee mejor los números, pero cuesta el doble y tarda más.
   - `eleven_v4_turbo`: ~100 ms y más expresivo.

   En Flash v2.5, la normalización de números (`apply_text_normalization: "on"`) solo está disponible en Enterprise. Un nombre como «45» se lee bien, pero un código largo como «TRK-000123» puede leerse raro.

   *Recomendación:* `ELEVENLABS_MODEL_ID=eleven_flash_v2_5` con `language_code: "es"` y una voz en español latinoamericano. Si se oyen mal los nombres con números, se cambia el modelo a `eleven_multilingual_v2` por entorno, sin tocar código. [Modelos](https://elevenlabs.io/docs/models) · [Voces](https://elevenlabs.io/docs/api-reference/voices/search) · [Changelog 2024-10-20](https://elevenlabs.io/docs/changelog/2024/10/20)
2. **Tiempo límite.** *Recomendación:* 3000 ms para la llamada del servidor a ElevenLabs (`ELEVENLABS_TIMEOUT_MS`, rango 500–3500) y 4000 ms fijos en el navegador, desde que pide el audio hasta tenerlo decodificado. La petición empieza junto al pitido, así que la espera añadida tras el pitido suele ser menor de 3 s. El rango máximo de 3500 ms garantiza que el servidor responda antes de que el navegador se rinda, y así la bitácora registra el motivo real.
3. **Respaldo cuando falta `DeviceName`.** *Recomendación:* `Dispositivo <deviceId>, incidencia <severidad>: <tipo>`, también sintetizado con ElevenLabs para que la voz sea la misma. Implica que en ese caso **el ID del tracker también se envía a ElevenLabs**. Otra opción: sin nombre, usar directamente la voz del navegador y no enviar nada fuera.
4. **¿Se ve la unidad en el aviso visual y en la bitácora?** *Recomendación:* sí, junto a severidad, tipo y dispositivo (R15). Así el operador ve lo mismo que oye. Mostrarla en la lista, el detalle o el muro queda fuera de alcance y sería otra feature.
5. **¿«Probar voz» usa ElevenLabs?** *Recomendación:* no. Sigue con la voz del navegador (#19 R7), sin créditos ni red. Probar ElevenLabs necesitaría otra ruta con frase fija y otro botón, porque el selector de #19 es «Voz del navegador».
6. **Coste estimado por aviso y plan.** La frase del ejemplo, «Unidad 45, incidencia crítica: Temperatura», tiene 42 caracteres. Con Flash/Turbo a precio de lista ($0.04 por 1,000 caracteres) sale a unos **$0.0017 por frase nueva**; con Multilingual o v4, a unos $0.0034. Una frase repetida cuesta 0 gracias a la caché. Como la severidad depende del tipo, el total de frases distintas está acotado por unidades × tipos: 100 unidades × 10 tipos ≈ 1,000 frases ≈ 42,000 caracteres, que se pagan una sola vez.

   *Recomendación:* plan Starter o superior. El plan Free no incluye licencia comercial y no permite usar voces de la Voice Library por API. Starter incluye 150,000 caracteres Flash al mes. [Precios API](https://elevenlabs.io/pricing/api) · [Planes](https://elevenlabs.io/pricing)
7. **Incidencias anteriores sin `DeviceName`.** El JSON crudo se conserva en `alerts.raw`, así que se podrían rellenar con una migración sin red. Pero esas incidencias nunca se anuncian: son anteriores a la línea base del tablero. *Recomendación:* no rellenarlas en #27. Quedan con nombre nulo, y la feature que muestre la unidad en la lista o el detalle hará la recarga desde `alerts.raw`.
8. **Exposición del nombre.** El `DeviceName` lo configura la cuenta en Tive y podría contener nombres de clientes, rutas o placas. Con #27 queda público en el feed y en el audio, y se envía a ElevenLabs, que lo guarda en su historial. *Recomendación:* confirmar que es aceptable. Si no lo es, la alternativa es no aprobar #27 hasta acordar una convención de nombres en Tive.
9. **Etiqueta del tipo.** El ejemplo dice «temperatura alta», pero el catálogo de #12 tiene «Temperatura»: el sistema no guarda si es alta o baja. *Recomendación:* usar la etiqueta del catálogo tal cual. Quien administra el catálogo puede ajustarla, por ejemplo cambiar «Impacto/shock» para que se lea mejor. Distinguir alta y baja sería otra feature.
10. **Nombres que ya empiezan por «Unidad».** *Recomendación:* no repetir el prefijo (R4). Así se evita «Unidad Unidad 45».
11. **Límites de abuso.** *Recomendación:* ventana de alta reciente de 15 minutos, cupo de 120 llamadas por hora y proceso (`ELEVENLABS_MAX_REQUESTS_PER_HOUR`) y 60 s de pausa tras un rechazo, falta de saldo o límite. Como el endpoint solo sintetiza altas recientes que el tablero va a pedir de todas formas, un tercero como mucho adelanta llamadas que ya se iban a hacer. El cupo protege el saldo si hay un pico. Si el volumen real supera 120 incidencias nuevas por hora, hay que subir el cupo. Por encima del cupo se usa el respaldo.

**Respuesta del humano (2026-12-11):** «Carlos Garza (HS7W0ly7cmPolP5WMyz9) Flash, acepto las recomendaciones» y «si, apruebo la spec #27». Se aceptan las once recomendaciones tal como están redactadas, incluida la pregunta 8 (el `DeviceName` queda público en el feed y en el audio y se envía a ElevenLabs). Para la pregunta 1 se fijan `ELEVENLABS_VOICE_ID=HS7W0ly7cmPolP5WMyz9` (Carlos Garza, Mexican Narrator, es-MX, voz de la Voice Library) y `ELEVENLABS_MODEL_ID=eleven_flash_v2_5`. El humano eligió la voz tras escuchar seis muestras de la frase «Unidad 45, incidencia crítica: Temperatura.» (tres voces × Flash v2.5 y Multilingual v2), generadas con el MCP de ElevenLabs en su cuenta. A precio de lista la frase costó 21.5 créditos con Flash y 43 con Multilingual, lo que confirma la estimación de la pregunta 6. Sobre la pregunta 6: la cuenta tiene el plan Creator (300,000 créditos al mes), que cumple el requisito de Starter o superior.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-11) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
