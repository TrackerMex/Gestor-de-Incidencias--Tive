---
feature: "audible-alerts"
status: draft
tags: [harness, spec]
---

# Diseño — [[audible-alerts]]

> Ver [[requirements]] y [[../../docs/architecture|architecture]].

## Integración con SSE y catálogo

- **Señal compartida (R1–R3).** #11 abre `GET /api/dashboard/events` y emite `ready` e `invalidate` con `{}`. #13 se suscribe al mismo controlador de SSE del tablero. La señal dispara una lectura incremental de altas independiente del listado que el visitante tenga abierto. Un aviso transporta únicamente datos públicos de la incidencia. No se crean eventos de voz en el stream ni una segunda conexión EventSource por pestaña. [Tablero #11](../web-dashboard/design.md)
- **Registro mínimo de creación (R2).** Agregar en una migración Drizzle propia de #13 un registro de altas con `seq` (bigint, clave primaria), `incident_id` (UUID local único con FK a `incidents`) y `recorded_at` (`timestamptz`). Un trigger personalizado de solo inserción en `incidents` lo escribe en la misma transacción que la fila nueva, reutilizando la notificación tras commit que ya produce #11. Asignar `seq` con un contador Postgres bloqueado hasta el commit. El lector nunca debe ver el cursor de una creación posterior mientras una creación anterior con cursor menor sigue sin confirmar. Una secuencia que solo ordena por asignación no aporta esa garantía. Aplicar la siguiente migración disponible con el patrón personalizado, journal y snapshot de #11. Las filas previas a la migración quedan en el listado, sin retrocarga de altas.
- **Catálogo (R4).** Resolver la severidad y el tipo por los mismos contratos públicos y el resolvedor de #12, incluidos su valor por defecto para tipos desconocidos y un eventual campo personalizado confirmado por #4. Transportar las claves `critica`, `relevante`, `ordinaria` y una etiqueta de presentación. El adaptador toma la incidencia local y sus alertas normalizadas. El navegador no consulta Tive ni interpreta JSON del webhook. Ante fallo de lectura o de resolución, el feed conserva el cursor; la UI indica el fallo y reintenta con espera o al recibir otra señal. Los reintentos atienden una lectura ya solicitada, sin sondear continuamente. [Catálogo #12](../alert-catalog/requirements.md) · [Tive — Campos de alerta](../../docs/tive/webhook.md#campos-de-alert) · [Tive — Límites REST](../../docs/tive/api.md#rate-limits)

### Lectura pública incremental

| Ruta | Contrato |
| --- | --- |
| `GET /api/dashboard/incident-arrivals` | Sin cursor devuelve `200` con `items: []`, `nextCursor` de línea base y `hasMore: false`. Con `after` devuelve una página de hasta 100 altas posteriores en orden de creación confirmada. Cada item contiene `incidentId`, `deviceId`, `alertTypeLabel` y `severity`. `nextCursor` indica la última posición examinada o la anterior si queda igual. `hasMore` indica otra página. Cursor inválido da `400`; lectura o catálogo indisponible, `503`. |

El cursor va como cadena opaca. Internamente conserva la precisión íntegra de `seq`. El listado usa este contrato para altas y el de #11 para datos visibles. Al recibir el primer `ready`, suscribir primero e iniciar la línea base después. Las altas posteriores al límite devuelto se leen con `after`. Si una invalidación llega en medio, marcar la lectura como pendiente y ejecutarla al terminar. El cursor avanza después de procesar cada página y la identidad queda registrada antes de encolar. Así un reenvío de la página o un callback tardío no duplica avisos. Al reconectar, conservar la deduplicación ya acumulada en la sesión del documento. Según la pregunta 2, continuar desde el cursor o pedir una línea base fresca y descartar el intervalo. Los avisos ya admitidos en la cola antes de perder conexión no se vuelven a encolar.

## Audio y bitácora

- **Preferencia y gesto (R5–R7).** Guardar solo un valor validado del selector en `localStorage`, bajo una clave de #13 y acotada al origen. El permiso de reproducción es estado del documento. Un gesto explícito reanuda el `AudioContext` dentro de su manejador. Ciertos navegadores pueden denegar una llamada posterior a síntesis aunque el sonido esté habilitado. Tratar la denegación como estado recuperable, sin reproducir texto de prueba ni simular una llegada. Mantener el control «Activar audio» disponible cuando corresponda. [Web Audio API](https://webaudio.github.io/web-audio-api/#allowed-to-start) · [Chrome — política de autoplay](https://developer.chrome.com/blog/autoplay/)
- **Cola y cancelación (R6, R8–R9).** La cola vive en el controlador de la SPA y admite una incidencia a la vez. Para cada alta reproduce primero un sonido breve local y luego la locución, sin solapar ciclos. Usa `getVoices()`, escucha `voiceschanged` y configura `SpeechSynthesisUtterance.lang` de acuerdo con la voz seleccionada. Una voz `es-MX` tiene prioridad. Si se aprueba la variante alternativa de la pregunta 3, seleccionar otra voz de idioma español cuando falte la preferida. El adaptador escucha inicio, fin y error. Un reloj inyectable libera el turno a los 20 s si falta confirmación de fin, cancelando los canales activos para evitar que un callback tardío afecte al siguiente aviso. Al silenciar, cancelar el turno y descartar la cola. Las señales tardías de un turno cancelado quedan invalidadas. [Web Speech API](https://webaudio.github.io/web-speech-api/)
- **Representación y registro (R10–R11).** Mostrar el aviso junto al selector o la bitácora sin mover el foco. Usar el UUID del tablero en el enlace al detalle. Contabilizar un canal cuando el adaptador confirma el inicio, mediante inicio de voz o inicio de reproducción en el contexto de audio activo. Actualizar su resultado de finalización, error o cancelación en la misma entrada. El identificador de la incidencia liga ambos canales en una sola fila de bitácora. Registrar el instante como UTC y mostrarlo con el formateador de #11 para `America/Mexico_City`. Si se aprueba conservar la bitácora tras recargar, restaurar solo las entradas mostradas, dejando la cola vacía y el audio desactivado hasta otro gesto. Los datos de bitácora llevan información pública del aviso. La auditoría `audit_log` de #9 no se usa para registrar reproducción local.
- **Pruebas (R12).** Separar clasificación, cursor, deduplicación y cola de los adaptadores web. Usar fake de `speechSynthesis` con catálogo de voces modificable y control explícito de callbacks, fake de sonido y reloj. Playwright, conforme a #11, comprueba la vista pública, el gesto y SSE con fixtures locales. Las pruebas de base verifican commit/rollback y orden del cursor, incluido un alta retenida en una transacción concurrente. [Convenciones](../../docs/conventions.md#tests) · [Tablero #11](../web-dashboard/design.md)

## Archivos afectados

| Ubicación prevista | Responsabilidad |
| --- | --- |
| `apps/web/` | Selector, activación, aviso visual, bitácora, deduplicación, cola y adaptadores de audio, reloj y almacenamiento. |
| `apps/api/src/dashboard/` | Lectura incremental pública tras los puertos del tablero y uso del contrato de severidad de #12. Mantener intacto el protocolo de eventos de #11. |
| `apps/api/drizzle/`, `apps/api/src/db/schema.ts` | Migración nueva del registro de altas y contador. La lógica del trigger se versiona en migración personalizada. |
| Suites del workspace | Pruebas unitarias y de integración con el fake de audio y Playwright locales. |

## Alternativas descartadas

- Comparar IDs de la página visible confundiría cambios de filtros y páginas con llegadas y podría omitir altas fuera de la vista.
- Usar `opened_at` como marca de avance perdería incidencias creadas ahora con datos atrasados por #6 o #7.
- Poner el DTO de cada aviso dentro de SSE duplicaría el transporte público de #11 y cambiaría su contrato de señales.
- Habilitar voz en el montaje de la vista haría que el comportamiento dependiera de las políticas de autoplay y de los permisos previos del navegador.
