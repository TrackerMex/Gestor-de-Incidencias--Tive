---
feature: "ui-extensions"
status: draft
tags: [harness, spec]
---

# Diseño — [[ui-extensions]]

> Ver [[requirements]] y [Arquitectura](../../docs/architecture.md). Los cambios de implementación se concentran en `apps/web` y se integran sobre #16.

## Integración con la consola

La raíz de la SPA añade la entrada de Modo muro a la navegación de #16 y usa su enrutamiento para abrir o recargar `/muro` directamente. En ese destino renderiza la cabecera de sala sin controles. El resto de las vistas incorpora Guardia únicamente en los destinos operativos correspondientes y con un viewport de hasta 480 px CSS. Reutiliza los tokens, tema persistente, tipografía y controles de #16. Los atajos de la consola quedan fuera del muro y se suspenden mientras el foco esté en un diálogo. Los accesos a datos pasan por los adaptadores y guardias existentes de `src/lib`.

El muro hereda el tema que ya aplica la SPA. Su composición sigue el tablero oscuro de referencia y su variante clara usa los tokens de #16. El muro no inicia reproducción. Al entrar desde la consola, el controlador de audio deja de reproducir para esa vista, conserva la preferencia y no reencola lo omitido al volver. La etiqueta fija «Voz activa» de la maqueta se omite. Para el estado del webhook se reutiliza `WebhookIndicator` de #8 con su estado real. Las sesiones no habilitan consultas de operativa ni datos privados dentro del muro. [VideoWall](../../docs/design/maqueta/VideoWall.dc.html) · [Audio #13](../audible-alerts/requirements.md) · [Consola de referencia](../../docs/design/maqueta/Main.dc.html)

## Muro y datos en vivo

- **Composición.** Cabecera superior con identificación y reloj, cinco bloques grandes de indicadores, zona central con mapa amplio y críticas a la derecha, y cinta inferior. Reservar alturas de los paneles a 1920 × 1080 y contener el desborde de la lista dentro de su panel, con un estado que indique si hay más elementos. Mostrar texto accesible de estado y ubicación aunque falle el mapa. El reloj y el cálculo de duraciones usan el reloj del navegador y el formateador de México de `src/lib/format-mx.ts`. El reloj actualiza solo la presentación.
- **KPIs.** Consumir `getKpis` con el conjunto público general de #14. Los cinco bloques tienen un mapeo directo al DTO. El turno es el día civil de México desde medianoche según #14. La etiqueta «Resueltas en el turno» sigue el evento humano de #10, que la maqueta llama «Cerradas en el turno». El bloque de antigüedad usa `oldestUnattended.openedAt` para mostrar una duración que puede avanzar entre lecturas, conserva la meta de #14 cuando existe y usa un estado sin dato si aquel es null.
- **Mapa y críticas.** Leer por separado `status=open` y `status=in_progress` del listado público de #11/#14, siguiendo sus cursores y reutilizando la clasificación de severidad y simulación del servidor. Combinar por UUID y ordenar las críticas con las sin atender primero y, dentro de cada grupo, las más antiguas primero, con desempate por UUID. Los estados operativos y el color son independientes del cierre del sensor. Obtener ubicación mediante `getTelemetry` de #11 porque el resumen no incluye coordenadas. Compartir la proyección con la pestaña Mapa de Guardia. Limitar las lecturas simultáneas de telemetría, reutilizar resultados del ciclo en la vista y descartar los resultados tardíos de una vista que ya no esté activa. Diferenciar ausencia de coordenadas de un fallo de consulta. Renderizar solo coordenadas válidas, sin redondearlas. Las simulaciones siguen las vistas públicas de #14. La cinta puede consultarlas en una vista separada sin contarlas en los KPIs.
- **Actualización.** `DashboardStream` en la raíz ya distribuye `ready`, reconexión e `invalidate`. Muro y Guardia consumen esa señal, agrupan invalidaciones mientras haya consultas en curso y hacen una relectura posterior. Conservar el último resultado por panel e indicar si está desactualizado. El reloj y los temporizadores de presentación no gobiernan la carga. Al abandonar la vista se liberan sus recursos y se ignoran respuestas anteriores. [SSE #11](../web-dashboard/requirements.md) · [KPIs y filtros #14](../dashboard-filters/requirements.md)

### Cinta pública

Usar `getIncidents` para consultar hasta las 12 incidencias más recientes de la vista general y hasta 12 de la vista de simulaciones de #14. Leer sus fases con `getIncident`, con concurrencia acotada y compartiendo las lecturas del mismo UUID dentro del ciclo. Las aperturas y los cierres de condición se proyectan a partir de las fases con fecha. Si falta una fase fechada de apertura, usar la apertura de la incidencia como único respaldo de alta. No convertir una fecha ausente en la hora actual. Ordenar y deduplicar por incidencia, tipo de fase e instante UTC, con desempate estable, y presentar los tres eventos más recientes de ese conjunto. Una misma fase recibida más de una vez produce una entrada. Aplicar la marca pública de simulación y mostrar el dispositivo y tipo disponibles. La cinta ofrece una ventana reciente sin prometer un historial de todos los cambios del sensor. Vinculada a la pregunta 1. [Detalle #11](../web-dashboard/requirements.md) · [Vistas #14](../dashboard-filters/requirements.md)

## Diálogo de cierre

`Detail.svelte` ya reúne el formulario de cierre, `postResolve`, estados de sincronización y las guardias de sesión. Trasladar la presentación del formulario a un diálogo reutilizable desde el detalle de consola y el móvil. El modal conserva el título, resumen, orden de secciones y acciones de [CierreGuiado](../../docs/design/maqueta/CierreGuiado.dc.html). Usar semántica modal nativa o equivalente con fondo inerte, foco inicial programático en el título o primer control y retorno al activador. Contener el desplazamiento en el diálogo en móvil. Resultado con grupo de opciones de radio, notas con etiqueta y error asociado, y pasos con casillas identificables. Conservar el formato de IDs de paso y los valores existentes de `postResolve`. El estado de los pasos vive en la edición de esta incidencia y se entrega completo a #10 al confirmar. Cancelar no guarda cambios. El valor inicial de resultado queda sujeto a la pregunta 3.

Usar el estado de la incidencia que se mostró al confirmar. Bloquear duplicados mientras responde y conservar la clave de idempotencia si se reintenta exactamente la misma acción tras un resultado de transporte incierto. Un cambio de contenido o de estado esperado requiere un nuevo intento. Un `409` refresca y conserva campos para decisión explícita. Si la incidencia aparece resuelta, conservar los campos para lectura durante el diálogo y bloquear otro envío. La sesión vencida cede foco al flujo de login y no reenvía automáticamente. Los borradores se aíslan por incidencia y operador en memoria y no se vuelven accesibles a otro operador ni a la vista pública. Si Escape cierra mientras el envío está en curso, la página conserva su seguimiento y aplica el recibo que corresponda sin reabrir el diálogo. La confirmación local conserva los casos de sincronización de #10, incluidos pendiente, no aplicable y bloqueada. La leyenda visual habla de resolución local y sincronización por separado. [#10](../alert-status-sync/requirements.md) · [#9](../auth-roles/requirements.md)

## Navegación de Guardia

Usar navegación inferior de enlaces con estado activo accesible y rutas o parámetros manejados por la SPA. Conservar el historial al abrir y cerrar detalle, y el acceso directo a las secciones. La barra se adapta al área segura del dispositivo. El contenido reserva espacio inferior para que el último control pueda recibir foco por encima de la barra. Por encima de 480 px se mantiene la composición de #16.

| Pestaña | Proyección y navegación |
| --- | --- |
| Alertas | Vista inicial. Reutiliza las incidencias abiertas de #11/#14, sus filtros públicos aplicables y `criticalUnattendedCount` de #14 para el aviso. Presenta tarjetas con estado y el contexto disponible. En las tarjetas enlaza al detalle de #11 y usa la acción existente de #10 para Atender únicamente cuando corresponda. |
| Mapa | Reutiliza el mapa de incidencias abiertas y el texto de ubicación de R4, con los mismos datos públicos. Permite pasar al detalle sin convertir el pin en una acción protegida. Si faltan ubicaciones o teselas mantiene referencias textuales. |
| Histórico | Reutiliza lista paginada, filtros y búsqueda de #14 y permite abrir detalle. La vista inicial se resuelve según la pregunta 2. Excel conserva la guardia de #14 si se ofrece desde la vista de Histórico compartida. |
| Turno | Resumen para leer con los KPIs públicos de #14 y la etiqueta del periodo vigente, «Desde las 00:00 · Hora de México». No presupone nombre de turno, asignaciones, lista de operadores ni agenda. |

El detalle móvil utiliza el mapa y telemetría activos de #11. Con sesión integra las puertas de #9 y las acciones ya disponibles, incluido el mismo diálogo para Resolver. El cliente web de partida no tiene un adaptador de consulta en vivo a Tive. Si la consola de #16 ofrece un control respaldado por un contrato existente y protegido, se conserva su guardia al reutilizarlo. #17 no añade un control sin respaldo ni un endpoint. [Movil](../../docs/design/maqueta/Movil.dc.html) · [Histórico y turno #14](../dashboard-filters/requirements.md)

## Verificación visual y accesibilidad

Las pruebas de la implementación versionan seis PNG bajo `apps/web/tests/visual/ui-extensions/`: `muro-oscuro.png`, `muro-claro.png`, `cierre-guiado-oscuro.png`, `cierre-guiado-claro.png`, `guardia-oscuro.png` y `guardia-claro.png`. Usar 1920 × 1080 para muro, 1280 × 900 para cierre guiado y 390 × 844 para Guardia en Alertas. Capturar el diálogo con un paso pendiente y Guardia con el aviso activo. Estabilizar las fuentes, el reloj, el SSE, las teselas y animaciones antes de capturar. Usar datos y cuentas ficticias, sin nombres de personas reales. Para comparación visual de mapas usar una tesela de fixture representativa. No usar red externa para las pruebas.

El reviewer coteja los PNG de cada pantalla con su tablero local y registra el resultado y las diferencias explicadas por contratos aprobados o tema. Comparar jerarquía, agrupación, densidad, contraste, controles, legibilidad y adaptación. Axe revisa cada superficie en ambos temas, con foco y navegación comprobados manualmente o mediante teclado automatizado. Cubrir también el modal a 360 px. La suite existente sigue comprobando sus flujos con los controles nuevos, incluidos la compatibilidad con sesión y SSE, sin eliminar sus aserciones.

## Archivos afectados

- `apps/web/src/App.svelte` y componentes de #16. Montaje de nuevos destinos y coordinación con navegación, tema, teclado y SSE existentes.
- `apps/web/src/pages/` y `apps/web/src/components/`. Muro, Guardia, mapa de alertas y diálogo de cierre. Reutilización de `List.svelte` y `Detail.svelte` o sus componentes en #16.
- `apps/web/src/lib/`. Proyecciones de presentación, reutilización de los adaptadores HTTP y SSE, formato de México y guardias de sesión.
- `apps/web/tests/`. Pruebas funcionales, axe y capturas versionadas para la revisión de la maqueta.

## Alternativas descartadas

- Un canal SSE y una API de muro propios duplicarían los contratos de la consola y excederían el alcance frontend.
- Usar la bitácora de audio como cinta dependería del gesto, la preferencia y la pestaña en vez de las incidencias públicas.
- Presentar el formulario de la maqueta como una operación nueva perdería las reglas de concurrencia, recibo y sincronización de #10.
