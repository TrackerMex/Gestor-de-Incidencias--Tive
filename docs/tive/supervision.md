# Supervisión de alertas Tive

Abre **Administración → Supervisión de alertas Tive** o entra en `/admin/supervision` con una sesión de administrador. Las imágenes de esta guía se generaron con cuentas y alertas simuladas.

[Ver la pantalla de envíos](supervision/envios.png) · [Ver posibles duplicados](supervision/duplicados.png) · [Ver la versión móvil](supervision/movil.png)

## Primera consulta

1. Al abrir la sección, el servidor consulta las cuentas disponibles con sus credenciales OAuth. Marca una o más cuentas o usa **Seleccionar todas**. La selección solo se aplica a la auditoría.
2. Pulsa **Auditar selección**. La pantalla informa del avance por cuenta. Puedes abrir los resultados que estén listos mientras continúa la ejecución.
3. Elige una cuenta en la fila de resultados. **Envíos** abre primero los casos prioritarios. Puedes filtrar el estado, buscar un envío o dispositivo y desplegar una fila para revisar las reglas de cada etapa.
4. Si aparece **Parcial**, revisa el motivo. Usa **Continuar** cuando queden lotes. **Reintentar** vuelve a consultar la cuenta afectada desde el primer lote. Si Tive pide esperar, la pantalla muestra la espera. Una auditoría nueva inicia otra ventana de 24 horas.

## Cómo interpretar la evidencia

En **Presets** y **Posibles duplicados** puedes buscar por el nombre en español o por el código de Tive. Por ejemplo, `perimetro` y `LocationPerimeter` encuentran «Perímetro de ubicación». La búsqueda admite palabras sin acentos.

| Vista | Qué revisar |
|---|---|
| Presets | Compara umbrales, demoras, etapas de activación, avisos y cantidades de destinatarios entre listado y detalle. «Sin dato» indica una omisión. |
| Dispositivos | Revisa la asignación directa de batería y luz en origen, tránsito y destino. Un dispositivo puede tener protección adicional en el tramo de su envío. |
| Envíos | Revisa la combinación de reglas del dispositivo y el tramo. Se prioriza un envío activo si en su etapa actual falta batería o luz por ambas vías verificadas. |
| Posibles duplicados | Comprueba qué presets se activaron a la misma hora para el mismo envío, dispositivo y tipo. Los resultados son observaciones REST. La entrega de webhooks se comprueba por separado. |

El verde identifica una regla aplicable. El rojo indica ausencia verificada en el nivel mostrado. El ámbar deja el resultado pendiente de comprobación. El gris identifica acceso denegado. El texto junto al estado explica la evidencia. Una cuenta rechazada por Tive puede aparecer en el listado inicial y quedar **Sin acceso** al intentar leer sus recursos.

Los duplicados requieren dos identificadores de alerta distintos y al menos dos presets diferentes en la misma cuenta. Se compara el instante exacto del detalle `Created`, aunque dos horas mostradas en pantalla coincidan al segundo. La misma alerta recibida por las consultas de dispositivo y envío cuenta una sola vez en la agrupación. No se cierra, descarta ni fusiona ninguna alerta.

## Alcance operativo

- El servidor usa `TIVE_CLIENT_ID` y `TIVE_CLIENT_SECRET` del proceso de API y el origen público de Tive. No se envían credenciales al navegador. Se mantienen las credenciales, permisos y cuenta del tablero operativo.
- El inicio es manual. La pantalla actualiza el progreso local y mantiene una ejecución por sesión. Los resultados residen en memoria del proceso de API durante 15 minutos desde el final. Un reinicio los descarta. Si se usan varias instancias, las solicitudes de la misma sesión deben llegar al mismo proceso.
- Se consultan hasta 100 detalles por clase de recurso, cuenta y lote. Los envíos activos y dispositivos vinculados tienen prioridad. La ventana de alertas queda fija durante la ejecución, incluidos los lotes posteriores. Las fechas se presentan en hora de México.
- Los listados admiten hasta 100 páginas de 50 filas y 90 segundos por lectura. Un fallo parcial puede reducir los recuentos. Si un listado alcanza el límite de páginas, «Continuar» solo recorre los detalles del inventario recuperado.
- Los estados y la configuración identifican reglas observadas. Confirmar su entrega efectiva requiere evidencia adicional. Esta sección conserva la [auditoría independiente por terminal](auditoria-presets.md) como opción para generar un informe anonimizado.
