---
feature: "elevenlabs-unit-voice"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[elevenlabs-unit-voice]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden. Los tests nombran el R-id
> con el número de la feature (`R1 (#27): …`). Ver [[design]] para las decisiones
> de cada requisito.
>
> **Precondición:** #25 cerrada y spec aprobada por el humano, con las respuestas a las preguntas 1–11 incorporadas.
>
> Orden sugerido:
> 1. R1–R3: nombre de unidad y feed.
> 2. R4–R5: frase.
> 3. R8: configuración.
> 4. R6, R7, R9–R11: servidor de audio.
> 5. R12–R15: tablero.
> 6. R16: conservación.
> 7. R17–R18: guardas y documentación.
>
> Ninguna prueba sale a la red. ElevenLabs siempre es un falso del puerto o un servidor simulado en `127.0.0.1`.

## R1 — `DeviceName` del webhook guardado con la incidencia

- [ ] (1) Escribir los tests que fallan para R1:
  - `normalize.test.ts`: `Alert.DeviceName` tiene precedencia sobre la raíz; vacío, espacios o no string dan `null`; el valor se recorta.
  - `process-event.integration.test.ts`: la incidencia creada por apertura o por cierre lleva `device_name`; una incidencia sin nombre lo completa con la fase siguiente; un nombre guardado no se sobrescribe.
- [ ] (2) Implementación mínima:
  - migración generada con `incidents.device_name`;
  - `NormalizedAlert.deviceName`;
  - `AlertLifecycleIdentity.deviceName`;
  - `IncidentRecords.create` y `fillDeviceName`;
  - `createIncidentLifecycle`.
- [ ] (3) Refactor con los tests en verde.

## R2 — `deviceName` de la alerta REST en la conciliación

- [ ] (1) Escribir los tests que fallan para R2:
  - `http-tive-api-client.test.ts`: `TiveAlert.deviceName` sale de `docs/payloads/rest/shipment-alerts.json`.
  - `reconciliation-rest-mapper.test.ts`: `mapShipmentAlert` copia el nombre.
  - `run-reconciliation-round.integration.test.ts`: la incidencia de origen `api` lleva `device_name`.
- [ ] (2) Implementación mínima en `tive-types.ts`, `mapAlert` y `mapShipmentAlert`.
- [ ] (3) Refactor con los tests en verde.

## R3 — `deviceName` y `announcement` en el feed de altas

- [ ] (1) Escribir el test que falla para R3 en `incident-arrivals.integration.test.ts`. La primera página tras crear la incidencia trae `deviceName` y `announcement`, con `null` y `null` cuando faltan nombre y severidad. Los demás campos, el cursor y los códigos no cambian.
- [ ] (2) Implementación mínima en `IncidentArrival` de la API y la web y en `listArrivals`.
- [ ] (3) Refactor con los tests en verde. Extraer en `drizzle-dashboard-repository.ts` la construcción de items, que reutiliza R7.

## R4 — frase «Unidad <unidad>, incidencia <severidad>: <tipo>»

- [ ] (1) Escribir el test de tabla que falla para R4 en `voice-announcements/domain/unit-announcement.test.ts`. Casos:
  - las tres severidades;
  - tipo nulo, que da «tipo no disponible»;
  - etiqueta sin cambios;
  - limpieza de control y `< > [ ] { }`;
  - espacios colapsados;
  - truncado a 48;
  - prefijo «Unidad» no duplicado: «Unidad-45» sí cuenta como prefijo y «Unidades norte» no;
  - sin severidad da `null`;
  - el ejemplo «Unidad 45, incidencia crítica: Temperatura».

  En la web, `audio-policy.test.ts` comprueba que el anuncio usa `arrival.announcement`.
- [ ] (2) Implementación mínima de `normalizeSpokenName` y `composeUnitAnnouncement`. El feed los usa, y `decideArrival` toma la frase del feed.
- [ ] (3) Refactor con los tests en verde. Retirar la composición de frase del cliente (`announcement.ts`) y adaptar `announcement.test.ts`.

## R5 — respaldo «Dispositivo <deviceId>» sin nombre

- [ ] (1) Escribir el test que falla para R5 en `unit-announcement.test.ts`. Un nombre nulo, o vacío tras normalizar, da «Dispositivo <deviceId>, incidencia …» y la frase nunca contiene «Unidad».
- [ ] (2) Implementación mínima en `composeUnitAnnouncement`.
- [ ] (3) Refactor con los tests en verde.

## R6 — endpoint público de audio sin texto libre

- [ ] (1) Escribir los tests que fallan para R6:
  - `voice-announcements.routes.test.ts` con falsos: `200 audio/mpeg` y `no-store`; el sintetizador recibe exactamente la frase del servidor; `400` con id que no es UUID y con `?text=hola`; `POST` sin sintetizar; el falso no se llama en ningún error.
  - `voice-announcements.integration.test.ts`: la misma ruta montada en la app real.
- [ ] (2) Implementación mínima:
  - caso de uso `GetAnnouncementAudio`;
  - rutas;
  - montaje en `app.ts` y cableado en `main.ts`.
- [ ] (3) Refactor con los tests en verde.

## R7 — elegibilidad: existe, no simulada, no `api`, con severidad y alta reciente

- [ ] (1) Escribir los tests que fallan para R7:
  - `announcement-eligibility.test.ts`, con reloj falso: límites de 15 min, simulación, origen `api`, severidad nula y sin fila de alta.
  - Integración: `404` y `409 not_announceable`, sin llamadas al falso ni lecturas de la caché.
- [ ] (2) Implementación mínima de la regla, de `findArrival` y del adaptador `dashboard-announcement-source.ts`.
- [ ] (3) Refactor con los tests en verde.

## R8 — configuración y secreto solo en el backend

- [ ] (1) Escribir los tests que fallan para R8:
  - `elevenlabs-config.test.ts`: valores por defecto, rangos, URL base (`https` o loopback) y mensajes de error que no contienen la clave.
  - Integración: `503 tts_not_configured` con `ENABLED=false` o sin clave o voz; la API arranca y no hace red.
  - `tests/` (raíz): `apps/web/src` no menciona `ELEVENLABS_` ni `xi-api-key`.
  - Adaptador: los errores no incluyen la clave.
- [ ] (2) Implementación mínima de `loadElevenLabsConfig`, el sintetizador «no configurado» y `CONFIG_ENV_VARS`.
- [ ] (3) Refactor con los tests en verde.

## R9 — caché de audio en Postgres y single-flight

- [ ] (1) Escribir los tests que fallan para R9:
  - `get-announcement-audio.use-case.test.ts`: la segunda petición no llama al falso; dos incidencias con la misma frase comparten la entrada; peticiones simultáneas hacen una sola llamada; un fallo no se guarda; un cuerpo de más de 512 KiB o vacío no se guarda.
  - `drizzle-announcement-audio-cache.integration.test.ts`: la entrada sobrevive a una nueva instancia de la app y la clave cambia con la voz o el modelo.
- [ ] (2) Implementación mínima de la tabla en la migración, el adaptador Drizzle, la clave SHA-256 y el `Map` de vuelo único.
- [ ] (3) Refactor con los tests en verde.

## R10 — tiempo límite del servidor

- [ ] (1) Escribir los tests que fallan para R10:
  - `elevenlabs-speech-synthesizer.test.ts`: un `fetch` falso que no termina se aborta en `ELEVENLABS_TIMEOUT_MS` y da `tts_timeout`; también un cuerpo lento.
  - Integración con el servidor simulado retrasado y `ELEVENLABS_TIMEOUT_MS=500`: la respuesta `503 tts_timeout` llega en menos de 750 ms y no queda nada en caché.
- [ ] (2) Implementación mínima con `AbortController` sobre la petición y la lectura del cuerpo.
- [ ] (3) Refactor con los tests en verde.

## R11 — mapeo de errores, pausa de 60 s y cupo por hora

- [ ] (1) Escribir los tests que fallan para R11:
  - Adaptador, tabla de casos: `401` (y con `quota_exceeded`), `402`, `403`, `400`/`404`/`422`, `429`, `500`/`503`, red, `200` con JSON y la petición exacta (ruta, `xi-api-key`, `output_format`, `model_id` y `language_code`, que se omite en `multilingual_v2`).
  - `synthesis-guard.test.ts` con reloj falso: pausa de 60 s, cupo deslizante y aciertos de caché que no cuentan ni se bloquean.
  - El `503` nunca lleva el cuerpo de ElevenLabs.
- [ ] (2) Implementación mínima del mapeo y de `synthesis-guard`.
- [ ] (3) Refactor con los tests en verde.

## R12 — ciclo con audio de ElevenLabs en paralelo al pitido

- [ ] (1) Escribir los tests que fallan para R12:
  - `audio-engine.test.ts`, con `CloudVoiceAdapter` y reloj falsos: `prepare` antes del pitido; reproducción tras el pitido; `voice` cuenta al empezar la reproducción; un ciclo por alta; silencio o `clear()` cancelan `prep` y la reproducción; una respuesta tardía no suena.
  - `cloud-voice.test.ts`: decodificación por el `AudioContext` compartido y `stop()` al cancelar.
  - e2e: el audio del servidor simulado se reproduce.
- [ ] (2) Implementación mínima del puerto en `AudioEngine`, de `cloud-voice.ts` y de la exportación del contexto en `web-beep.ts`.
- [ ] (3) Refactor con los tests en verde.

## R13 — respaldo con la voz del navegador

- [ ] (1) Escribir los tests que fallan para R13:
  - `audio-engine.test.ts`: estado distinto de `200`, red, límite de 4000 ms con reloj falso, fallo de decodificación y fallo de arranque llevan a Web Speech con la misma frase, sin segundo pitido ni segunda petición; un fallo a mitad de reproducción no pasa al respaldo; «Voz no disponible» solo sin audio y sin voz del navegador.
  - e2e: el servidor simulado responde `402` y el `speechSynthesis` falso dice la frase.
- [ ] (2) Implementación mínima en `runCycle` y en el adaptador.
- [ ] (3) Refactor con los tests en verde.

## R14 — fuente y motivo en la bitácora

- [ ] (1) Escribir los tests que fallan para R14:
  - `audio-log.test.ts`: campos nuevos, lectura de entradas antiguas e informativas sin cambios.
  - `cloud-voice.test.ts`: tabla de mapeo de cada respuesta o evento a su motivo.
  - e2e: la vista muestra «Voz: ElevenLabs» y «Voz del navegador · respaldo: Sin saldo».
- [ ] (2) Implementación mínima en `audio-log.ts`, `audio-board.svelte.ts` y `AudioLogView.svelte`.
- [ ] (3) Refactor con los tests en verde.

## R15 — unidad visible en el aviso y la bitácora

- [ ] (1) Escribir el test que falla para R15. En e2e, el aviso y la entrada muestran la unidad junto a severidad, tipo y dispositivo; sin nombre, solo el dispositivo; el enlace al detalle se mantiene.
- [ ] (2) Implementación mínima en `BoardNotice`, `AudioNotice.svelte` y `AudioLogView.svelte`.
- [ ] (3) Refactor con los tests en verde.

## R16 — conservación de #13, #19 y #17 sin pedir audio

- [ ] (1) Escribir los tests que fallan para R16:
  - `audio-engine.test.ts` y `audio-board`: sin gesto, silenciado, suspendido o filtrado por modo no llaman a `prepare`.
  - e2e: simulación, recuperada, alta en hueco, muro y «Probar voz» no hacen ninguna petición a `/announcement-audio` (contador del servidor simulado y `page.on('request')`).
  - Las suites de `audible-alerts.spec.ts` y `prototype-extras-console.spec.ts` siguen en verde con la frase nueva.
- [ ] (2) Implementación mínima de lo que falte en el cableado.
- [ ] (3) Refactor con los tests en verde.

## R17 — pruebas sin red

- [ ] (1) Escribir los tests que fallan para R17:
  - un test de los helpers (`helpers/servers.ts` y los de integración) que comprueba que fuerzan `ELEVENLABS_ENABLED=false` aunque el `.env` lo active, salvo con la opción del servidor simulado;
  - el servidor simulado solo escucha en `127.0.0.1`.
- [ ] (2) Implementación mínima de los helpers y del servidor simulado reutilizable, con un MP3 de prueba pequeño versionado.
- [ ] (3) Refactor con los tests en verde.

## R18 — variables documentadas y calidad

- [ ] (1) Escribir el test que falla para R18. `config.test.ts` ya exige `.env.example`. Hay que añadir la comprobación de que cada `ELEVENLABS_*` aparece en la tabla de `docs/conventions.md`.
- [ ] (2) Implementación mínima:
  - siete filas en `docs/conventions.md` («#27 elevenlabs-unit-voice»);
  - bloque comentado en `.env.example` con `ELEVENLABS_ENABLED=false`.
- [ ] (3) Refactor con los tests en verde. Ejecutar `pnpm fmt:check`, lint, typecheck y `graphify update .`.
