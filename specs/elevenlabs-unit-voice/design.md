---
feature: "elevenlabs-unit-voice"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[elevenlabs-unit-voice]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Se implementa después de cerrar #25. Los números de migración se asignan al implementar: se usa el siguiente libre.

## Flujo completo

```
Tive webhook ──► #3 ingesta ──► tive_events_raw ──► #6 worker
                                                    normalizeAlert(): deviceName = Alert.DeviceName ?? DeviceName   (R1)
                                                    IncidentLifecycle.openFromAlert/closeFromAlert({..., deviceName})
                                                    INSERT incidents(..., device_name)  ──► trigger #13 ──► incident_audio_arrivals
                                                                                         └─► pg_notify #11 ──► SSE invalidate
Tablero (público) ── GET /api/dashboard/incident-arrivals?after=… ──► items + deviceName + announcement      (R3, R4, R5)
   ArrivalConsumer ─► decideArrival (#13, sin cambios) ─► AudioEngine.enqueue
   ciclo: ┌─ GET /api/dashboard/incidents/:id/announcement-audio ─┐  (en paralelo)                         (R12)
          └─ pitido de familia (#19 R8) ─────────────────────────┘
          audio 200 y decodificado ≤ 4000 ms ─► reproducción por AudioContext ─► bitácora «ElevenLabs»       (R12, R14)
          en otro caso ─► Web Speech con `announcement` ─► bitácora «Voz del navegador · <motivo>»           (R13, R14)
Servidor de audio: elegibilidad ─► caché Postgres ─► single-flight ─► pausa/cupo ─► ElevenLabs (timeout) ─► guardar   (R6–R11)
```

## Decisiones técnicas

### 1. Nombre de unidad: columna `incidents.device_name` (R1, R2, R3)

- **Esquema.** `incidents.device_name text NULL`. Migración Drizzle generada con `drizzle-kit generate` (no SQL a mano) y sin recarga de datos (pregunta 7). El trigger de altas de `0011_audio-arrivals.sql` no cambia. El nombre va en el mismo `INSERT` que crea la incidencia, así que la primera lectura del feed tras el `pg_notify` ya lo trae.
- **Extracción.** `NormalizedAlert.deviceName: string | null` en `processing/domain/normalize.ts`: `textOf(Alert.DeviceName) ?? textOf(DeviceName)`, recortado, con vacío como `null`. Es la misma precedencia que `deviceId` (alerta primero, raíz después). Para #7, `TiveAlert.deviceName` se mapea en `http-tive-api-client.ts` desde `deviceName` (ver la muestra real `docs/payloads/rest/shipment-alerts.json`) y `mapShipmentAlert` lo copia.
- **Ciclo de vida.** `AlertLifecycleIdentity` añade `deviceName`. `IncidentRecords.create` lo recibe. Un método nuevo, `IncidentRecords.fillDeviceName(id, name)`, hace `UPDATE … SET device_name = $name WHERE id = $id AND device_name IS NULL`. Se llama cuando `openFromAlert` o `closeFromAlert` encuentran la incidencia ya creada. Un nombre guardado no se sobrescribe: el aviso ya sonó con él, y seguir los renombres queda fuera de alcance.
- **Feed.** `IncidentArrival` (API y web) añade `deviceName: string | null` y `announcement: string | null`. `listArrivals` ya carga la fila de `incidents`, así que basta con leer la columna nueva y llamar a la función de frase (§2).

### 2. Frase compuesta en el servidor, una sola función (R4, R5)

- **Ubicación.** `apps/api/src/voice-announcements/domain/unit-announcement.ts`, código puro sin dependencias: `normalizeSpokenName(raw)` y `composeUnitAnnouncement({ deviceName, deviceId, severity, alertTypeLabel }): string | null`. La usan el feed de `dashboard` (§1) y el caso de uso de audio (§4). La importación es de dominio a dominio entre módulos, como ya hace `processing` → `incidents/domain`.
- **Normalización.** Se quitan los caracteres de control (`\p{Cc}`) y `< > [ ] { }`, se colapsan los espacios seguidos, se recorta y se trunca a 48 caracteres. Los corchetes y signos angulares se quitan porque ElevenLabs interpreta etiquetas como `<break time="1s"/>` y, en los modelos v3/v4, etiquetas de audio entre corchetes. Un `DeviceName` no debe poder meter pausas ni efectos. La prueba del prefijo es `/^unidad\b/i` sobre el nombre normalizado: «Unidad-45» cuenta como prefijo y «Unidades norte» no.
- **Severidad.** Se escribe en minúsculas: `critica` → `crítica`, `relevante` → `relevante`, `ordinaria` → `ordinaria`. El tipo es la etiqueta de #12 tal cual, porque cambiar mayúsculas rompería siglas. Sin severidad la función devuelve `null`, y la web sigue con `decideArrival → retry` de #13.
- **Web.** `apps/web/src/lib/announcement.ts` deja de componer la frase. `decideArrival` usa `arrival.announcement` como `text` y `voiceText`. Si `announcement` es `null` con la severidad resuelta, algo es incoherente y se trata como `retry`, igual que hoy cuando `composeAnnouncement` devuelve `null`.

### 3. Por qué la frase no viaja del cliente al servidor (R6, R7)

El endpoint es `GET` y solo lleva el UUID en la ruta. El servidor carga el alta, la elegibilidad y la frase de la misma fuente que el feed y sintetiza solo eso. Así no existe ningún camino por el que un tercero haga leer a ElevenLabs un texto propio. Se rechaza con `400` cualquier parámetro de consulta, para que `?text=` falle de forma explícita y la prueba lo demuestre, en lugar de ignorarse en silencio.

### 4. Módulo `voice-announcements` (Clean Architecture)

```
apps/api/src/voice-announcements/
├── domain/
│   ├── unit-announcement.ts            ← frase y normalización (R4, R5)
│   ├── speech-synthesizer.ts           ← puerto: synthesize(request, signal) → { kind: 'audio', bytes } | { kind: 'failure', code }
│   ├── announcement-audio-cache.ts     ← puerto: get(key) / put(entry)
│   ├── announcement-source.ts          ← puerto: findArrival(incidentId) → alta + recordedAt | null
│   ├── announcement-eligibility.ts     ← regla pura de R7 (simulación, origen, severidad, ventana de 15 min)
│   └── synthesis-guard.ts              ← pausa de 60 s y cupo por hora, con reloj inyectado (R11)
├── application/
│   └── get-announcement-audio.use-case.ts   ← GetAnnouncementAudio: elegibilidad → clave → caché → single-flight → guardia → sintetizar → guardar
└── infrastructure/
    ├── elevenlabs-speech-synthesizer.ts     ← fetch + AbortController + mapeo de errores (R10, R11)
    ├── drizzle-announcement-audio-cache.ts  ← tabla de caché (R9)
    ├── dashboard-announcement-source.ts     ← adaptador sobre la consulta de altas del tablero
    └── voice-announcements.routes.ts        ← GET /incidents/:id/announcement-audio, montada en /api/dashboard
```

- **Fuente del alta.** Hay que reutilizar las reglas del feed: catálogo de #12, simulación compartida y procedencia de #13. Para no duplicarlas, `drizzle-dashboard-repository.ts` extrae a un helper la construcción de items de `listArrivals` y añade `findArrival(incidentId)`, que devuelve el item y `recorded_at` de `incident_audio_arrivals`. El adaptador `dashboard-announcement-source.ts` implementa el puerto sobre ese método.
- **Montaje.** `app.ts` monta las rutas en `/api/dashboard`, como ya se montan varias rutas bajo `/api/incidents`. `main.ts` cablea la configuración, el adaptador de ElevenLabs (o uno «no configurado»), la caché, la fuente y un reloj real.
- **Respuestas de la ruta.** `200 audio/mpeg` con `Cache-Control: no-store`. Los errores son JSON `{ code }` con `no-store`, igual que el resto del tablero: `400 invalid_request`, `404 not_found`, `409 not_announceable`, `503 tts_*` y `503 unavailable` si falla la base. `architecture.test.ts` ya cubre el módulo nuevo.

### 5. Adaptador de ElevenLabs (R8, R10, R11)

- **Petición.**
  - `POST {ELEVENLABS_API_BASE_URL}/v1/text-to-speech/{ELEVENLABS_VOICE_ID}?output_format=mp3_44100_64`.
  - Cabeceras: `xi-api-key`, `Content-Type: application/json` y `Accept: audio/mpeg`.
  - Cuerpo: `{ "text": <frase>, "model_id": ELEVENLABS_MODEL_ID, "language_code": "es" }`. `language_code` se omite si el modelo empieza por `eleven_multilingual_v2`, porque ese modelo no lo admite.
  - No se envían `voice_settings`, de modo que se usan los de la voz. Tampoco `apply_text_normalization`: en Flash v2.5 activarla es solo para Enterprise. `enable_logging=false` también es solo para Enterprise.
  - Formato `mp3_44100_64`: unos 8 KB/s, decodificable por `decodeAudioData` en los navegadores de destino y permitido en todos los planes. [Create speech](https://elevenlabs.io/docs/api-reference/text-to-speech/convert)
- **Tiempo límite.** Un `AbortController` vence a los `ELEVENLABS_TIMEOUT_MS` y cubre también la lectura completa del cuerpo. El aborto devuelve `tts_timeout`. El límite superior de 3500 ms queda por debajo de los 4000 ms del navegador, para que la bitácora registre el motivo del servidor.
- **Validación del audio.** El cuerpo debe medir entre 1 byte y 512 KiB. Se rechaza `Content-Type` `application/json` o `text/*` con `200`, y todo lo demás se acepta como audio. Si falla la validación, el resultado es `tts_unavailable` y no se guarda.
- **Mapeo de errores.** Se lee `detail.code`, con `detail.status` como campo heredado, sin reenviar nada al cliente. Las respuestas `401` con `quota_exceeded` vienen de la documentación anterior y se tratan como `tts_no_credit`. En la documentación vigente la falta de crédito es `402 insufficient_credits`. [Errores](https://elevenlabs.io/docs/eleven-api/resources/errors)
- **Secreto.** La clave solo se usa al construir la cabecera. Los errores y el registro del adaptador llevan el `code`, el estado HTTP y el `incidentId`. Nunca llevan la clave, las cabeceras ni el cuerpo de ElevenLabs. Las URL base admitidas son `https:` o `http:` hacia loopback: `loadElevenLabsConfig` rechaza el resto al arrancar.
- **«No configurado».** Si `ELEVENLABS_ENABLED !== true` o falta la clave o la voz, `main.ts` inyecta un `SpeechSynthesizer` que siempre devuelve `tts_not_configured` sin hacer red. La API arranca con un aviso de una línea en el registro.

### 6. Caché en Postgres (R9)

- **Tabla** `announcement_audio_cache`:
  - `cache_key text PRIMARY KEY`
  - `text text NOT NULL`
  - `voice_id text NOT NULL`
  - `model_id text NOT NULL`
  - `output_format text NOT NULL`
  - `language_code text`
  - `audio bytea NOT NULL`
  - `byte_size integer NOT NULL`
  - `created_at timestamptz NOT NULL DEFAULT now()`
  - `last_used_at timestamptz NOT NULL DEFAULT now()`

  Se escribe con `INSERT … ON CONFLICT (cache_key) DO NOTHING`. `last_used_at` se actualiza en cada acierto, aunque esta feature no lo usa (queda para una purga futura).
- **Clave.** SHA-256 en hex de la serialización estable de `{ text, voiceId, modelId, outputFormat, languageCode }`. Si cambia la voz o el modelo por entorno, cambia la clave: no hace falta invalidar nada. Si el catálogo de #12 cambia una etiqueta o una severidad, la frase es otra y se sintetiza una vez más.
- **Por qué Postgres y no disco ni memoria:**
  - sobrevive a reinicios y despliegues, así que no se vuelve a pagar;
  - sirve a varios procesos de la API;
  - la API ya depende de Postgres y no necesita un volumen nuevo, a diferencia de `INGESTION_SPOOL_DIR`;
  - las pruebas de integración ya corren contra Postgres real.

  Un audio pesa unos 25 KB (3 s a 64 kbps). 1,000 frases ocupan unos 25 MB, un tamaño razonable para la base. La memoria se descartó porque se pierde al reiniciar, y el disco porque exige otro volumen persistente y no lo comparten las réplicas.
- **Single-flight.** Un `Map<cacheKey, Promise<Result>>` en el caso de uso. Si varias pestañas o pantallas piden la misma alta a la vez, el proceso hace una sola llamada. El mapa se limpia cuando la promesa termina. Entre instancias distintas, cada una puede hacer como mucho una llamada: queda fuera de alcance porque hoy hay una sola instancia.

### 7. Límites de abuso (R6, R7, R11)

1. **Sin texto libre.** La ruta solo admite `GET` con un UUID y sin parámetros de consulta (§3).
2. **Ventana de alta reciente.** Se exige una fila en `incident_audio_arrivals` con `recorded_at` dentro de los últimos 15 minutos, comparado contra el reloj inyectado. El tablero pide el audio segundos después del alta, y el reintento por falta de severidad de #13 es inmediato, así que la ventana sobra para el uso legítimo. Un tercero solo puede pedir audios que el tablero ya iba a pedir: no hay gasto extra. Las incidencias anteriores a #13, sin fila de alta, quedan excluidas.
3. **Elegibilidad igual a la del tablero.** Las simulaciones, las de origen `api` y las que no tienen severidad nunca se sintetizan.
4. **Pausa.** Tras `tts_rejected`, `tts_no_credit` o `tts_rate_limited` llegados de ElevenLabs, `synthesis-guard` bloquea las llamadas durante 60 s y responde con el mismo código. Evita martillear una cuenta sin saldo o una clave mala, y además hace el respaldo inmediato.
5. **Cupo.** Una ventana deslizante en memoria de `ELEVENLABS_MAX_REQUESTS_PER_HOUR` llamadas por proceso. Se reinicia con el proceso, y está documentado así.
6. **Descartado: límite por IP.** Detrás de un proxy, la IP del cliente depende de `X-Forwarded-For`, que se puede falsificar. Con los puntos 1–5 el gasto ya está acotado por la llegada real de incidencias. Un DoS sobre los aciertos de caché es igual que sobre cualquier otra lectura pública, y queda fuera de alcance.

### 8. Tablero: voz de ElevenLabs con respaldo (R12–R16)

- **Puerto web nuevo** en `audio-engine.ts`:

  ```ts
  interface CloudVoiceAdapter { prepare(incidentId: string): CloudVoicePrep }
  interface CloudVoicePrep {
    ready: Promise<{ kind: 'audio'; play(): VoicePlay } | { kind: 'fallback'; reason: FallbackReason }>;
    cancel(): void;
  }
  ```

  `AudioEngine` lo recibe en `deps.cloud` (puede ser `null`).
- **Ciclo** (`runCycle`):
  1. `const prep = cloud?.prepare(req.arrival.incidentId)` antes del pitido.
  2. El pitido sigue como en #13/#19.
  3. `await prep.ready`. Si el turno caducó, se llama a `prep.cancel()` y se sale.
  4. Con `audio`, se llama a `play()`. Si lanza excepción o termina en `error` sin haber empezado, se usa el respaldo con el motivo «Servicio no disponible».
  5. Con `fallback`, se usa el Web Speech actual (`pickVoice`/`speak`) con el mismo `voiceText` y se guarda el motivo.

  Cada ciclo tiene un solo canal `voice`. `clear()` (silencio o muro) llama a `prep.cancel()` además de cancelar los canales. Las señales tardías se descartan con el mecanismo de `generation` que ya existe. El perro guardián de 20 s no cambia. `onNoVoice` solo se dispara si no hubo audio en la nube **y** no hay voz del navegador.
- **Adaptador** `apps/web/src/lib/cloud-voice.ts`. Hace `fetch` a `/api/dashboard/incidents/<id>/announcement-audio` con `AbortController` y la constante `CLOUD_VOICE_TIMEOUT_MS = 4000`, contados desde el inicio de la petición hasta el final de `decodeAudioData`. Usa el `AudioContext` de `web-beep.ts`, que exporta el contexto desbloqueado por el gesto. Reproduce con un `AudioBufferSourceNode`: `onended` da `ended` y `cancel()` llama a `stop()`. Se descartó `HTMLAudioElement` porque abre una segunda vía sujeta a la política de autoplay. Si el contexto no está en `running`, el resultado es `fallback` con «Servicio no disponible».
- **Mapeo de motivos** (`FallbackReason`, R14):

  | Respuesta o evento | Motivo |
  | --- | --- |
  | `503 tts_not_configured` | `not_configured` |
  | `503 tts_timeout` o vence el límite del cliente | `timeout` |
  | `503 tts_no_credit` | `no_credit` |
  | `503 tts_rejected` | `rejected` |
  | `503 tts_rate_limited` | `rate_limited` |
  | `404`, `409` | `not_eligible` |
  | otro estado, red, decodificación o arranque | `unavailable` |

- **Bitácora.** `StoredLogEntry` añade tres campos opcionales: `deviceName?: string | null`, `voiceSource?: 'elevenlabs' | 'browser'` y `fallbackReason?: FallbackReason`. `isEntry` sigue aceptando las entradas antiguas. `AudioLogView.svelte` muestra «Voz: ElevenLabs» o «Voz del navegador · respaldo: <motivo>». `AudioNotice.svelte` y `BoardNotice` añaden la unidad (R15).
- **Lo que no cambia.** `arrivals-consumer.ts`, `audio-policy.ts` salvo el origen de la frase, `audio-modes.ts`, `sound-patterns.ts`, `voice-select.ts`, `voice-preview.ts` («Probar voz») y el SSE de #11. La conservación de R16 se prueba comprobando que el falso del endpoint de audio **no** recibe peticiones en esos casos.

### 9. Configuración (R8, R18)

| Variable | Por defecto | Validación | Para qué |
| --- | --- | --- | --- |
| `ELEVENLABS_ENABLED` | `false` | booleano (`booleanFlag`) | Interruptor general. Con `false` la voz siempre usa el respaldo, sin red |
| `ELEVENLABS_API_KEY` | — | secreto. Si falta, «no configurado» | Clave de la API (`xi-api-key`). Nunca se registra ni se devuelve |
| `ELEVENLABS_VOICE_ID` | — | texto no vacío. Si falta, «no configurado» | Voz de los avisos (pregunta 1) |
| `ELEVENLABS_MODEL_ID` | `eleven_flash_v2_5` | texto no vacío | Modelo TTS (pregunta 1) |
| `ELEVENLABS_API_BASE_URL` | `https://api.elevenlabs.io` | `https:`, o `http:` hacia loopback | Servidor de ElevenLabs. En las pruebas apunta al servidor simulado |
| `ELEVENLABS_TIMEOUT_MS` | `3000` | entero 500–3500 | Plazo total de una llamada (R10, pregunta 2) |
| `ELEVENLABS_MAX_REQUESTS_PER_HOUR` | `120` | entero 1–10000 | Cupo de llamadas por proceso (R11, pregunta 11) |

`.env.example` deja `ELEVENLABS_ENABLED=false` con valores de ejemplo `change-me` para la clave y la voz. El test de `config.test.ts` exige un valor no vacío para cada variable. Con ese `.env` copiado tal cual, la voz sigue en el respaldo y no se sale a la red.

### 10. Pruebas sin red (R17)

- **Unitarias de la API.** Prueban frase y normalización, elegibilidad, guardia (pausa y cupo con reloj falso), el caso de uso con falsos de los tres puertos (acierto, fallo, single-flight y no guardar los fallos) y el adaptador de ElevenLabs con un `fetch` falso (petición exacta, cada código, aborto por tiempo, tamaño y que los errores no contienen la clave). También `normalizeAlert`, `mapShipmentAlert` y la configuración.
- **Integración** (Postgres real y servidor HTTP simulado en `127.0.0.1` con puerto efímero):
  - la caché sobrevive a una nueva instancia de la app;
  - la ruta completa responde `200`, `400`, `404`, `409` y `503 tts_*`;
  - el tiempo límite medido con el servidor simulado retrasado: con `ELEVENLABS_TIMEOUT_MS=500` la respuesta llega en menos de 750 ms;
  - `device_name` en `process-event` y en la ronda de conciliación;
  - `deviceName` y `announcement` en `incident-arrivals`.
- **e2e** (`apps/web/tests/elevenlabs-unit-voice.spec.ts`). La API se arranca con `ELEVENLABS_ENABLED=true` y `ELEVENLABS_API_BASE_URL` apuntando a un servidor simulado local que devuelve un MP3 de prueba pequeño. `FAKE_AUDIO` añade `decodeAudioData` y `createBufferSource` falsos que registran lo reproducido. Casos:
  - audio de ElevenLabs y bitácora «ElevenLabs»;
  - servidor simulado con `402` y respaldo «Sin saldo» por el `speechSynthesis` falso con la misma frase;
  - simulación y recuperada sin petición de audio;
  - muro sin petición;
  - «Probar voz» sin petición.
- **Guardas.** `helpers/servers.ts` (`startApi`) y los helpers de integración que arrancan la app fijan `ELEVENLABS_ENABLED=false` salvo que se pase una opción explícita con la URL del servidor simulado. Un test comprueba que `apps/web/src` no menciona `ELEVENLABS_` ni `xi-api-key`.

### 11. Fuentes de ElevenLabs consultadas (2026-12-11)

- [Create speech — `POST /v1/text-to-speech/{voice_id}`](https://elevenlabs.io/docs/api-reference/text-to-speech/convert): `xi-api-key`, `output_format` (por defecto `mp3_44100_128`; `mp3_44100_64` permitido), `model_id` (por defecto `eleven_multilingual_v2`), `language_code` (ISO 639-1, no admitido en `multilingual_v2`), `enable_logging=false` solo Enterprise, `apply_text_normalization` `auto|on|off`.
- [Modelos](https://elevenlabs.io/docs/models): `eleven_flash_v2_5` (~100 ms, 32 idiomas con español, 50 % más barato), `eleven_multilingual_v2`, `eleven_v4_turbo` y `eleven_v3`. Concurrencia por plan: Flash 4 en Free, 6 en Starter y 10 en Creator.
- [Errores](https://elevenlabs.io/docs/eleven-api/resources/errors): `401 authentication_error` (`invalid_api_key`, `missing_api_key`), `402 payment_required` (`insufficient_credits`), `403 authorization_error`, `429 rate_limit_error` (`rate_limit_exceeded`, `concurrent_limit_exceeded`, `system_busy`), `500`/`503`. El cuerpo es `{ detail: { type, code, message, status, request_id, param } }`. [Ayuda 400/401 (`quota_exceeded`, heredado)](https://help.elevenlabs.io/hc/en-us/articles/19572237925521-API-Error-Code-400-or-401) · [Ayuda 429](https://help.elevenlabs.io/hc/en-us/articles/19571824571921-API-Error-Code-429)
- [Changelog 2024-10-20](https://elevenlabs.io/docs/changelog/2024/10/20): normalización de texto en modelos v2.5 solo con Enterprise. [Buenas prácticas TTS](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices): Flash v2.5 normaliza peor los números que Multilingual v2.
- [Voces — `GET /v2/voices`](https://elevenlabs.io/docs/api-reference/voices/search). [Precios API](https://elevenlabs.io/pricing/api): Flash/Turbo $0.04 y Multilingual/v3/v4 $0.08 por 1,000 caracteres. [Planes](https://elevenlabs.io/pricing): licencia comercial desde Starter.

## Archivos afectados

| Archivo | Capa | Cambio |
| --- | --- | --- |
| `apps/api/src/db/schema.ts`, `apps/api/drizzle/` (migración nueva generada) | infrastructure (db) | `incidents.device_name` y la tabla `announcement_audio_cache` (R1, R9) |
| `apps/api/src/processing/domain/normalize.ts` | domain | `NormalizedAlert.deviceName` (R1) |
| `apps/api/src/processing/application/process-event.use-case.ts` | application | Pasa `deviceName` a la identidad del ciclo de vida (R1) |
| `apps/api/src/incidents/domain/incident-lifecycle.ts`, `incident-records.ts` | domain | `deviceName` en `AlertLifecycleIdentity`, `create` y `fillDeviceName` (R1, R2) |
| `apps/api/src/incidents/application/manage-incident.use-case.ts` (`createIncidentLifecycle`) | application | Guarda o completa el nombre al crear o reencontrar la incidencia (R1) |
| `apps/api/src/incidents/infrastructure/drizzle-incident-records.ts` | infrastructure | `INSERT` con `device_name` y `UPDATE … WHERE device_name IS NULL` (R1) |
| `apps/api/src/tive-api/domain/tive-types.ts`, `infrastructure/http-tive-api-client.ts` | domain / infrastructure | `TiveAlert.deviceName` (R2) |
| `apps/api/src/reconciliation/domain/reconciliation-rest-mapper.ts` | domain | `mapShipmentAlert` copia `deviceName` (R2) |
| `apps/api/src/dashboard/domain/dashboard-types.ts` (`IncidentArrival`) | domain | `deviceName` y `announcement` (R3) |
| `apps/api/src/dashboard/infrastructure/drizzle-dashboard-repository.ts`, `dashboard-ports.ts` | infrastructure / domain | Columna nueva, frase en `listArrivals` y `findArrival` (R3, R7) |
| `apps/api/src/voice-announcements/**` (nuevo) | domain / application / infrastructure | Frase, puertos, caso de uso, adaptador de ElevenLabs, caché y rutas (R4–R11) |
| `apps/api/src/config/config.ts` | infrastructure (borde) | `loadElevenLabsConfig` y `CONFIG_ENV_VARS` (R8, R18) |
| `apps/api/src/app.ts`, `apps/api/src/main.ts` | composición | Montaje de la ruta y cableado (R6, R8) |
| `apps/web/src/lib/types.ts` | web | `IncidentArrival.deviceName` y `announcement` (R3) |
| `apps/web/src/lib/announcement.ts`, `audio-policy.ts` | web | La frase viene del feed (R4) |
| `apps/web/src/lib/audio-engine.ts`, `cloud-voice.ts` (nuevo), `web-beep.ts` | web | Puerto `CloudVoiceAdapter`, ciclo con respaldo y contexto compartido (R12, R13) |
| `apps/web/src/lib/audio-log.ts`, `audio-board.svelte.ts` | web | Fuente, motivo y unidad en la bitácora y el aviso, y cableado (R14, R15) |
| `apps/web/src/components/AudioNotice.svelte`, `AudioLogView.svelte` | web | Muestran la unidad, la fuente y el motivo (R14, R15) |
| `apps/web/tests/elevenlabs-unit-voice.spec.ts` (nuevo), `apps/web/tests/helpers/servers.ts` | e2e | Servidor simulado y guarda de `ELEVENLABS_ENABLED=false` (R17) |
| `docs/conventions.md`, `.env.example` | docs | Las siete variables nuevas (R18) |

## Alternativas descartadas

- **Leer `DeviceName` del JSON crudo (`alerts.raw`) al servir el feed.** No necesita migración, pero ata el tablero al formato del webhook. El proyecto normaliza en el worker (#6), y el diseño de #13 prohíbe recalcular datos desde el JSON del webhook en el tablero.
- **Tabla de dispositivos con el último nombre conocido**, actualizada con cada lectura. Cubriría todos los dispositivos y los renombres, pero es más esquema y más escritura por lectura de telemetría, y cambiaría la frase de incidencias ya anunciadas. Queda para una feature que muestre la unidad en todo el tablero.
- **Endpoint `POST` con el texto, firmado o con token.** Cualquier secreto del navegador es público, y la firma no evita que alguien reutilice el mecanismo. Componer en el servidor a partir del ID elimina el problema de raíz.
- **Sintetizar en el worker al crear la incidencia** (audio listo antes de que el tablero lo pida). Gasta créditos en altas que nadie oye: tablero cerrado, silencio, modo filtrado. Además mete una dependencia externa lenta en el worker de #6.
- **Caché en disco o en memoria.** Ver §6.
- **Streaming (`/stream`) o WebSocket.** Bajaría la latencia del primer byte, pero complica la caché, la decodificación y el tiempo límite. Para frases de ~3 s con caché no compensa.
- **`HTMLAudioElement` para reproducir.** Ver §8.
- **Componer la frase en el navegador y enviarla.** Abre la puerta al texto libre (§3).

## Riesgos

- **La frase de ElevenLabs y la del respaldo pueden diferir** si el catálogo de #12 cambia entre la lectura del feed y la petición de audio. Es aceptable, porque las dos son correctas en su momento.
- **Lectura de nombres raros** (códigos largos, «Impacto/shock»). Se mitiga cambiando el modelo por entorno o la etiqueta en el catálogo (preguntas 1 y 9).
- **Concurrencia del plan.** Flash permite 4 llamadas simultáneas en Free y 6 en Starter. Con un ciclo por pestaña y single-flight por frase no se esperan `429` de concurrencia. Si llegan, el resultado es el respaldo con «Límite de uso».
- **#25 en curso.** `AudioNotice`, `AudioLogView` y `App.svelte` pueden cambiar con el rediseño. Por eso #27 se implementa después de cerrar #25 (decisión 4).
