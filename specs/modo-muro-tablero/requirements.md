---
feature: "modo-muro-tablero"
status: draft
tags: [harness, spec]
---

# Requisitos — [[modo-muro-tablero]] (#30)

> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas y [[../../docs/architecture|architecture]]
> para las reglas de arquitectura que la implementación debe respetar.
>
> Borrador del spec_author (2026-12-15). Estado: draft. Nada de esto se implementa
> hasta que un humano marque la aprobación al final del documento.

## Contexto

El modo muro (`apps/web/src/pages/Wall.svelte`, feature #17, rediseñado en #25)
muestra KPIs, un mapa de alertas abiertas y los últimos eventos. Esta feature lo
convierte en un tablero de llegadas y salidas de envíos, con giro de letras tipo
split-flap y filtros en tiempo real.

El 15 de diciembre de 2026 el usuario eligió el enfoque híbrido. El webhook
alimenta el muro en tiempo real. El servidor consulta los tramos mediante la
conciliación de #7 para recuperar movimientos omitidos. Una fila representa una
llegada o una salida de un tramo. Puede existir sin alerta. La aprobación de la
especificación completa sigue pendiente.

Antes de aprobar R2, documentar en [las muestras de #4](../../docs/payloads/README.md)
un webhook real anonimizado por sentido. Confirmar el tipo, el sentido, la hora y los
identificadores. El disparador de preset `ShipmentArriveDepart` con `alertOn` igual
a `Arrival` o `Departure` es una hipótesis para el webhook. No se ha verificado
que esos campos lleguen en la alerta. Una demora de salida no acredita una salida.

### Evidencia local del 2026-12-15

En PostgreSQL había dos alertas de API `ShipmentArriveDepart` de envíos distintos y
ningún webhook original en `tive_events_raw`. En ambas, `isClosed` era verdadero y
el único detalle contenía los motivos `Created` y `Closed` con `value` vacío.
Para la API, `alerts.raw` conserva la alerta transformada por `mapAlert`.
Estos datos no permiten asignar una fila a Llegadas o Salidas. No usar el cierre
ni los motivos como indicador del sentido en R2.

### Contraste con la API REST de Tive del 2026-12-15

Se consultó `GET /Shipments/{shipmentId}/alerts` para los mismos dos viajes.
Ambas respuestas HTTP 200 coincidieron con las alertas locales por identificador,
cuenta, dispositivo y hora del detalle. Las dos incluyen `deviceName`,
`trigger.type = ShipmentArriveDepart` y **`trigger.alertOn = Arrival`**.
El [cliente REST](../../apps/api/src/tive-api/infrastructure/http-tive-api-client.ts)
omite el nombre y el sentido al construir la alerta que se guarda en `alerts.raw`.
En estos dos casos, `alerts.shipment_id` coincide con `publicShipmentId` y
`alerts.raw.shipmentId` contiene el identificador interno distinto.

Ninguna de las cinco alertas de los dos viajes mostró una salida de tipo
`ShipmentArriveDepart`. La evidencia confirma dos llegadas REST. Falta validar
ambos sentidos en el webhook de #4. La presencia de un campo no autoriza su publicación (R14).

### Ampliación de la consulta REST del 2026-12-15

En la cuenta operativa se consultaron por GET los viajes activos y completados
con filtros UTC desde 2020-01-01 hasta 2026-12-15 21:48. Se revisaron las páginas
de alertas de cada viaje durante su vigencia. Los recuentos son de la consulta,
sin conservar datos personales ni respuestas completas.

| Muestra de viajes | Viajes | Alertas revisadas | Arrival | Departure |
| --- | ---: | ---: | ---: | ---: |
| Filtro desde el 15 de noviembre de 2026 | 41 | 226 | 20 | 0 |
| Otros viajes del intervalo | 35 | 109 | 0 | 0 |
| Total | 76 | 335 | 20 | 0 |

- En los 31 activos y 45 completados, 70 viajes tenían al menos un tramo con
  `departureDateTimeUtc` y 49 con `arrivalDateTimeUtc`. Esas fechas pertenecen
  al viaje. Por sí solas no prueban que se haya emitido una alerta.
- Las 20 llegadas pertenecían a 19 viajes. Todas tenían `trigger.alertOn = Arrival`,
  `deviceName`, un detalle con hora coincidente con la llegada de un tramo y
  `isClosed = true`. Agrupar solo por viaje perdería un evento.
- De diez presets consultados, uno incluía `Departure`. Ninguno de los 121
  tramos lo referenciaba en `alertPresetIds`. En una segunda lectura del inventario
  había 77 viajes y 122 tramos, también sin asignación de ese preset. El viaje
  adicional queda fuera del recuento de alertas.
- Las asignaciones observadas no reconstruyen la configuración histórica ni
  descartan reglas por dispositivo. Antes de depender del webhook para Salidas,
  verificar la cobertura efectiva de un viaje de prueba y capturar un evento real
  de cada sentido con #4. No clasificar por `isClosed` ni inferir salidas de la
  ausencia de llegadas.

### Asignaciones y suscripciones del 2026-12-15 a las 22:00 UTC

En una lectura posterior de la misma cuenta, se cruzaron los diez presets con
`alertPresetIds` de dispositivos y tramos. Las filas de subconjuntos se solapan.

| Conjunto | Total | Con regla de llegada | Con regla de salida |
| --- | ---: | ---: | ---: |
| Dispositivos inventariados | 378 | 0 | 0 |
| Dispositivos de viajes activos | 33 | 0 | 0 |
| Tramos de los 78 viajes activos o completados | 123 | 44 | 0 |
| Tramos de los 33 viajes activos | 72 | 31 | 0 |

De los 378 equipos, 375 no tenían asignaciones directas y tres tenían otras
reglas. Los 33 equipos activos aparecían en el inventario. Uno de los 70 equipos
asociados a viajes históricos o activos no figuraba en él. Los 33 historiales de
`GET /Devices/{id}/alerts` devolvieron cero registros en los 30 días anteriores.
Los resultados de alertas por envío se contabilizan por separado.

`GET /Webhooks` mostró dos suscripciones habilitadas para las alertas de todos
los presets de la cuenta. La que solo recibe alertas usa una ruta que termina
en `/webhooks/tive`, como el [receptor](../../apps/api/src/app.ts). La coincidencia
de ruta no acredita que entregue a esta instancia. La tabla local `tive_events_raw`
seguía vacía. No se enviaron pruebas ni se modificó la configuración.

Para #4, verificar el destino con el responsable de la cuenta y elegir un tramo
de prueba con salida configurada antes de la partida. La asignación actual no
demuestra qué reglas existían en el momento de viajes anteriores.

### Verificación del destino y evidencia pendiente de #4

El 15 de diciembre de 2026 se confirmó por GET la coincidencia exacta con el
destino de #4, habilitado para alertas por POST en JSON sin plantilla personalizada.
La validación TLS pasó. Una petición HEAD devolvió 404 y no prueba el resultado
de POST. En la instancia local seguían vacíos los eventos originales y no se
encontró el directorio de respaldo configurado. No se emitió ningún evento.

Para completar R2, revisar [Recent Requests](https://developers.tive.com/docs/debugging-webhooks)
en la plataforma. Comparar una entrega real de cada sentido con REST por cuenta,
dispositivo, envío, identificador de alerta y hora de ocurrencia. Anotar la ruta
exacta y las mayúsculas del campo que distingue el movimiento. Conservar la
distinción entre campo ausente, nulo y vacío. Una captura anonimizada sirve para
validar la estructura. La firma y la persistencia requieren evidencia del receptor
que procesó la entrega original. Registrar por separado el código HTTP observado.
No incluir cabeceras, secretos ni datos identificables en el repositorio.

### Muestra de parada aportada el 15 de diciembre de 2026

El cuerpo aportado corresponde al cierre de `ShipmentStopped`. Es un caso de
exclusión para R2. Cuenta, dispositivo, hora y `Alert.AlertId` coincidieron con
la alerta de origen REST almacenada localmente, con apertura y cierre.
La firma de los 5.897 bytes aportados se verificó localmente con la clave
configurada y el verificador de #3. Añadir un espacio invalidó la firma.

El primer intento recibió HTTP 403 con «Cuenta no autorizada». El código y la
configuración del contenedor aportados por el usuario explican el rechazo.
La suscripción incluye las cuentas de prueba y operativa, según las consultas
GET de cuentas y webhooks. El receptor desplegado solo admite la de prueba.
La parada pertenece a la operativa. La comparación se ejecuta tras validar la
firma y normalizar la alerta, antes de guardarla. El éxito de ese servicio es
204. El [receptor local](../../apps/api/src/ingestion/infrastructure/ingestion.routes.ts)
devuelve 200 al guardar y carece de ese filtro. Para #4, distinguir ambos
despliegues y usar una cuenta de prueba aislada. No se cambiaron permisos.

## Requisitos funcionales

- **R1**: WHEN el muro carga en modo tablero THE SYSTEM SHALL mostrar dos listados, «Llegadas» y «Salidas», cada uno ordenado por hora de ocurrencia de más reciente a más antigua.
- **R2**: WHEN el webhook de Tive entrega una alerta de llegada o de salida THE SYSTEM SHALL guardarla con su tipo, identificador de envío, dispositivo, hora de ocurrencia y estado abierto o cerrado.
- **R3**: WHEN el receptor acepta una alerta nueva o un cambio de estado con el muro conectado THE SYSTEM SHALL actualizar la fila del movimiento asociado sin duplicarla en el listado correspondiente en menos de 5 segundos, sin recargar la página. [PENDIENTE: confirmar el umbral de 5 segundos]
- **R4**: WHILE el tablero está visible THE SYSTEM SHALL permitir filtrar los listados por tipo, estado de la alerta (abierta, cerrada o sin alerta), dispositivo y rango de fechas de México, con los mismos criterios de la lista de incidencias (#14), y combinar los filtros entre sí.
- **R5**: WHEN el usuario cambia un filtro THE SYSTEM SHALL actualizar el listado sin recargar la página y conservar el resto de los filtros.
- **R6**: WHEN una fila cambia de valor THE SYSTEM SHALL animar solo los caracteres que cambian con un giro tipo split-flap de no más de 600 ms.
- **R7**: IF el usuario tiene activada la preferencia de movimiento reducido THEN THE SYSTEM SHALL mostrar el cambio de caracteres sin animación.
- **R8**: WHILE el canal en vivo está caído THE SYSTEM SHALL mostrar el estado de la conexión y conservar la última lista conocida sin vaciarla.
- **R9**: WHEN el tablero se muestra THE SYSTEM SHALL conservar la franja de KPIs del muro arriba del tablero, con los mismos valores y cálculos que hoy.
- **R10**: WHEN el tablero se muestra en 1920×1080 THE SYSTEM SHALL mostrar al menos 10 filas por listado sin desplazar la página cuando haya suficientes resultados. Las filas adicionales se desplazan dentro de su listado.
- **R11**: WHEN el tablero se muestra con un ancho entre 360 y 1920 px THE SYSTEM SHALL no producir desplazamiento horizontal.
- **R12**: WHEN se muestra una hora THE SYSTEM SHALL usar la zona horaria de México (America/Mexico_City), igual que la lista de incidencias (#14).
- **R13**: WHEN se agregan los tipos de alerta de llegada y de salida al catálogo THE SYSTEM SHALL asignarles una severidad y un tiempo de respuesta. [PENDIENTE: valores decididos por el humano]
- **R14**: IF el tablero se muestra sin sesión (muro público, #9) THEN THE SYSTEM SHALL limitar la respuesta pública y las filas a los campos autorizados del muro actual y excluir el payload original. [PENDIENTE: confirmar qué campos son]
- **R15**: WHEN un filtro o un listado no tiene resultados THE SYSTEM SHALL mostrar un mensaje que lo indique en lugar de un listado vacío sin texto.

## Requisitos de accesibilidad

- **R16**: WHILE el tablero está visible THE SYSTEM SHALL permitir operar todos los filtros con teclado, con foco visible, conforme a la accesibilidad AA de #20.
- **R17**: WHEN aparece una fila nueva THE SYSTEM SHALL anunciarla a lectores de pantalla de forma no intrusiva (aria-live «polite»), sin anunciar cada cambio de letra.

## Respaldo por tramo y conciliación

- **R18**: WHEN una ronda general de #7 recupera tramos de envíos activos o completados dentro de la ventana de conciliación THE SYSTEM SHALL registrar la salida de cada `departureDateTimeUtc` y la llegada de cada `arrivalDateTimeUtc` válidas y ya ocurridas, incluso en viajes completados sin historial local. Omitir fechas ausentes, inválidas o futuras, horarios previstos, ETA y demoras.
- **R19**: WHEN llegan reintentos, cierres o datos de ambas fuentes en cualquier orden THE SYSTEM SHALL conservar una sola fila por cuenta, envío, tramo y sentido con identificador estable. Vincular el evento a su alerta y conservar ambas procedencias. El webhook confirmado prevalece en la hora y estado de la alerta. Un reintento de apertura no revierte un cierre.
- **R20**: IF faltan datos para vincular de forma inequívoca un webhook a un tramo THEN THE SYSTEM SHALL conservar el evento para reintento, registrar la discrepancia y evitar unir tramos por proximidad horaria. Una alerta válida sin tramo puede aparecer con su propia identidad mientras no haya un candidato REST ambiguo. Excluir de la publicación cualquier evento sin sentido confirmado.
- **R21**: WHEN un movimiento solo tiene evidencia del tramo THE SYSTEM SHALL mostrar «Sin alerta» y permitir filtrarlo. No atribuirle severidad, plazo, incidencia, voz ni impacto en los KPIs. Si después llega la alerta correspondiente, actualizar la misma fila y los filtros sin anunciar una segunda alta.
- **R22**: WHEN se confirma en PostgreSQL un cambio del tablero THE SYSTEM SHALL notificarlo por SSE y reflejarlo sin recargar ni perder filtros. Una ronda idéntica no debe emitir un cambio de movimiento. Abrir más muros no aumenta las consultas a Tive.
- **R23**: WHILE la conciliación esté deshabilitada, incompleta o en error THE SYSTEM SHALL indicar ese estado por separado del canal SSE, conservar las filas y seguir aceptando webhooks. Mostrar la última ronda completa correcta o «Sin conciliación previa». En la siguiente ronda correcta, recuperar el intervalo pendiente sin duplicados.

## Fuera de alcance

- Consultar Tive directamente desde el navegador, escribir en Tive o importar todo el historial anterior a la ventana inicial.
- Cambios en la configuración de presets de alertas en Tive. Eso se administra en la plataforma.
- Avisos de voz para llegadas y salidas. La voz de incidencias está en #27.
- Publicar direcciones, coordenadas, origen, destino o ETA sin aprobación expresa.

## Pendiente de decisión humana

1. Severidad y tiempo de respuesta de los tipos de llegada y de salida (R13).
2. Si el mapa de alertas abiertas, las críticas abiertas y los últimos eventos se conservan en el muro. La decisión tomada solo fija la franja de KPIs arriba y el tablero abajo; el resto no está definido, y #20 dice que ningún dato visible hoy puede perderse.
3. Decidir si se permite mostrar origen y destino de los tramos y con qué nivel de detalle.
4. Confirmar el umbral de 5 segundos de R3 para webhooks y la cadencia de #7 para el respaldo (15 minutos por defecto más el tiempo de ejecución).
5. Campos visibles para el muro público (R14). Confirmar expresamente si se permite publicar el identificador del envío.

## Coordinación

- Confirmar el orden respecto de #4, #22, #26 y #27. Las muestras de #4 condicionan la aprobación.
- Confirmar la prioridad provisional P2.
- El diseño acordado es split-flap con movimiento reducido. Cualquier otro estilo requiere ampliar el alcance.

## Aprobación

- [ ] Aprobado por humano (fecha: ____-__-__) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
