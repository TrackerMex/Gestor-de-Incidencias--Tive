---
feature: "ui-redesign"
status: draft
tags: [harness, spec]
---

# Diseño — [[ui-redesign]]

[Requisitos](requirements.md) · [Mapa de la maqueta anterior](../../docs/design/maqueta.md) · [Arquitectura](../../docs/architecture.md)

Tablero de guardia para Omnisource. La composición empieza por la decisión que toma el operador en cada pantalla. Usa alineación y ritmo de `layout-v4.md`, superficies de `cards.md`, español operativo a partir de `copy.md` y `copy-tells.md`, y retroalimentación y presupuestos de `motion.md` y `perf.md`. La guía es la instalación local `.claude/skills/design-taste-frontend` del checkout principal. Este dashboard usa densidad variable según la tarea y scroll vertical natural. El mapa, la telemetría y la cola aportan el contenido visual.

## Sistema visual

| Token | Claro | Oscuro |
| --- | --- | --- |
| Fondo de aplicación | `#F2F5F4` | `#10171A` |
| Superficie de panel | `#FFFFFF` | `#182226` |
| Superficie secundaria | `#E8EFED` | `#202D31` |
| Texto principal / secundario | `#172321` / `#435552` | `#F0F4F3` / `#B1C0BF` |
| Divisor decorativo / borde funcional | `#CFDAD7` / `#637775` | `#38484B` / `#7E9497` |
| Acción primaria y foco / texto sobre acción | `#005F52` / `#FFFFFF` | `#73DBC4` / `#10171A` |
| Selección / texto sobre selección | `#E4F2EF` / `#172321` | `#21413B` / `#F0F4F3` |
| Crítica, texto / fondo | `#831D27` / `#FCE8E6` (8.21:1) | `#FFB4B4` / `#431D24` (8.64:1) |
| Relevante, texto / fondo | `#6A4600` / `#FFF0CE` (7.48:1) | `#F8D685` / `#392D16` (9.58:1) |
| Ordinaria, texto / fondo | `#145C49` / `#E2F3EE` (6.88:1) | `#A5E8D5` / `#16382F` (9.20:1) |
| Confirmación, texto / fondo | `#315A12` / `#EDF7DF` | `#C3EEA6` / `#294025` |

- **Tipo.** IBM Plex Sans local, pesos 400/500/600. IBM Plex Mono para fechas, IDs, lecturas y cifras alineadas, con dígitos tabulares. Tamaño/interlínea en px de referencia. Etiqueta 13/18, interfaz 14/20, lectura 16/24, sección 18/24, título 24/32, título de escritorio 28/36, KPI 28/32 y KPI de muro 40/44. Aplicar tamaños relativos para conservar el zoom.
- **Geometría.** Escala 4, 8, 12, 16, 24, 32 y 40 px. Radio de 6 px en controles y 8 px en paneles y diálogos. Etiquetas de estado con radio de 4 px. Borde de 1 px en superficies y foco de 2 px separado por 2 px. Las regiones comparten líneas de borde. Los paneles contienen filas, divisiones o listas de descripción, con dos niveles de superficie como máximo.
- **Uso del color.** Texto normal ≥4.5:1 y texto grande ≥3:1. El límite funcional, el foco y las marcas gráficas necesarias alcanzan ≥3:1 frente a su entorno. En pines sobre teselas variables, usar contorno opaco y leyenda textual. La severidad siempre lleva su nombre. La condición del sensor, la atención humana, el origen de la alerta y la sincronización se distinguen por sus etiquetas. [Criterios de contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Contraste no textual](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- **Componentes.** Una acción primaria por contexto, controles secundarios de borde y enlaces de texto. En la cola predominan filas comparables. Una cifra destacada tiene unidad y periodo. El detalle agrupa datos relacionados en pares etiqueta/valor, con el mapa como región propia. Usar iconos de línea de la misma familia con nombre visible o accesible.
- **Texto.** Español de México, verbos concretos y nombres que ya usa el operador. Conservar nombres de controles y textos que fijan flujos existentes. «Atender», «Resolver incidencia», «Sin incidencias en el periodo» y «No se pudo cargar el mapa · Reintentar» son modelos de claridad. Quitar etiquetas redundantes, frases promocionales y mensajes que describen la propia interfaz. Los códigos de Tive quedan disponibles junto a la etiqueta cuando hoy forman parte del dato.

## Inventario y jerarquía por pantalla

El inventario documenta datos que hoy se leen en la interfaz, incluidos los que aparecen al abrir una sección, según permiso y estado. La revisión compara cada renglón con la vista actual y con el conjunto de fixtures correspondiente. Las fechas visibles usan `America/Mexico_City`.

| Superficie | Orden de lectura y acceso | Datos, estados y acciones que se conservan |
| --- | --- | --- |
| Cabecera y avisos | Identidad del tablero y sección activa, conexión, controles y sesión | Estado de webhook y edad del último evento, SSE y reconexión, última actualización disponible, recarga, cambio de tema, modo de severidad, activación de audio, selección y prueba de voz, aviso de alta con severidad/dispositivo/tipo y enlace. Bitácora de avisos con hora, canales y resultado, recuperaciones identificadas, sesión y cierre de sesión, acceso a vistas y Modo muro. |
| Monitoreo y cola | Críticas sin atender y resumen del turno, búsqueda y vistas guardadas, filas, franja de la seleccionada | Abiertas, críticas y sin atender, relevantes, ordinarias, edad y meta de la más antigua sin atender, resueltas en turno. Filas con severidad, ID, antigüedad/meta, evento/tipo, dispositivo, envío, estado humano, simulación y condición cerrada. Selección, resaltado y acceso voluntario de #19, filtros, carga, vacío, error/desactualización, paginación y atajos existentes. |
| Detalle y mapa | Franja severidad/dispositivo/evento, estado humano y acciones, lectura y ubicación, protocolo, bitácoras y serie | ID de incidencia y referencias de dispositivo, envío y alerta donde están disponibles, origen/condición y fases existentes, apertura y cierre del sensor según presentación actual, fecha de recepción, lectura, unidad y fecha, tiempo sin cerrar y meta, dirección y coordenadas exactas públicas disponibles. Mapa con marcador, atribución OSM y acceso a mapa completo. Bitácora pública de apertura/cierre con tipo y hora. Selector y gráficas de temperatura, humedad, luz y batería, última lectura, tooltip y aviso de límite de serie. Con sesión, autor de atención, observaciones, bitácora operativa con autor y hora, sincronización y próxima ejecución o motivo cuando exista, «Solo lectura: no se envía a Tive», acciones habilitadas y reprogramación según el estado y rol. Consulta Tive con condición, resolución cuando esté disponible, fecha de observación o consulta, mediciones de envío, resultados parciales y errores. |
| Cierre guiado | Incidencia, protocolo, resultado, notas y confirmación | Pasos marcados y pendientes, aviso de pasos por completar, cuatro resultados con «Resuelta con el responsable» inicial, notas obligatorias, validación, conflicto, estado de envío, cancelar, Escape y retorno del foco. El sensor cerrado conserva su significado independiente de la resolución. |
| Histórico | Búsqueda y filtros activos, resultados, continuación | Filtros por estado, vista, severidad, tipo, dispositivo, envío, rango y búsqueda, opción de limpiar, mismos campos de fila y acceso a detalle que la cola. Paginación, estados de carga/vacío/error y exportación con sesión incluida su confirmación o fallo. |
| Analítica | Periodo, KPIs, evolución y distribuciones, rankings | Hoy, 7 días, 30 días y rango libre. Total, tiempo medio, tasa dentro de meta, reincidentes, monitoreados, con y sin incidencias. Por tipo y severidad, evolución por hora, Top 10 y reincidentes con dispositivo, tipo, conteo y última fecha. Conservar unidades, tablas accesibles, carga, error, reintento, «sin datos» y ceros. |
| Administración · Auditoría | Sección activa, búsqueda y filas, paginación | Búsqueda por usuario, acción o incidencia. Fecha/hora México, quién, acción, detalle estructurado permitido y navegación anterior/siguiente. Estados de acceso, error, carga y vacío. |
| Administración · Catálogo | Tipo/etiqueta y severidad, protocolo y meta, edición | Código de Tive, etiqueta, severidad, conteo y primer paso del protocolo, pendiente de revisión y meta en minutos. Edición de etiqueta, severidad, pasos y meta, guardar, cancelar y confirmación/error. |
| Administración · Usuarios | Conteo de usuarios, roles y permisos | Conteo vigente, roles Admin y Monitorista, permisos descritos y nota de auditoría de altas, bajas y cambios. Conservar la pantalla y las guardias actuales. |
| Administración · Conciliación | Estado de la ronda y acción de conciliar, resumen y errores | Acción manual, ronda en curso o ausente, inicio/fin, motivo, resultado, envíos procesados/fallidos, lecturas/alertas/incidencias recuperadas, envíos apartados, errores por envío y reintento de lectura. |
| Login y diálogo de sesión | Formulario, estado y regreso al tablero | Correo, contraseña, envío, credenciales inválidas, expiración, retorno, ayuda de restablecimiento existente y acceso público al tablero. |
| Modo muro | Estado y reloj, cinco KPIs, críticas, mapa, últimos eventos | Hora y fecha de México, conexión y desactualización. Críticas sin atender, abiertas, relevantes, más antigua y resueltas en turno. Mapa de abiertas con pines, leyenda, atribución y casos sin coordenadas. Críticas con ID, evento, dispositivo, edad, estado y total. Cinta con tipo/fase, hora y dispositivo, simulaciones etiquetadas y estados por panel. |
| Guardia móvil | Críticas sin atender, tarjetas de alertas, navegación inferior | Aviso y más antigua, tarjetas con severidad, edad/hora, tipo, dispositivo, envío y estado. Acciones por sesión, detalle y vuelta. Mapa de abiertas con leyenda y atribución, Histórico de resueltas con filtros y Turno con abiertas, críticas sin atender, relevantes y resueltas. Estados de reconexión, desactualización y reintento. |

Fuentes del inventario y permisos. [Consola #16](../ui-console/requirements.md) · [Extensiones #17](../ui-extensions/requirements.md) · [Auditoría y consulta #18](../audit-and-tive-live/requirements.md) · [Prototipo #19](../prototype-extras/requirements.md) · [Operativa #10](../alert-status-sync/requirements.md)

## Layouts por ancho

Un contenedor fluido por pantalla. Las columnas se dimensionan por contenido y se apilan al fallar su mínimo. Los márgenes izquierdo y derecho son iguales en cada ancho, con un máximo de contenido de 1840 px. Reflujo sin elipsis permanente de datos y sin tapar desbordes con recortes CSS.

| Ancho de referencia | Contenedor y Monitoreo | Otras pantallas |
| --- | --- | --- |
| **360 / 390 px** | Márgenes de 12 / 16 px y una columna. Guardia con navegación inferior, área segura y 44 px por control principal. Alertas primero. Detalle en pantalla propia con franja y acciones antes de sus secciones. | Listas o tarjetas con etiquetas en Histórico, rankings y Administración. Controles y formulario apilados. Analítica en una columna, con pares de KPIs solo si caben sus etiquetas. En Modo muro, reloj y resumen arriba, críticas, mapa y cinta en una columna. |
| **768 px** | Márgenes de 24 px. Cola y detalle en dos regiones cuando tienen ancho para operar. Con selección, mapa y bitácora quedan después del detalle. El orden de tabulación sigue el orden visual. | Navegación de Administración en fila ajustable. Tablas amplias pasan a filas etiquetadas al faltar espacio. Analítica en dos columnas cuando cada gráfica conserva ejes y etiquetas legibles. Login acotado a 440 px. Muro apila críticas y mapa si no caben juntos. |
| **1024 px** | Márgenes de 24 px. Cola de aproximadamente 300 px, detalle fluido y contexto debajo del detalle. | Navegación lateral de Administración y panel de contenido. Histórico y rankings usan tabla si caben todos los campos legibles. Analítica con dos columnas. Muro distribuye mapa y críticas en dos regiones. |
| **1440 px** | Márgenes de 32 px. Tres columnas para cola, detalle y contexto, aproximadamente 320 px, espacio restante y 320 px. Resumen en la misma retícula. | Histórico y Administración con tablas y encabezados alineados. Analítica con KPIs en líneas que ajustan y gráficas en pares. Muro con resumen a todo lo ancho, mapa y críticas en paralelo, cinta al pie. |
| **1920 px** | Márgenes de 40 px. Tres columnas, con cola y contexto de hasta 380 px cada uno. El espacio extra admite telemetría y mapa más amplios. | Modo muro 1920 × 1080 con cinco KPIs en una fila, mapa dominante y críticas legibles sin superposición. Cinta de eventos en filas que ajustan. Las demás vistas conservan sus proporciones y limitan la longitud de líneas. |

Guardia conserva su punto de entrada a ≤480 px. De 481 a 767 px se mantiene una columna y una navegación de tamaño táctil, con acceso a todas las rutas apropiadas para la sesión. El formato de filas etiquetadas se decide por el ancho disponible, también en paneles estrechos dentro de un viewport amplio. Los componentes de mapa y gráficas reservan espacio y ajustan sus controles al contenedor. A zoom alto se prueba el reflujo equivalente a 320 px mediante la variante de una columna.

## Movimiento y rendimiento

Usar respuestas cortas de color u opacidad, 120–150 ms para hover, 90 ms para pulsación y hasta 200 ms al desplegar controles. El foco se marca de inmediato. Un alta puede cambiar el borde o fondo una vez, sin animar la geometría ni desplazar el contenido en edición. Con movimiento reducido el estado cambia de inmediato. En muro la cinta actualiza filas por SSE y conserva su lectura al detenerse la animación ornamental.

Reusar fuentes locales, Leaflet y uPlot. Reservar espacio para navegación, mapa, cifras y leyendas para limitar saltos al recibir SSE o cargar datos. Montar los recursos visuales de la vista efectiva y conservar los equivalentes textuales si falta mapa o gráfica. Medir CLS con una carga controlada sin red externa y tres repeticiones por ancho indicado en R12. Usar el mayor valor observado para validar el límite.

## Matriz de verificación

| Evidencia | Cobertura |
| --- | --- |
| Capturas por tema | 360 × 800, 390 × 844, 768 × 1024, 1024 × 768, 1440 × 900 y 1920 × 1080. En cada combinación, Monitoreo con detalle seleccionado, Histórico, Analítica, las cuatro secciones de Administración, Login, cierre guiado y Modo muro. A 360 y 390, capturar también las cuatro pestañas de Guardia. |
| Estados de control | Datos, carga, vacío, error, reconexión, sesión pública/monitorista/admin y teclado se verifican en sus flujos. Capturas suplementarias de Login inválido, expirado y enviando, ubicación ausente y detalle en modo solo lectura cuando se necesiten para demostrar la diferencia visual. |
| Repetibilidad | Reloj, navegación, SSE, voces y teselas controlados. Capturas sin animación decorativa. Fixtures anonimizados de Omnisource con tipos reales, textos largos y nulos. Nada de credenciales, ubicaciones de operación, nombres personales ni tráfico vivo en las capturas. |
| Revisión | Guardar la matriz en `apps/web/tests/screenshots/ui-redesign/`, con nombres por vista/estado/ancho/tema. Revisar bordes alineados, dato íntegro, primer bloque operativo, contraste, foco y ausencia de overflow. Ejecutar axe sobre los estados capturados y revisar manualmente teclado y reflujo. Registrar aprobación de las capturas antes de dar por terminada la feature. |

## Archivos afectados

`apps/web/src/` para estilos, componentes y composición de las vistas existentes. `apps/web/tests/` para pruebas de inventario, adaptación y accesibilidad y para las capturas. El criterio de diseño previo sirve para ubicar flujos y verificar paridad de datos.
