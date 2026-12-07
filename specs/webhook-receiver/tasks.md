---
feature: "webhook-receiver"
status: draft
tags: [harness, spec]
---

# Tareas — [[webhook-receiver]]

> Ejecutar tras la aprobación humana de [[requirements]]. Según
> [[../../docs/specs|specs]] y [[../../docs/conventions|conventions]], usar
> `node:test`, empezar cada nombre de test con su R-id y actualizar
> [[traceability]] tras el commit correspondiente. Usar el contrato de
> `tive_events_raw` de #2 en las pruebas de persistencia real.

## R1 — Verificar la firma sobre los bytes recibidos

- [ ] (1) Test rojo con un vector HMAC esperado independiente. Usar saltos, espacios y caracteres UTF-8 y comprobar el cambio de veredicto tras modificar un byte.
- [ ] (2) Implementar lectura única, extracción literal del timestamp y comparación segura del HMAC.
- [ ] (3) Refactorizar el verificador con tests verdes y conservar la entrada original hasta verificar.

## R2 — Rechazar firmas inválidas o ausentes

- [ ] (1) Test rojo de ruta con encabezado ausente, formato inválido, Base64 inválido y HMAC incorrecto. Esperar `401` y cero escrituras en ambos puertos.
- [ ] (2) Traducir los fallos de autenticación a `401` antes de entrar al caso de uso.
- [ ] (3) Refactorizar el manejo de estos fallos con tests verdes.

## R3 — Mantener cerrado el receptor sin secreto

- [ ] (1) Test rojo con `TIVE_WEBHOOK_SECRET` ausente o vacío y `DATABASE_URL` configurada. Confirmar que la API arranca. Esperar `503` en el webhook, cero escrituras y el resultado de salud de la feature #1 según su puerto.
- [ ] (2) Cablear la sección opcional de `loadConfig`, registrar sus cuatro variables en `CONFIG_ENV_VARS` y documentarlas en `.env.example` y `docs/conventions.md`. Montar la ruta con respuesta `503` si falta el secreto.
- [ ] (3) Refactorizar la composición con tests verdes.

## R4 — Confirmar después del commit de Postgres

- [ ] (1) Test rojo con confirmación controlada del puerto y test de integración sobre `tive_events_raw`. Afirmar ausencia de respuesta antes de confirmar, `200` después y que la fila contiene `receipt_id`, `received_at` de la recepción, `source = 'webhook'` y un JSON equivalente con campos desconocidos, null y fechas sin convertir. Cubrir muestras de los tres flujos y un número que evidencie pérdida de precisión si se reserializa.
- [ ] (2) Conectar el caso de uso al adaptador primario sobre el contrato de #2.
- [ ] (3) Refactorizar la traducción HTTP y el acceso a datos con tests verdes.

## R5 — Exigir un objeto JSON UTF-8 válido

- [ ] (1) Test rojo con firma válida para JSON truncado, bytes UTF-8 inválidos, arrays, escalares y null de raíz. Esperar `400` y cero escrituras.
- [ ] (2) Validar codificación, sintaxis y tipo de raíz después de la firma.
- [ ] (3) Refactorizar la validación con tests verdes.

## R6 — Respaldar en disco ante fallo o plazo agotado

- [ ] (1) Test rojo con error y falta de confirmación. Usar reloj inyectado para comprobar que el plazo total de conexión y consulta usa `INGESTION_DB_TIMEOUT_MS` (por defecto `2000`). Verificar que la respuesta espera la publicación durable en `INGESTION_SPOOL_DIR` con `receipt_id`, `received_at` y los bytes originales.
- [ ] (2) Crear el pool propio con los timeouts, aplicar un único plazo al intento primario y confirmar después de guardar el respaldo durable.
- [ ] (3) Refactorizar la ruta de fallback y el adaptador de archivos con tests verdes.

## R7 — Recuperar pendientes al arrancar y al restablecer Postgres

- [ ] (1) Test rojo con respaldo real, reinicio y un intento fallido. Con reloj inyectado, verificar el intento inicial y el siguiente tras `INGESTION_RECOVERY_INTERVAL_MS` (por defecto `5000`). Verificar que el ciclo exitoso conserva `receipt_id` y `received_at`, escribe `source = 'webhook'` y retira el pendiente solo tras confirmar.
- [ ] (2) Añadir el caso de uso y su ciclo en la composición. Detener el ciclo y cerrar el pool de ingesta en el shutdown.
- [ ] (3) Refactorizar la programación y el cierre con tests verdes.

## R8 — Reintentar la escritura local sin duplicar filas

- [ ] (1) Test rojo para commit incierto y para interrupción antes de retirar el archivo. Reinyectar con el mismo ID y esperar una fila. Enviar dos solicitudes válidas idénticas y una con fecha anterior para probar que se admiten como recepciones distintas.
- [ ] (2) Generar el UUID al recibir cada entrega válida, reutilizar `receipt_id` en la reinyección y escribir con `ON CONFLICT (receipt_id) DO NOTHING` en ambos recorridos.
- [ ] (3) Refactorizar la persistencia compartida con tests verdes.

## R9 — Responder 500 cuando fallan ambos destinos

- [ ] (1) Test rojo con fallo primario y error de escritura o sincronización del respaldo. Esperar `500` y un mensaje genérico.
- [ ] (2) Traducir la ausencia de confirmación de ambos destinos a error HTTP.
- [ ] (3) Refactorizar la traducción de errores con tests verdes.

## R10 — Evitar filtraciones en logs y respuestas

- [ ] (1) Test rojo capturando logs y respuestas de éxito, rechazo, respaldo y reinyección fallida. Inyectar marcadores en payload, firma, secreto y excepciones de los adaptadores. Verificar que ninguno aparece y que los logs se limitan a `receipt_id` si existe, categoría controlada y código HTTP si corresponde.
- [ ] (2) Limitar las respuestas a códigos y cuerpos vacíos o mensajes fijos. Aplicar la lista cerrada de campos en logs.
- [ ] (3) Refactorizar el registro con tests verdes y ejecutar la regresión de la feature #1 y las comprobaciones del harness.

## R11 — Limitar el cuerpo HTTP a 1 MiB

- [ ] (1) Test rojo con un objeto firmado de 1 048 576 bytes y otro de 1 048 577 bytes. Repetir el caso de exceso sin `Content-Length`. Esperar `200` para el objeto en el límite con Postgres disponible y `413` sin escrituras para los casos de exceso.
- [ ] (2) Limitar la lectura antes de verificar la firma y traducir el exceso a `413`.
- [ ] (3) Refactorizar la lectura acotada con tests verdes.
