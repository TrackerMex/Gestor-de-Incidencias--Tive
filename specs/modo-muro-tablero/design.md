---
feature: "modo-muro-tablero"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[modo-muro-tablero]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.

## Propuesta pendiente de validar

- **R2 y R13.** En `apps/api/src/processing/domain/normalize.ts` se lee `AlertType`. Contrastar las muestras de #4 antes de definir cómo distinguir ambos sentidos. Revisar los valores iniciales y el tratamiento de tipos pendientes en `alert-catalog/`.
- **R1–R5 y R14.** En `apps/api/src/dashboard/`, separar la clasificación en dominio, la consulta filtrada y su respuesta pública en aplicación y la lectura Drizzle y ruta HTTP en infraestructura. El almacenamiento admite apertura y cierre por separado para el mismo `alert_id`. Consolidar el estado antes de filtrar para que una alerta cerrada desaparezca de abiertas incluso ante reintentos. Verificar la necesidad de índices con datos representativos.
- **R3 y R8.** Reutilizar SSE para indicar cambios y agrupar recargas. Comprobar que las señales cubran también los cierres. Recuperar los datos al reconectar y descartar respuestas de filtros anteriores. Mantener separado el canal de altas de incidencias que usa el audio de #13.
- **R6–R12 y R15–R17.** En `Wall.svelte` y sus componentes, conservar las filas por identificador local de movimiento al cambiar el estado. Limitar los nodos montados, girar solo caracteres modificados y anunciar filas completas. Reutilizar el formato de México y los cálculos de `room-data.ts`. Comprobar estabilidad del DOM en ráfagas SSE y revisar capturas a 1920×1080.

## Conciliación híbrida propuesta · R18–R23

### Lectura y recuperación

El [cliente REST](../../apps/api/src/tive-api/infrastructure/http-tive-api-client.ts)
ya conserva `shipmentLegs` en `legs`. Validar cada tramo en dominio antes de
extraer fechas UTC. Procesar ambos sentidos independientemente. Una fecha
inválida en un sentido no impide procesar el otro. No copiar el JSON completo
a la consulta pública.

Reutilizar en aplicación el bloqueo, cliente, paginación y límites de la
[ronda de #7](../../apps/api/src/reconciliation/application/run-reconciliation-round.use-case.ts).
Consumir los activos y los completados antes del filtro de `planFinalQueries`,
que exige un checkpoint previo para recuperar alertas. Conservar esa regla para
las incidencias. Para movimientos, usar un cursor por cuenta de la última ronda
completa, con la ventana inicial y el solape de #7 (24 h y 30 min por defecto).
Ampliar el inicio de la consulta de completados si el cursor del muro lo requiere.
Una ronda parcial o de un único envío no adelanta ese cursor. Aislar los fallos
del tablero de los checkpoints de incidencias. Respetar la desactivación de #7.

### Identidad y escritura transaccional

En la lectura del 15 de diciembre, 33 viajes activos y 45 completados tenían
`orderNo` presente y único dentro del viaje. No se repitió una hora por sentido
dentro de un viaje. Es una observación puntual. Validar el orden tras cambios
de itinerario y tratar renumeraciones dudosas como discrepancias.

1. Resolver el envío dentro de la cuenta con identificadores contrastados, manteniendo separados los espacios de identificadores de alertas y envíos. Verificar la correspondencia del webhook en #4 antes de fijarla. Un nombre de unidad no identifica un viaje.
2. Proponer una tabla de movimientos con ID local estable, cuenta, envío, tramo, sentido y horas por fuente. Índice único por cuenta, envío, tramo y sentido cuando el tramo esté resuelto. Asociar alertas mediante una tabla con unicidad por cuenta y alerta para admitir varios dispositivos en un tramo.
3. Usar el tramo explícito cuando esté confirmado. Si falta, vincular solo por una coincidencia única de cuenta, envío, sentido e instante UTC exacto. Conservar una fila provisional por alerta si aún no hay tramos. Si hay varios candidatos, mantener las filas de tramo y dejar pendiente la asociación sin publicar otra copia. Sin coincidencia y con horas discrepantes, revisar la asociación antes de fusionar. Sin dispositivo inequívoco, dejar el campo vacío.
4. Serializar las escrituras concurrentes del mismo envío en PostgreSQL. Consolidar apertura y cierre, mantener el ID de la primera fila al completar sus datos y actualizar las correcciones REST en el mismo tramo. Conservar ambas horas si difieren y el vínculo ya está confirmado. Agregar el estado como abierta si queda alguna alerta abierta, cerrada si todas cerraron y sin alerta si no hay vínculos.
5. Publicar el cambio tras confirmar la transacción. Separar la señal de movimientos del flujo de audio. El navegador vuelve a leer la vista local filtrada de #30, con lista explícita de campos públicos, sin credenciales, IDs internos ni ubicación precisa. La señal de estado de conciliación se actualiza aunque no haya movimientos.

### Alternativas descartadas

La dependencia exclusiva del webhook deja huecos cuando faltan reglas de salida.
Consultar Tive por cada pantalla multiplica las peticiones. Agrupar por viaje y
sentido perdería llegadas de tramos distintos. Reconstruir el tablero completo
por señal perdería el foco y reiniciaría animaciones de filas sin cambios.
