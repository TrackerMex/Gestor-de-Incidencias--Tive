---
feature: "webhook-live-test"
status: draft
tags: [harness, spec]
---

# Tareas — [[webhook-live-test]]

Cada bloque corresponde a un requisito de [requirements.md](requirements.md). Las comprobaciones que necesitan a Tive o al VPS requieren evidencia de la ejecución real. Los casos sin acceso o datos quedan pendientes.

## Fase 1 — Local

### R1 — Firma de los ejemplos locales

- [ ] (1) Rojo. Preparar un caso por familia de mensaje. Dejar la comprobación sin pasar hasta obtener el 200 y la fila correspondiente.
- [ ] (2) Verde. Levantar el entorno con la clave ya provisionada, firmar los tres ejemplos y verificar filas, origen y contenido.
- [ ] (3) Refactor. Repetir con ejemplos independientes y revisar que el informe los identifique como envíos locales.

### R2 — Rechazo sin persistencia

- [ ] (1) Rojo. Preparar un ejemplo sin firma y otro cuyo cuerpo difiere del firmado. Registrar el estado inicial de filas y respaldo.
- [ ] (2) Verde. Ejecutar los controles y exigir 401 y ausencia de escritura para ambas solicitudes.
- [ ] (3) Refactor. Confirmar que el control válido de R1 sigue pasando con la misma configuración.

### R3 — OAuth desde local

- [ ] (1) Rojo. Preparar una comprobación que exige autenticación y lectura autorizada. Dejarla pendiente hasta confirmar la cuenta.
- [ ] (2) Verde. Descubrir y confirmar el Account ID según el diseño. Configurar #5 en local y completar la lectura real.
- [ ] (3) Refactor. Revisar la evidencia de OAuth y del GET sin registrar credenciales, token ni cabeceras sensibles.

### R4 — Lecturas REST de prueba

- [ ] (1) Rojo. Preparar una matriz de lecturas sin evidencia inicial para dispositivo, telemetría de envío y alertas.
- [ ] (2) Verde. Ejecutar las lecturas acotadas con #5 y registrar los resultados y la forma de las respuestas. Identificar los casos sin datos.
- [ ] (3) Refactor. Contrastar el resultado con la referencia y revisar el presupuesto de solicitudes.

### R5 — Índice y muestras de fase 1

- [ ] (1) Rojo. Preparar una revisión que falla si una muestra no declara procedencia o mezcla tráfico REST con webhooks de ejemplo.
- [ ] (2) Verde. Escribir el índice y los ejemplos locales y derivados REST anonimizados bajo docs/payloads/.
- [ ] (3) Refactor. Verificar que el índice mantiene pendientes los casos que necesitan tráfico entrante real.

### R6 — Anonimización

- [ ] (1) Rojo. Preparar una lista de revisión de campos sensibles, tipos, alias y fechas. Una muestra sin revisar queda pendiente.
- [ ] (2) Verde. Sanear y revisar en privado los derivados y todos los metadatos antes de publicar.
- [ ] (3) Refactor. Comprobar que las muestras conservan su forma, que los alias correlacionan y que la evidencia y los logs carecen de valores sensibles.

## Fase 2 — HTTPS público (diferida)

### R7 — DNS y certificado

- [ ] (1) Rojo. Dejar pendiente la comprobación externa hasta validar DNS y cadena TLS en el host previsto.
- [ ] (2) Verde. Desplegar el ingreso HTTPS en el VPS autorizado y verificar host, cadena y vigencia desde fuera.
- [ ] (3) Refactor. Revisar el procedimiento de renovación y guardar evidencia saneada.

### R8 — Ruta pública y proxy

- [ ] (1) Rojo. Preparar casos que comprueban ruta exacta, ausencia de redirección, control 401, control firmado y exposición limitada.
- [ ] (2) Verde. Configurar el reenvío interno y ejecutar los controles desde una red externa sobre material ficticio.
- [ ] (3) Refactor. Comprobar que la reescritura no altera los bytes y que los puertos privados siguen inaccesibles desde el exterior.

### R9 — Run Test

- [ ] (1) Rojo. Definir una evidencia que exige 200 en el modal, aceptación de firma y fila de esa solicitud en Postgres.
- [ ] (2) Verde. Ejecutar Run Test con el webhook existente y correlacionar el resultado con el receptor y Postgres.
- [ ] (3) Refactor. Revisar el informe saneado y excluir esa solicitud de la cuenta de flujos reales.

### R10 — Tres flujos reales

- [ ] (1) Rojo. Preparar tres casos independientes y registrar el alcance por cuenta y la ventana de cada uno.
- [ ] (2) Verde. Obtener las entregas reales con equipo y preset Test y comprobar firma, 200 y fila persistida para los tres.
- [ ] (3) Refactor. Revisar que el informe no cuente reintentos o una misma medición dos veces, y que no haya cambios de alcance en otras cuentas.

### R11 — Muestras reales de webhook

- [ ] (1) Rojo. Preparar una revisión que exige una muestra real por flujo y su evidencia de recepción.
- [ ] (2) Verde. Publicar los tres derivados anonimizados con sus fichas y diferencias observadas.
- [ ] (3) Refactor. Repetir la revisión de R6 y comprobar que se conserva la procedencia de cada muestra.

### R12 — Vínculo webhook y REST

- [ ] (1) Rojo. Preparar una comparación que queda pendiente si la alerta REST no se puede vincular al mismo evento.
- [ ] (2) Verde. Consultar con #5 la alerta del envío y comparar ambos IDs y el identificador de envío en privado.
- [ ] (3) Refactor. Publicar el resultado saneado y el estado separado de la comprobación del PUT.
