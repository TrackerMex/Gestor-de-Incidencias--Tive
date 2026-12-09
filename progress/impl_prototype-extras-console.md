# impl consola: prototype-extras R3–R9 (TIV-19)

Fecha: 2026-12-08 · Rama: `TIV-19-prototype-extras` · Alcance: solo `apps/web`
(excepto `Analytics.svelte`, de Codex). R1–R2 los hace Codex.

## Archivos creados

- `apps/web/src/lib/arrival-select.ts` (+ `.test.ts`). Política visual pura
  R4–R5: select / highlight / pill / ignore + comparador `isNewerSeq`.
- `apps/web/src/lib/sound-patterns.ts` (+ `.test.ts`). Familias
  light/temperature/shock/humidity/shipment-stopped/shipment-arrive-depart/battery
  + defecto, por tipo normalizado (nunca por etiqueta traducida).
- `apps/web/src/lib/voice-preview.ts` (+ `.test.ts`). Decisor de «Probar voz»
  con frase fija; informa el motivo sin hablar.
- `apps/web/src/lib/web-beep.test.ts`. Patrones con `AudioContext` falso
  (secuencia de tonos, cancelación, autoplay denegado).
- `apps/web/tests/prototype-extras-console.spec.ts`. E2E R3–R9 con SSE,
  `speechSynthesis` y `AudioContext` simulados (puertos 47255/57255, BD
  `web-prototype-extras`).

## Archivos modificados

- `apps/web/src/pages/Console.svelte`. Franja «SEVERIDAD · dispositivo · evento»
  sobre el detalle (`aria-label="Incidencia seleccionada"`, sin live-region));
  suscripción visual al consumidor de altas; auto-selección con `replaceState`
  (sin entrada en historial); píldora «Nueva incidencia» con acceso explícito;
  resaltado `.new-arrival`; protección de edición/diálogo/sesión-login.
- `apps/web/src/App.svelte`. `navigate(to, {replace})` opcional; selector
  «Voz del navegador» (Automática + voces `es*` con `voiceURI`) y botón
  «Probar voz» con mensaje en el menú de avisos.
- `apps/web/src/lib/audio-board.svelte.ts`. `voiceUri` persistida
  (`tive-voice-uri`), `effectiveVoice`, `setVoiceUri`, `testVoice` (cancela al
  silenciar/suspender), `onVisualArrival` (independiente del motor de audio),
  `sound` por tipo en cada `enqueue`.
- `apps/web/src/lib/web-speech.ts`. `listVoices`/`setPreferredVoice`; la voz
  guardada manda y si desaparece vuelve la automática.
- `apps/web/src/lib/audio-engine.ts` + `.test.ts`. `AnnounceRequest.sound`
  opcional y `beep.play(patron)`; `isBusy()` para la prueba de voz.
- `apps/web/src/lib/voice-select.ts` (+ tests). `uri` opcional en
  `CompatVoice`, `VOICE_URI_STORAGE_KEY`, `parseVoiceUri`,
  `resolveEffectiveVoice`.
- `apps/web/src/lib/api.ts`. `OperationsSync['state']` sin cambios (no toca R3–R9).
- `apps/web/tests/audible-alerts.spec.ts`. SOLO esperas deterministas: en R7,
  R6 («al volver») y R10 se cambió `spoken` inmediato por
  `await expect.poll(...).toBe(...)` / `toBeGreaterThan(0)` con la MISMA
  aserción (1 aviso / `es-MX` / bitácora intacta). Motivo: los patrones R8
  alargan el pitido real (~380 ms) y la lectura inmediata era una carrera.
- `specs/prototype-extras/traceability.md`. Columna de tests R3–R9
  cumplimentada; commit pendiente (lo hace el leader).
- Capturas regeneradas por las suites (`main-*.png`, `detalle-tive-live.png`,
  `main-franja-oscuro.png` nueva, resto por pie/tema).

## Requisitos cubiertos

| R-id | Test (archivo::nombre) |
| --- | --- |
| R3 | `arrival` visible en franja con severidad/dispositivo/evento; `prototype-extras-console.spec.ts::R3` (cambio de selección, vacío, simulación, `prefers-reduced-motion` estático) |
| R4 | `arrival-select.test.ts::R4` (última no simulada, sin duplicados, gap no selecciona) + `prototype-extras-console.spec.ts::R4` (auto-navegación con `replaceState`, foco intacto) y `::R4 sin detalle` (resalta sin navegar, convive con #11 R10) |
| R5 | `arrival-select.test.ts::R5` (edición/diálogo/oculto/manual→ignore) + e2e de píldora, no-selección-atrasada y filtro; diálogo de sesión incluido vía `session.loginOpen` |
| R6 | `voice-select.test.ts::R6` (guardada gana, ausente→automática) + e2e de persistencia tras recarga |
| R7 | `voice-preview.test.ts::R7` + e2e (frase exacta, sin bitácora ni cambio de modo; aviso en silencio) |
| R8 | `sound-patterns.test.ts::R8` (7 familias + defecto, sin clasificar por etiqueta) + `web-beep.test.ts::R8` + `audio-engine.test.ts::R8` (el patrón llega al adaptador) + e2e con osciladores ([660,880] vs [600]) |
| R9 | e2e `::R9` (silenciada no suena ni habla con alta recibida) + regresión `audible-alerts.spec.ts` 7/7 y motor `::R6`/`::R8`/`::R9` |

## Decisiones de diseño

- La auto-selección exige detalle abierto (`hasSelection`): sin selección solo
  se resalta o se ofrece la píldora. Así R4 convive con #11 R10 («sin navegar»
  al llegar un alta con la cola en lectura).
- La decisión se toma solo contra página `ready` confirmada; la protección
  (edición/diálogo/sesión-login) decide de inmediato y nunca reintenta tarde.
- `notifyVisual` se llama una sola vez por alta (en el `onNew` del consumidor,
  antes del filtro de audio). Detectado y corregido un doble aviso heredado
  de la integración inicial.
- Sonido y voz viajan juntos por ciclo como en #13; un `PUT`/POST a Tive no
  existe en este flujo (solo `GET` y `POST /authenticate` ya cubiertos).

## Verificación (sin `./init.sh` completo, por indicación)

- Unitarios web: 86/86 (incluye los nuevos de R3–R9: `arrival-select`, `sound-patterns`, `voice-preview`, `web-beep`, extensiones de `voice-select` y `audio-engine`).
- `pnpm typecheck`: 0 errores, 0 avisos. `vite build` verde.
- Nueva e2e: 10/10. Afectadas: audible-alerts 7/7, ops-actions, ui-console,
  ui-a11y, r7-list, r1-spa, r10-live, r11-states, r12-keyboard, r8-detail,
  ui-extensions, ui-responsive, ui-theme, ui-login, ui-paginas,
  dashboard-\*, reconciliation, gap-webhook, auth-session, admin-catalog,
  catalog-severity, ops-readonly, audit-tive-live: todo en verde.
- No tocadas (de Codex): `analytics.spec.ts`, `analytics-a11y.spec.ts`.
- Capturas comparadas con `Main.dc.html` (franja, cabecera, aviso, bitácora).
