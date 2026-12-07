---
feature: "gap-detection"
status: draft
tags: [harness, spec]
---

# Tareas — [[gap-detection]]

> Ejecutar tras el gate humano. Cada test empieza con su R-id. Actualizar [[traceability]] según [[../../docs/specs|specs]].

## R1 — Umbrales de configuración

- [ ] (1) Test rojo para los cinco tiempos, con valores explícitos, margen cero, límites, valores inválidos y valores iniciales aprobados.
- [ ] (2) Cargar los tiempos en el borde de configuración y documentarlos según convenciones.
- [ ] (3) Refactorizar los límites y repetir las regresiones de configuración.

## R2 — Marca de recepción del webhook

- [ ] (1) Test rojo con recepciones webhook y API, una fila reinyectada con hora original anterior, distintas fechas de medición y error de consulta.
- [ ] (2) Consultar la marca original común a detección e indicador, aplicando el criterio aprobado para entregas sintéticas.
- [ ] (3) Refactorizar la proyección y comprobar que ningún timestamp de proceso sustituye `received_at`.

## R3 — Ronda temprana al arrancar

- [ ] (1) Test rojo con arranque tras caída, reloj fake y programador de #7 a la espera de su primer intervalo. Verificar un solo disparo `full` con motivo `startup`, incluidos `busy` o `unavailable` iniciales y posterior aceptación. Cubrir el cierre ordenado según la decisión aprobada.
- [ ] (2) Crear el candidato en el detector de #8 y consumirlo al recibir `accepted` del puerto, antes de que termine la ronda.
- [ ] (3) Refactorizar el ciclo de vida y verificar que ni el detector ni el programador emiten una segunda ronda inmediata de arranque.

## R4 — Silencio global con envíos activos

- [ ] (1) Test rojo con reloj fake justo antes y en el umbral, con cero envíos, actividad recién iniciada y sin primera recepción.
- [ ] (2) Evaluar la actividad confirmada contra la referencia de recepción o inicio.
- [ ] (3) Refactorizar la evaluación y verificar que la recuperación REST no sustituye la señal de webhook.

## R5 — Hueco por dispositivo y envío

- [ ] (1) Test rojo con reloj fake, transmisión y margen, múltiples dispositivos por envío, cambio de asociación, filas con IDs de otro envío o nulos, lecturas fuera de orden y dispositivos con asociaciones o intervalos desconocidos junto a otros elegibles. Comprobar que el puerto recibe exactamente `{ shipmentId }` para el envío elegido.
- [ ] (2) Seleccionar las últimas lecturas del contexto activo y transmitir el alcance puntual al adaptador de #7.
- [ ] (3) Refactorizar el agrupamiento y repetir con una medición recuperada por REST.

## R6 — Admisión excluyente de #7

- [ ] (1) Test rojo con puerto simulado y resultado de ronda retenido para afirmar el acuse inmediato. En integración, competir por el candado compartido entre la ronda temprana, la periódica y la manual. Verificar una sola admisión y que `busy` no encola ni llama a Tive ni modifica checkpoints.
- [ ] (2) Cablear `ReconciliationTrigger` al árbitro interno de #7 con alcance y motivo. La aceptación permite continuar al detector mientras la ronda sigue en segundo plano.
- [ ] (3) Refactorizar la traducción del acuse y comprobar que `busy` y `unavailable` conservan la elegibilidad, y que el candado se libera cuando concluye o falla la ronda.

## R7 — Antirrebote y rearme

- [ ] (1) Test rojo con ráfaga, dos ciclos vecinos, candidatos de distinto alcance, episodios prolongados y datos tardíos que todavía mantienen el silencio.
- [ ] (2) Aplicar enfriamiento, cobertura por episodio y prioridad de la ronda completa.
- [ ] (3) Refactorizar el rearme y confirmar que una recuperación válida permite un episodio nuevo.

## R8 — Contexto faltante, parcial o caduco

- [ ] (1) Test rojo con el lector local de #7 sin primera instantánea, con lista completa vacía, lista caducada y error de lectura. Verificar que el arranque se admite aunque falte contexto, que una asociación incompleta no impide evaluar el silencio global y que la primera publicación válida habilita la detección en la siguiente evaluación. Cubrir por separado silencio global y hueco por dispositivo, con reloj fake.
- [ ] (2) Conectar `ActiveShipmentContextReader` a la proyección de #7. Validar la frescura y registrar las causas de supresión.
- [ ] (3) Refactorizar la separación entre contexto de silencio y elegibilidad de arranque. Verificar que #8 sigue sin cliente de Tive y conserva los episodios pendientes al perder y recuperar datos.

## R9 — Estado público de recepción

- [ ] (1) Test rojo del GET público sin sesión, estado desconocido antes de la primera lista de #7, contraste con lista vacía y recepción reciente, edad y última recepción coherentes con R2 y R4. Verificar que no invoca Tive ni el puerto de disparo.
- [ ] (2) Montar el endpoint de instantánea local y su proyección pública.
- [ ] (3) Refactorizar la serialización y revisar que excluya identificadores y datos internos.

## R10 — Indicador de encabezado

- [ ] (1) Test rojo del encabezado con reloj fake y SSE controlado. Afirmar los textos de todos los estados, el incremento de segundos, el aviso de desconexión, la relectura al reconectar y la hora de México para una fecha absoluta utilizada.
- [ ] (2) Integrar la consulta y las invalidaciones en el controlador de #11.
- [ ] (3) Refactorizar el formateo y probar que la UI no necesita un nuevo stream.

## R11 — Métricas y logs

- [ ] (1) Test rojo con marcadores de secreto, firma, IDs y payload. Afirmar campos permitidos, edad desconocida, conteos y una alarma por episodio.
- [ ] (2) Instrumentar resultados de detección y admisión con etiquetas cerradas.
- [ ] (3) Refactorizar los formatos de observabilidad y asegurar que se mantienen separados de la proyección pública.

## R12 — Ciclo y reloj

- [ ] (1) Test rojo con inicio, evaluación lenta, reloj de pared que retrocede y cierre durante un ciclo, sin esperar tiempo real.
- [ ] (2) Componer el temporizador, el reloj monotónico y la parada ordenada.
- [ ] (3) Ejecutar las suites deterministas y el harness completo durante la implementación.
