---
feature: "gap-detection"
status: draft
tags: [harness, spec]
---

# Diseño — [[gap-detection]]

> Ver [[requirements]] y [[../../docs/architecture|architecture]]. El contrato de admisión sigue los R1, R2, R5, R6 y R7 del borrador de #7. Su R10 provee el contexto persistido.

## Puertos y fuentes

| Puerto | Contrato de #8 |
| --- | --- |
| `ReconciliationTrigger` | Recibe `scope` como `full` o `{ shipmentId }` con ID opaco y `reason` como `startup`, `webhook_silence` o `device_gap`. Devuelve `accepted` tras adquirir el candado y programar la ronda, `busy` si el candado compartido está ocupado, o `unavailable` si #7 no puede admitirla, por ejemplo cuando está deshabilitado o carece de configuración válida de Tive. Una admisión puntual mantiene el envío solicitado y el checkpoint por envío de #7. |
| `ActiveShipmentContextReader` | Lee la proyección persistida por #7 para la cuenta configurada. Devuelve ausencia, fallo de lectura o la última lista completa con `observedAt` en UTC. Cada envío lleva su ID opaco, inicio activo si se conoce y asociaciones confirmadas con `deviceId`, `activeSince` y `transmissionIntervalMinutes`. Las asociaciones o campos individuales no confirmados quedan desconocidos. El adaptador de #8 usa la lectura local provista por #7. |
| Lectura de recepciones | Desde Postgres, obtiene `MAX(received_at)` de `tive_events_raw` con `source = 'webhook'`, independiente de `status` del worker y del reloj de Tive. Respeta la clasificación que se acuerde para entregas sintéticas. #3 conserva la hora original al reinyectar. |
| Lectura de mediciones | Obtiene el mayor `readings.entry_time` normalizado por los pares de dispositivo y envío de la instantánea, desde el comienzo de la asociación hasta el instante de evaluación. Incluye `source=webhook` y `source=api` porque ambas representan datos de medición. El origen de esta lectura no afecta a la métrica de recepción global. |
| Reloj y temporizador | UTC para edades de datos y un reloj monotónico para espaciado y programación. Obtener una sola hora de evaluación por ciclo. Devolver edades no negativas cuando hay un desfase de reloj. Dobles de ambos en pruebas. |

La lectura periódica queda en el almacenamiento local. #8 compara `observedAt` con su umbral de antigüedad. Antes de la primera publicación o si la lista deja de ser utilizable, se suspenden las propuestas que dependen de ella. Una lista completa y vacía permite distinguir inactividad de contexto desconocido. Si #7 confirma los envíos pero faltan dispositivos o intervalos de algunos, el silencio global se sigue evaluando. #8 usa `activeSince` de #7 como referencia de asociación y convierte `transmissionIntervalMinutes` a milisegundos antes de sumar el margen. La frecuencia de toma de muestras del sensor no sustituye su frecuencia de transmisión. Una lectura con envío nulo se queda fuera de la detección por envío para evitar atribuirla a una asociación equivocada. [Tive — Transmission and Measurement](https://developers.tive.com/docs/transmission-and-measurement) · [Modelo de datos](../data-model/requirements.md#tablas-normalizadas)

## Configuración

Los valores son enteros en milisegundos leídos en `apps/api/src/config/config.ts`. El margen admite cero y el resto exige un valor positivo. Rechazar valores por encima del rango entero positivo de 32 bits. Añadirlos a `CONFIG_ENV_VARS`, `.env.example` y la tabla de [[../../docs/conventions|conventions]] en la implementación. `DATABASE_URL` conserva su contrato existente. Los valores propuestos se confirman en la pregunta 1.

| Variable propuesta | Uso | Valor inicial propuesto |
| --- | --- | --- |
| `GAP_WEBHOOK_SILENCE_MS` | Umbral de silencio global. | `900000` (15 min) |
| `GAP_EVALUATION_INTERVAL_MS` | Espera entre terminar una evaluación y empezar la siguiente. | `30000` (30 s) |
| `GAP_DEVICE_GRACE_MS` | Margen adicional al intervalo de transmisión de un dispositivo. | `300000` (5 min) |
| `GAP_CONTEXT_MAX_AGE_MS` | Antigüedad máxima de una instantánea completa de envíos. | `900000` (15 min) |
| `GAP_TRIGGER_COOLDOWN_MS` | Separación mínima entre dos admisiones tempranas aceptadas. | `120000` (2 min) |

## Evaluación, antirrebote y arranque

- **Candidatos.** Evaluar el motivo de arranque por separado y tomar una vista consistente de las fuentes del ciclo para los motivos de silencio. Para el silencio global, usar la marca de recepción que también verá la cabecera. Si un envío carece de hora de inicio, conservar su primera observación activa mientras siga presente en el contexto. Borrar esa referencia al confirmar que ya no está activo. Para un dispositivo, exigir asociación e intervalo conocidos y aplicar la ventana de medición de R5. La comparación con cada umbral es inclusiva.
- **Selección.** Un candidato completo de arranque o de silencio global precede a los puntuales. Tras aceptar una ronda completa, consumir ambos motivos si estaban pendientes y los episodios puntuales de los envíos activos elegibles cubiertos en esa evaluación. Si solo hay rondas puntuales propuestas, ordenar por hueco vencido más antiguo y luego por ID opaco. Un envío genera una sola propuesta aunque tenga varios dispositivos silenciosos. Admitir como máximo una propuesta por ciclo.
- **Arbitraje y antirrebote.** El adaptador llama al punto de admisión interno de #7. #7 adquiere el candado exclusivo de Postgres (clave fija, `pg_try_advisory_lock` sobre conexión dedicada) antes de admitir. El trabajo en segundo plano conserva el candado hasta finalizar o fallar y lo libera en `finally`. Una respuesta `busy` no encola, no llama a Tive ni altera checkpoints. `accepted` tiene la misma semántica de admisión que el `202 Accepted` del POST manual. #8 usa el puerto interno sin hacer una petición HTTP ni requerir una sesión. El resultado de la ronda queda a cargo de #7. Registrar por proceso el último disparo temprano aceptado y, por episodio, si ya tuvo cobertura. Para dispositivos, identificar la asociación por envío, dispositivo y su inicio. Consumir los episodios de dispositivo del envío cubierto tras aceptar el disparo. Mantener los episodios durante errores de lectura. Marcar recuperado solo cuando se observe que ya no hay hueco o termina la asociación activa. El reloj monotónico aplica el enfriamiento aunque retroceda la hora de pared.
- **Arranque y cierre.** El bucle periódico de #7 espera su primer intervalo. #8 inicia la evaluación al arrancar y conserva el candidato completo `startup` hasta su primera admisión para ese proceso. Si otra ronda ganó el candado, `busy` conserva el candidato para el próximo ciclo elegible. Aplicar la decisión pendiente sobre cierres ordenados de la pregunta 2. En operación se espera al fin de la evaluación anterior. Al cerrar se detiene el temporizador y se espera la evaluación activa. El trabajo de #7 que ya fue admitido sigue bajo el ciclo de vida de #7.
- **Capas y estado.** El detector implementa decisiones en aplicación sobre puertos estrechos de dominio. Postgres, adaptador del disparo, reloj real, logs y SSE quedan en infraestructura. Mantener estado de antirrebote en el detector de un solo despliegue activo, sin tabla nueva ni tocar `sync_checkpoints`. Si el proceso vuelve a arrancar, la exclusión de rondas en curso sigue siendo responsabilidad del puerto compartido.

## Estado público del webhook

`GET /api/dashboard/webhook-status` devuelve un DTO con `status`, `evaluatedAt` (ISO 8601 UTC), `lastWebhookAt` (ISO 8601 UTC o null), `ageSeconds` (entero no negativo o null) y `silenceThresholdSeconds` (duración del umbral). El snapshot procede de la misma evaluación que revisa el silencio. Se sirve sin caché HTTP, autenticación ni dependencia de una llamada a Tive. Si falla la lectura de recepciones o aún no existe una evaluación utilizable, responder `503` con `unknown` y valores de recepción nulos. Cuando la consulta al webhook tiene éxito pero la lista de #7 todavía no existe o ya no es utilizable, responder `200` con `online` si hay una recepción reciente. En otro caso devolver `200` con `unknown`, conservando la marca y edad si se conocen. Una lista válida y vacía habilita `idle` si no hay recepción reciente.

| Estado | Criterio | Texto visible |
| --- | --- | --- |
| `online` | Existe una recepción con edad inferior al umbral global. | «Webhook Tive en línea · último evento hace N s» |
| `silent` | Envío activo confirmado y ventana de silencio global vencida según R4. | «Webhook Tive sin eventos recientes» y edad si existe marca |
| `idle` | Conteo de envíos activos confirmado en cero y sin recepción reciente. | «Webhook Tive · sin envíos activos» |
| `waiting` | Hay envíos activos y aún no vence su ventana, sin recepción reciente que permita mostrar `online`. | «Webhook Tive · esperando eventos» |
| `unknown` | Falló la lectura de recepciones o, sin evidencia de recepción reciente, falta contexto válido para clasificar entre espera, silencio y ausencia de envíos. | «Estado del webhook no disponible» |

Usar el mismo controlador SSE de #11. Al recibir `ready` o `invalidate`, releer el endpoint. #8 publica la misma señal genérica de invalidación cuando cambia la marca de recepción o el estado del indicador. Así se cubren recepciones que aún no produjeron cambios en `incidents` o `readings`, y las transiciones de reloj sin mensajes. El contador de segundos crece localmente desde la hora de la última instantánea y el tiempo monotónico transcurrido. La vista conserva el último valor como referencia durante la desconexión e indica que el estado está desactualizado, hasta recibir una instantánea válida. [Tablero #11 — SSE](../web-dashboard/design.md)

## Observabilidad

Exponer mediante el adaptador de métricas del servidor la edad de la última recepción cuando se conoce, conteo de envíos activos/elegibles y contadores de episodios y resultados de admisión. Etiquetas cerradas por motivo, alcance y resultado (`accepted`, `busy`, `unavailable`, `cooldown`, `episode_already_covered`, `missing_context`). La edad desconocida se omite o se representa como no disponible, sin convertirla en cero. Los logs de transición de silencio y admisión incluyen categoría, hora y campos agregados. Las incidencias que #7 recupera y sus checkpoints se miden en #7. La respuesta del indicador y las señales del SSE no exponen datos de diagnóstico internos.

## Archivos afectados

| Ubicación prevista | Responsabilidad |
| --- | --- |
| `apps/api/src/gap-detection/domain/` | Contratos de disparo, contexto y reloj, categorías y resultados de evaluación. |
| `apps/api/src/gap-detection/application/` | Evaluación de silencio, estado de episodios, selección del disparo e instantánea pública. |
| `apps/api/src/gap-detection/infrastructure/` | Lecturas Drizzle del webhook y mediciones, adaptación del lector local de #7, conexión con el árbitro de #7, programación, publicación al SSE de #11, estado HTTP público y observabilidad. |
| `apps/api/src/app.ts`, `apps/api/src/main.ts` | Montaje del endpoint y composición del ciclo junto a las features existentes. |
| `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` | Carga y documentación de los umbrales al implementar. |
| `apps/web/` | Indicador en el encabezado de #11, consumo de estado público, SSE y pruebas de visualización. |

## Alternativas descartadas

- Consultar Tive directamente en cada evaluación añadiría tráfico al límite de #5 y saltaría el contrato de admisión de #7. [Tive — Rate limits](../../docs/tive/api.md#rate-limits)
- Medir el silencio global desde `readings.entry_time` mezclaría la fecha del sensor con la recepción y permitiría que una recuperación REST pareciera un webhook.
- Usar un booleano «en ejecución» de #8 permitiría carreras con rondas periódicas y manuales. La admisión debe compartirse en el puerto.
