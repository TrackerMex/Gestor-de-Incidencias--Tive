# Análisis del prototipo «Gestor Virtual de Incidencias» frente al proyecto actual

> Fecha: 2026-12-07 · Autor: subagente de análisis (solo lectura).
> Fuente: archivo HTML descargado (~1580 líneas), leído como texto; no se ejecutó ni se abrió en un navegador.
> El nombre de la empresa, los nombres de clientes, los identificadores de recurso, el token y las URLs de
> backend que aparecen en el prototipo se omiten a propósito y se describen de forma genérica.
> Nota: el archivo es una «copia en conflicto» de un servicio de sincronización. Puede no ser la versión final.

---

## 1. Qué es el prototipo

### Naturaleza técnica

- Es una página HTML única con CSS y JavaScript embebidos. Usa Leaflet para el mapa, Chart.js para las gráficas y
  SheetJS (`xlsx`) para exportar a Excel, todo cargado desde CDN.
- **No es estático: tiene lógica real.** Cada 60 s consulta un backend Node.js propio que actúa de intermediario de
  **Wialon** (plataforma de rastreo GPS de vehículos), no de Tive. Pide solo las incidencias del día actual
  (de 00:00 a 23:59, hora local) de **un cliente fijo** configurado en el código (nombre y `resourceId`). El token de
  acceso está escrito en el HTML y se envía como parámetro de la URL.
- **No incluye datos de ejemplo.** Todo procede del backend. Si este falla, muestra la última copia guardada en
  `localStorage`. El normalizador acepta decenas de alias de campos de Wialon (`unit`, `nm`, `p.x`, `p.y`, `msg_time`, etc.).
- **Todo el estado del operador es local al navegador** (`localStorage`): estatus abierto o cerrado, observaciones,
  registros «borrados» y caché de direcciones. Al cambiar un estatus intenta un `POST` al backend, pero si falla
  conserva el cambio solo en local. Dos monitoristas no ven el mismo estado.
- La severidad, el tipo y el protocolo **se infieren con expresiones regulares** sobre el texto del evento
  (por ejemplo, «pánico» o «jammer» se clasifican como CRÍTICA y «geocerca» o «velocidad» como RELEVANTE).
- La dirección se obtiene por **geocodificación inversa con terceros** (Nominatim y, como respaldo, BigDataCloud), que
  reciben las coordenadas desde el navegador.

### Pantallas y secciones

La navegación superior tiene tres vistas: **Monitoreo**, **Analítica** e **Histórico**.

1. **Cabecera:** logotipo animado, título y estado en «píldoras» (API conectada o sin conexión, voz activa o silenciada
   y hora de la última actualización). Muestra la fuente de datos, el cliente de referencia y un selector de voz, con
   los botones «Silenciar voz», «Probar voz» y «Actualizar».
2. **Franja de alarma:** banda animada con «SEVERIDAD · unidad · evento» de la incidencia activa.
3. **KPIs de monitoreo:** pendientes, críticas, relevantes, ordinarias y cerradas.
4. **Incidencia activa:** la vista principal.
   - Fichas con unidad, criticidad, evento, tipo, fecha, hora, ubicación (dirección), estatus, ID de la incidencia
     y **protocolo sugerido**, que es un texto fijo según el tipo de evento.
   - **Observaciones del monitorista:** un campo de texto con «Guardar» y «Limpiar», que se guarda en `localStorage`.
   - Botones «Marcar sin cerrar» y «Marcar cerrado».
   - **Mapa** Leaflet con marcador, ventana emergente, coordenadas y **velocidad**.
   - **Bitácora de voz:** lista de los anuncios hablados recientes con su hora.
5. **Listado de incidencias:**
   - Pestañas «Pendientes» e «Histórico».
   - Filtros por criticidad, estatus, unidad, tipo y rango de fechas (desde y hasta), con búsqueda libre por unidad,
     evento, ubicación o ID.
   - Filtro de **qué severidades se anuncian por voz** (todas, solo críticas, o críticas y relevantes).
   - Acciones: «Limpiar filtros», **«Exportar Excel»** (incluye protocolo y observaciones) y **«Borrar registros en
     pantalla»**, que solo los oculta en ese navegador.
   - Tabla con ID, fecha y hora, unidad, evento, tipo, severidad, estatus, ubicación y un botón «✓» para cerrar.
     Al pulsar una fila, esa incidencia pasa a ser la activa.
6. **Analítica** (por período: hoy, 24 h, 7 días o personalizado):
   - 10 KPIs: total, críticas, relevantes, ordinarias, cerradas, **tasa de atención** (cerradas entre total),
     **unidades monitoreadas**, **unidades con incidencias**, **unidades sin incidencias** y **unidades reincidentes**.
   - **Incidencias por tipo** (barras horizontales). Usa etiquetas de «episodio» como entrada a geocerca, exceso de
     velocidad, botón de pánico, desvío de ruta, desconexión de batería y eventos ADAS de cámara de cabina
     (uso de celular, bostezo, ojos cerrados, conductor fumando, advertencia de colisión).
   - **Evolución por hora** (línea de 0 a 23 h, en hora local).
   - **Distribución por severidad** (dona).
   - **Top 10 unidades** con más incidencias.
   - **Unidades reincidentes**: unidades con al menos dos incidencias del mismo tipo en el período.
7. **Histórico:** reutiliza el listado con la pestaña «Histórico».

### Voz y sonido

- Si hay una incidencia nueva sin cerrar que cumple el filtro de severidad, la **anuncia en voz alta** con la API
  `speechSynthesis` del navegador, con voz es-MX: «Atención. Incidencia crítica. Unidad X. Evento Y. Dirección de
  ocurrencia… Hora… Protocolo recomendado: …».
- Antes del anuncio reproduce un **sonido especial** según el tipo (pánico, parada prohibida o desvío de ruta,
  con MP3 locales o alojados en un servicio externo de archivos) o una **sirena sintetizada** si es crítica.
- Deja al menos 4 s entre anuncios, no repite una incidencia ya anunciada y necesita una interacción previa del usuario
  para desbloquear el audio.

### Estilo visual

Tema oscuro tipo «centro de mando» con degradados azul y cian, retícula de fondo, tarjetas con bordes y sombras
suaves y animaciones (anillo pulsante, barrido en la franja de alarma, logo girando). Las insignias de color siguen la
severidad: rojo para crítica, amarillo para relevante, cian para ordinaria y verde para cerrada. Los rankings usan
degradados rojos y naranjas, con la tipografía Inter. El diseño es adaptable hasta 560 px.

---

## 2. Qué quería el cliente (deducido)

**Necesidades:**

1. **Enterarse sin mirar la pantalla.** Para eso están la voz, las sirenas y los sonidos por tipo, que el operador
   puede filtrar para que solo suenen las críticas.
2. **Priorizar** con una severidad de tres niveles (crítica, relevante u ordinaria) y KPIs por nivel.
3. **Saber qué hacer:** un protocolo sugerido según el tipo de evento.
4. **Ubicar el evento** con una dirección legible y un mapa con zoom de calle.
5. **Dejar constancia** con observaciones por incidencia y el cierre explícito («Marcar cerrado»).
6. **Revisar y rendir cuentas:** histórico filtrable, exportación a Excel con observaciones y analítica para informes
   (unidades problemáticas, reincidencia, horas pico y tasa de atención).
7. **Una instancia por cliente final:** el código explica cómo clonar el archivo cambiando el nombre y el ID del
   recurso. El monitoreo es un servicio por cliente.

**Flujo de trabajo del operador:**

1. Deja el tablero abierto, que se refresca solo.
2. Suena una sirena y luego la voz anuncia la incidencia.
3. La incidencia aparece como activa con mapa, dirección y protocolo.
4. El operador contacta al conductor o al cliente según el protocolo.
5. Escribe sus observaciones.
6. Marca la incidencia como cerrada.
7. Al final del turno o del periodo exporta a Excel o revisa la analítica.

---

## 3. Comparación con lo que estamos haciendo

Leyenda: **Sí** = la cubre una spec aprobada o una feature hecha · **Parcial** = cubierta en parte o en una feature
`pending` sin spec · **No** = ninguna feature la cubre.

| Funcionalidad del prototipo | ¿Cubierta? | Feature / requisito | Notas |
|---|---|---|---|
| Ingesta de eventos en tiempo (casi) real | Sí | #3 webhook-receiver (hecha), #6 R1–R11 | Nosotros recibimos por webhook en segundos; el prototipo consulta cada 60 s. |
| Listado de incidencias | Sí | #11 R3, R7 | Con paginación por cursor y orden por apertura. |
| Pestañas Pendientes e Histórico | Parcial | #11 R3, R7 (filtro `status=open\|in_progress\|resolved`) | Equivale a filtrar por estado. No hay una vista «Histórico» separada. |
| Filtros por severidad, unidad, tipo y fechas, y búsqueda libre | No | — | #11 solo filtra por estado (R3). |
| Detalle de la incidencia activa (fichas) | Parcial | #11 R4, R8 | Estado, fechas y tipo de alerta. Con sesión, también IDs y dirección. No hay severidad ni protocolo. |
| Selección automática de la incidencia más reciente | No | — | #11 refresca la lista (R10), pero no abre ni resalta la incidencia nueva. |
| Mapa con marcador | Sí | #11 R8, R11 | Leaflet con OSM y atribución. Sin sesión, la ubicación se redondea a 2 decimales (R5, H4). |
| Dirección literal | Parcial | #6 R3 (`location_address`), #11 R5, R8 | Viene de `Location.FormattedAddress` de Tive. Solo se ve con sesión. Sin geocodificación externa (fuera de alcance de #11). |
| Velocidad | No | — | Tive no documenta un campo de velocidad (`docs/tive/webhook.md`). No es viable. |
| Gráficas de sensores | — (el prototipo no las tiene) | #11 R5, R8 | Temperatura, humedad, luz y batería con uPlot. Es una mejora nuestra. |
| Marcar cerrado / sin cerrar | Parcial | #10 alert-status-sync (pending, sin spec), #9 R5 (`tive:alert:write`), H1 | Nuestro modelo es más rico (`open`, `in_progress`, `resolved`) y separa el cierre del sensor (#6 R7) de la resolución humana (#10). |
| Observaciones del monitorista | Parcial | #10 («opcionalmente añadir el comentario»), data-model R8 (`incident_events.detail`, `actor_user_id`) | No hay requisito para notas locales. `docs/tive/api.md` no documenta un endpoint de comentarios en Tive: solo `PUT …/status`. |
| Protocolo sugerido por tipo | No | — | Requiere un catálogo propio por `alert_type`. |
| Severidad (crítica, relevante u ordinaria) | No | — | Tive no envía severidad. Habría que asignarla por `AlertType` o `AlertTypeId` en un catálogo. |
| KPIs de monitoreo (conteos por estado y severidad) | No | — | — |
| Voz, sirena y sonidos por tipo | No | — | — |
| Bitácora de voz | No | — | Depende de la anterior. |
| Silenciar voz, elegir voz y filtrar qué severidades se anuncian | No | — | Depende de la voz. |
| Indicador de conexión y última actualización | Parcial | #11 R10 («Reconectando»), R11 | No muestra la hora de la última actualización. `/health` existe (#1). |
| Conservar los datos sin conexión | Parcial | #11 R10, R11 (conserva el último resultado válido) | Sin persistencia en el navegador, a propósito: la verdad está en Postgres. |
| Exportar a Excel | No | — | — |
| Borrar registros en pantalla | No (y se recomienda descartarla) | — | Choca con la trazabilidad y la auditoría (#9 R6). |
| Analítica: 10 KPIs del periodo | No | — | — |
| Analítica: incidencias por tipo | No | — | Viable con `alerts.alert_type`. |
| Analítica: evolución por hora | No | — | Viable con `incidents.opened_at`. Falta decidir la zona horaria. |
| Analítica: distribución por severidad | No | — | Depende del catálogo de severidad. |
| Analítica: top 10 unidades | No | — | Viable con `incidents.device_id`. Sin sesión se ocultan los IDs (H4). |
| Analítica: unidades reincidentes | No | — | Viable: dos o más incidencias por (`device_id`, `alert_type`). |
| Analítica: unidades monitoreadas, con y sin incidencias | No | — | Viable con `DISTINCT readings.device_id` o con `GET /Devices` de Tive (#5). |
| Tasa de atención | No | — | Depende de que exista la resolución humana (#10). |
| Instancia por cliente con su ID de recurso | Sí (de otra forma) | #11 decisión 1 («cada despliegue es una frontera de datos»), #5 (`x-tive-account-id` por entorno) | La selección multicuenta está fuera de alcance de #11. |
| Autenticación y quién hizo cada acción | — (el prototipo no tiene) | #9 R1–R12 | Mejora nuestra. |

---

## 4. Dónde ya lo hacemos mejor

1. **Datos de primera mano y en tiempo real.** Tive llama a nuestro webhook firmado con HMAC (#3), y lo guardamos en
   Postgres **antes** de responder `200`. El prototipo hace sondeo cada 60 s contra un backend intermedio y solo
   pide el día en curso.
2. **No perder nada.**
   - Respaldo en disco si Postgres cae, con reinyección idempotente (#3).
   - La cola `tive_events_raw` usa `FOR UPDATE SKIP LOCKED`, con reintentos y estado `error` visible (#6 R1, R8, R10).
   - La conciliación por API (#7) y la detección de huecos (#8) recuperan lo que el webhook no entregue.
   - El prototipo, si falla la red, muestra la copia en caché y pierde lo ocurrido mientras tanto.
3. **Deduplicación y orden correctos.**
   - Las lecturas son únicas por (`device_id`, `entry_time`) y las alertas por (`alert_id`, `is_closed`).
   - Hay una incidencia por `alert_id`.
   - El worker tolera eventos fuera de orden (#2, #6 R4–R9).
   - El prototipo deduplica con una clave de texto concatenada y solo en memoria.
4. **Estado compartido y auditado.**
   - El estado vive en `incidents` e `incident_events`, con `actor_user_id` (#2 R8, #9 R6).
   - El prototipo guarda estatus y notas en el `localStorage` de cada navegador: no se comparten entre operadores ni
     sobreviven a un cambio de equipo.
5. **Sesión y roles.**
   - Hay login con `scrypt`, cookie `HttpOnly` firmada y roles `admin` y `monitorista` con una matriz de permisos
     (#9 R2–R5).
   - El prototipo no tiene login y **expone el token del backend en el HTML y en la URL**.
6. **Privacidad del tablero público (H4).**
   - Sin sesión solo se ven estado, fechas, tipo y series de sensores, con la ubicación redondeada a 2 decimales y
     sin IDs ni direcciones (#11 R2, R5).
   - El prototipo envía las coordenadas a dos servicios de geocodificación de terceros desde el navegador.
7. **Semántica correcta de Tive.**
   - Distinguimos la condición del sensor cerrada (`Alert.IsClosed`) de la resolución operativa humana (H1, #6 R7,
     #11 R7: «Abierta · condición cerrada»).
   - La resolución se devolverá a Tive con `PUT …/alerts/{alertId}/status` (#10).
   - El prototipo mezcla ambas cosas en un único «cerrado» local.
8. **Contexto de la carga.** Mostramos gráficas de temperatura, humedad, luz y batería (#11 R8), que es lo que
   importa en la cadena de frío con Tive. El prototipo no tiene telemetría de sensores.
9. **Clasificación por datos, no por texto.** Usamos `AlertType` de Tive (#6 R4) en lugar de expresiones regulares
   sobre el nombre del evento.
10. **Calidad verificable.** Hay specs EARS con trazabilidad, TDD, pruebas Playwright, accesibilidad por teclado y una
    vista usable a 360 px (#11 R12).

---

## 5. Huecos (lo que ninguna feature cubre)

> Base para valorar la viabilidad con Tive: `docs/tive/webhook.md` y `docs/tive/api.md`. Esfuerzo: S (menos de 1 día),
> M (1 a 3 días), L (más de 3 días), incluyendo spec, TDD y revisión.

| # | Hueco | ¿Lo permiten los datos de Tive? | Esfuerzo | Propuesta |
|---|---|---|---|---|
| H-a | **Severidad** (crítica, relevante u ordinaria) | Tive **no envía severidad**. Sí envía `AlertType`, `AlertTypeId`, `AlertName`, `AlertProfileName` y `TriggerName` (webhook, «Campos de alert»). Hay que asignar la severidad con un **catálogo propio** por `alert_type`, configurable. | M | **Feature nueva** `alert-catalog`: severidad y protocolo por tipo. Es la base de los huecos H-b, H-d y H-f. |
| H-b | **Protocolo sugerido** | No viene de Tive. Es un texto propio por tipo de alerta, dentro del mismo catálogo que H-a. | S, junto con H-a | Va dentro de `alert-catalog`. Se muestra en el detalle de #11. |
| H-c | **Observaciones del monitorista** | Es un dato local. `incident_events` ya tiene `kind`, `detail` y `actor_user_id` (data-model R8), así que **no hace falta esquema nuevo**. Enviarlas a Tive **no está documentado** en `docs/tive/api.md`: solo existe `PUT …/status`. | S–M | **Ampliar #10** (aún `pending`, sin spec) con notas locales auditadas (`kind = 'note'`). Si Tive no admite comentarios, quitar «comentar en Tive» del alcance. |
| H-d | **Aviso sonoro, voz y bitácora de voz** | No depende de Tive: es del navegador (`speechSynthesis` y Web Audio), disparado por el SSE de #11 (R9). Los sonidos del prototipo (pánico, desvío de ruta, parada prohibida, ADAS) **no existen en Tive**. Habría que adaptarlos a tipos de Tive como temperatura, luz, impacto, batería o geocerca. | M | **Feature nueva** `audible-alerts`, que depende de #11 y de H-a para filtrar por severidad. Sin sesión, la voz no debe leer la dirección ni los IDs (H4). |
| H-e | **Filtros avanzados y búsqueda** (tipo, fecha, dispositivo, texto) | Sí: `alerts.alert_type`, `incidents.opened_at` y `device_id` son locales. El filtro por dispositivo solo con sesión, porque H4 oculta los IDs. | M | **Feature nueva** `dashboard-filters` o una enmienda de #11 con nuevos R-ids. #11 ya está aprobada con R-ids inmutables, así que conviene no reabrirla antes de implementarla. |
| H-f | **KPIs de monitoreo** (conteos por estado y severidad) | Sí, con datos locales. Los de severidad dependen de H-a. | S | Va con `dashboard-filters` o con `analytics`. |
| H-g | **Analítica** (por tipo, por hora, por severidad, top 10, reincidentes, monitoreadas, con y sin incidencias, tasa de atención) | Sí, casi todo con datos locales: `incidents`, `alerts.alert_type` y `readings.device_id`. Las unidades monitoreadas también se pueden contar con `GET /Devices` (#5). La tasa de atención depende de #10. La severidad depende de H-a. | L | **Feature nueva** `analytics`, con endpoint de agregados y vista nueva en la SPA. Para las gráficas de barras y dona hay que elegir entre añadir una librería o usar uPlot con plugins. |
| H-h | **Exportar** a CSV o Excel | Sí, con datos locales. Incluye IDs y dirección, así que solo debe permitirse con sesión. | S–M | **Feature nueva** `export`, o una ampliación de `dashboard-filters` (exporta lo filtrado). Que quede auditada en `audit_log` (#9 R6). |
| H-i | **Resaltar o abrir la incidencia nueva** | Sí, con el SSE de #11. | S | Va con `audible-alerts`. |
| H-j | **Velocidad** | **No:** Tive no documenta velocidad. Hay acelerómetro e impacto, que no son lo mismo. | — | Descartar. |
| H-k | **Geocodificación externa** | No hace falta: Tive envía `Location.FormattedAddress`. Además está fuera de alcance de #11 y expondría coordenadas a terceros. | — | Descartar. |
| H-l | **Borrar u ocultar registros** | Técnicamente posible, pero rompe la auditoría. | — | Descartar. Si se pide, ofrecer «archivar» con auditoría y solo para `admin`. |

---

## 6. Recomendación

### Lista priorizada para el roadmap

Todo va **después** de terminar #6, #9 y #11 y sin adelantarse a #4 y #7, que dan fiabilidad.

1. **Ampliar #10 `alert-status-sync`** (P2 en lugar del P3 actual) con las **observaciones del monitorista** guardadas
   en `incident_events`. Cerrar la incidencia con una nota es el corazón del flujo del operador en el prototipo.
   Primero hay que verificar si Tive acepta comentarios; si no, las notas quedan solo en local.
2. **Feature nueva `alert-catalog`** (P2): catálogo de **severidad y protocolo sugerido** por `alert_type` de Tive,
   que mostrará el detalle de #11. Desbloquea la priorización, los KPIs por severidad y el filtro de voz.
3. **Feature nueva `audible-alerts`** (P2): aviso sonoro y de voz ante incidencias nuevas por SSE, con silencio,
   filtro por severidad, bitácora de anuncios y resaltado de la incidencia nueva. Es la funcionalidad más
   característica del prototipo y la que más cambia el día a día del operador.
4. **Feature nueva `dashboard-filters`** (P3): filtros por tipo, fecha y dispositivo (con sesión), búsqueda y KPIs de
   cabecera. Incluye la **exportación a CSV o Excel** con sesión y auditada.
5. **Feature nueva `analytics`** (P3): KPIs del periodo, incidencias por tipo, por hora y por severidad, top 10 de
   dispositivos, reincidentes y tasa de atención. Es la más grande; conviene hacerla cuando haya datos reales (#4)
   y resolución humana (#10).

### Qué descartar

- La velocidad: Tive no la ofrece.
- La geocodificación con terceros: Tive ya envía la dirección y además expone coordenadas a terceros.
- «Borrar registros en pantalla».
- El estado y las notas en `localStorage`.
- El token del backend en el cliente.
- Los sonidos ligados a eventos de vehículos (pánico, desvío de ruta, parada prohibida, ADAS de cabina).
- La configuración del cliente escrita en el HTML: ya está resuelta con un despliegue por cuenta.
- La estética animada (logo girando, barridos) como requisito. Se puede tomar como referencia de identidad visual
  (tema oscuro y colores por severidad) sin convertirla en un requisito.

### Decisiones que necesitan al humano

1. **¿Es el mismo cliente o producto?** El prototipo trabaja con **Wialon** (flota de vehículos: unidades, pánico,
   velocidad, ADAS), no con Tive (envíos y sensores de carga). Hay que confirmar si el cliente espera que este
   gestor sustituya al prototipo, si espera también una integración con Wialon (sería otro proyecto o una fuente nueva)
   o si el prototipo solo sirve de referencia de experiencia de uso.
2. **Catálogo de severidad y protocolos:** qué tipos de alerta de Tive son críticos, relevantes u ordinarios, y quién
   redacta y mantiene los protocolos. Además, si se edita desde la interfaz (solo `admin`) o por configuración.
3. **Voz y sonido en el tablero público:** si se permite sin sesión, y en ese caso qué puede decir según H4 (sin
   dirección ni IDs).
4. **Analítica pública o con sesión:** el top 10 y los reincidentes identifican dispositivos, que H4 oculta sin sesión.
   Opciones: solo con sesión, o con etiquetas anónimas.
5. **Zona horaria de presentación:** #11 muestra UTC (R8), mientras el prototipo y el operador trabajan en hora local
   de México. Afecta a la gráfica por hora y al filtro «hoy».
6. **Comentarios en Tive:** #10 y la matriz de #9 hablan de «comentar en Tive», pero `docs/tive/api.md` solo documenta
   `PUT …/status`. Hay que confirmarlo con Tive (#4) o retirarlo del alcance.
7. **Cómo incorporarlo:** enmendar #11 (R-ids nuevos sobre una spec aprobada) o abrir features nuevas (#12 en adelante)
   en `feature_list.json` y en el Tablero IA. Se recomienda abrir features nuevas para no bloquear #11.
8. **Permisos de exportación:** si el `monitorista` puede exportar o solo el `admin`.
