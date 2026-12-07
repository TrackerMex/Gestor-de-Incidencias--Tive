---
feature: "webhook-receiver"
status: draft
tags: [harness, spec]
---

# Tareas — [[webhook-receiver]]

> Ejecutar tras la aprobación humana de [[requirements]]. Según
> [[../../docs/specs|specs]] y [[../../docs/conventions|conventions]], usar
> `node:test`, empezar cada nombre de test con su R-id y actualizar
> [[traceability]] tras el commit correspondiente. Acordar el contrato de
> `tive_events_raw` con #2 antes de probar persistencia real.

## R1 — Verificar la firma sobre los bytes recibidos

- [ ] (1) Test rojo con un vector HMAC esperado independiente. Usar saltos, espacios y caracteres UTF-8 y comprobar el cambio de veredicto tras modificar un byte.
- [ ] (2) Implementar lectura única, extracción literal del timestamp y comparación segura del HMAC.
- [ ] (3) Refactorizar el verificador con tests verdes y conservar la entrada original hasta verificar.

## R2 — Rechazar firmas inválidas o ausentes

- [ ] (1) Test rojo de ruta con encabezado ausente, formato inválido, Base64 inválido y HMAC incorrecto. Esperar `401` y cero escrituras en ambos puertos.
- [ ] (2) Traducir los fallos de autenticación a `401` antes de entrar al caso de uso.
- [ ] (3) Refactorizar el manejo de estos fallos con tests verdes.

## R3 — Mantener cerrado el receptor sin secreto

- [ ] (1) Test rojo sin secreto. Esperar `503` en el webhook, cero escrituras y el resultado de salud de la feature #1 según su puerto.
- [ ] (2) Cablear la configuración y la respuesta de la ruta deshabilitada.
- [ ] (3) Refactorizar la composición con tests verdes.

## R4 — Confirmar después del commit de Postgres

- [ ] (1) Test rojo con confirmación controlada del puerto y test de integración sobre `tive_events_raw`. Afirmar ausencia de respuesta antes de confirmar, `200` después y equivalencia del JSON con campos desconocidos, null y fechas sin convertir. Cubrir muestras de los tres flujos y un número que evidencie pérdida de precisión si se reserializa.
- [ ] (2) Conectar el caso de uso al adaptador primario sobre el contrato de #2.
- [ ] (3) Refactorizar la traducción HTTP y el acceso a datos con tests verdes.

## R5 — Rechazar un cuerpo firmado que no sea JSON UTF-8 válido

- [ ] (1) Test rojo con firma válida para JSON truncado y para bytes UTF-8 inválidos. Esperar `400` y cero escrituras.
- [ ] (2) Validar codificación y sintaxis después de la firma.
- [ ] (3) Refactorizar la validación con tests verdes.

## R6 — Respaldar en disco ante fallo o plazo agotado

- [ ] (1) Test rojo con error y con escritura primaria sin respuesta. Verificar que la respuesta espera la publicación durable y que el archivo recuperable contiene el ID y los bytes originales.
- [ ] (2) Añadir plazo al intento primario, respaldo durable y confirmación tras guardarlo.
- [ ] (3) Refactorizar la ruta de fallback y el adaptador de archivos con tests verdes.

## R7 — Recuperar pendientes al arrancar y al restablecer Postgres

- [ ] (1) Test rojo con respaldo real, reinicio y un intento fallido. Verificar que la entrada permanece y que un ciclo posterior escribe la fila y retira el pendiente tras confirmar.
- [ ] (2) Añadir el caso de uso de recuperación y su ciclo en la composición.
- [ ] (3) Refactorizar la programación y el cierre con tests verdes.

## R8 — Reintentar la escritura local sin duplicar filas

- [ ] (1) Test rojo para commit incierto y para interrupción antes de retirar el archivo. Reinyectar con el mismo ID y esperar una fila. Enviar dos solicitudes válidas idénticas y una con fecha anterior para probar que se admiten como recepciones distintas.
- [ ] (2) Reutilizar el ID por recepción en el respaldo y la escritura idempotente de Postgres.
- [ ] (3) Refactorizar la persistencia compartida con tests verdes.

## R9 — Responder 500 cuando fallan ambos destinos

- [ ] (1) Test rojo con fallo primario y error de escritura o sincronización del respaldo. Esperar `500` y un mensaje genérico.
- [ ] (2) Traducir la ausencia de confirmación de ambos destinos a error HTTP.
- [ ] (3) Refactorizar la traducción de errores con tests verdes.

## R10 — Evitar filtraciones en logs y respuestas

- [ ] (1) Test rojo capturando logs y respuestas de éxito, rechazo, respaldo y reinyección fallida. Inyectar marcadores en payload, firma, secreto y excepciones de los adaptadores. Verificar que ninguno aparece.
- [ ] (2) Limitar salidas a códigos, mensajes fijos y metadatos permitidos.
- [ ] (3) Refactorizar el registro con tests verdes y ejecutar la regresión de la feature #1 y las comprobaciones del harness.
