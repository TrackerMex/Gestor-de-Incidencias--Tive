---
feature: "web-dashboard"
status: draft
tags: [harness, spec]
---

# Tareas — [[web-dashboard]]

> Ejecutar tras el gate humano. Cada prueba empieza con su R-id. Actualizar
> [[traceability]] por requisito conforme a [[../../docs/specs|specs]].

## R1 — SPA y workspace

- [ ] (1) Test rojo de build, carga directa del detalle y regreso a la lista con Playwright en Chromium.
- [ ] (2) Incorporar el paquete, sus scripts, el proxy de todo `/api`, historial y fallback de SPA. Integrar la instalación de Chromium en la verificación completa de `init.sh` y preparar su entorno de CI.
- [ ] (3) Refactorizar la composición del cliente y repetir build, typecheck y tests.

## R2 — Lectura pública de los datos locales del webhook

- [ ] (1) Test rojo con las cuatro rutas sin sesión. Para listados, detalle y telemetría, contrastar las mismas respuestas con sesión válida de ambos roles. Comprobar IDs, alertas, dirección y coordenadas exactas sin login y ausencia de credenciales o auditoría. Usar un cliente Tive que falla si se invoca.
- [ ] (2) Montar un contrato local único de lectura pública y dejar las operaciones que usan la API de Tive tras la frontera de #9.
- [ ] (3) Refactorizar la selección de campos con pruebas verdes y conservar la frontera con #9.

## R3 — Filtro, orden y cursor de incidencias

- [ ] (1) Test rojo de integración con los tres estados, fechas iguales y submilisegundos, página vacía, dos páginas consecutivas del mismo filtro sin duplicados y una alerta con ambas fases que conserve una sola fila.
- [ ] (2) Añadir consulta parametrizada y cursor sobre par fecha–UUID.
- [ ] (3) Refactorizar el mapeo y comprobar límite por defecto, fin de lista y estabilidad del orden.

## R4 — Detalle de la incidencia

- [ ] (1) Test rojo de detalle para UUID local existente, con estados operativos y fechas UTC normalizadas, cierre null o no nulo, tipo, cada fase de alerta sin sesión, IDs públicos y una condición cerrada cuya incidencia sigue en `open`. Cubrir también ausencia de alerta.
- [ ] (2) Consultar la incidencia y las fases asociadas, y exponer el detalle público.
- [ ] (3) Reutilizar el resumen público de lista en el detalle y volver a ejecutar ambos contratos.

## R5 — Telemetría acotada y ubicación exacta

- [ ] (1) Test rojo con dispositivos distintos, envíos iguales o distintos con ambos IDs presentes, null en un solo lado y null en ambos, fechas en ambos extremos, rango por defecto, más de 1000 lecturas, null, cero y coordenadas inválidas. Afirmar que una coordenada con más de dos decimales y su dirección se devuelven intactas sin sesión y con sesión. Incluir un caso donde la ubicación válida más reciente caiga fuera de los 1000 puntos presentados.
- [ ] (2) Resolver el ámbito desde la incidencia, consultar el rango y mapear puntos y ubicación.
- [ ] (3) Refactorizar la conversión numérica y confirmar la consistencia del rango y la precisión de la ubicación.

## R6 — Validación y errores de lectura

- [ ] (1) Test rojo con estado/límite/cursor inválidos, cursor de otro filtro, UUID mal formado, UUID inexistente, extremos incompletos o rango inválido y error de Postgres.
- [ ] (2) Validar los parámetros y mapear resultados a 400, 404 y 503 con códigos fijos.
- [ ] (3) Refactorizar la traducción HTTP y verificar ausencia de detalles internos.

## R7 — Lista y filtro navegable

- [ ] (1) Test rojo de Playwright al cambiar filtro, cargar otra página, volver con historial y recibir una respuesta tardía. Afirmar que «Abierta · condición cerrada» aparece y permanece en el filtro de abiertas. Verificar IDs sin sesión y la fecha de apertura en `America/Mexico_City` con una fecha UTC que cae el día anterior en México.
- [ ] (2) Conectar el listado a parámetros de URL, aplicar el formateador de hora de México y proteger la aplicación de respuestas frente a cambios de ruta.
- [ ] (3) Refactorizar navegación y estados derivados con tests verdes.

## R8 — Mapa y gráficas del detalle

- [ ] (1) Test rojo de detalle con coordenadas disponibles y ausentes, temperatura en °C, series adicionales, cero, huecos, aviso de truncado y hora de México en fechas del detalle, eje temporal, tooltip y resumen. Probar con el navegador en otra zona y un instante que cambia de fecha al pasarlo a México. Verificar IDs y fases de alerta sin sesión, marcador exacto, dirección pública, atribución visible y teselas simuladas sin red externa.
- [ ] (2) Montar Leaflet con teselas de OpenStreetMap y atribución visible, y uPlot con selector y formateador `America/Mexico_City` para la presentación de instantes UTC.
- [ ] (3) Refactorizar los adaptadores visuales y comprobar el desmontaje al salir del detalle.

## R9 — Señales SSE de cambios confirmados

- [ ] (1) Test rojo de migración y SSE con dos clientes. Comprobar `ready`, mantenimiento con reloj controlado, commit y rollback sobre ambas tablas, un lote de varias filas, una sentencia sin filas afectadas, pérdida del canal y liberación al desconectar.
- [ ] (2) Generar la migración personalizada Drizzle con triggers `FOR EACH STATEMENT` y cablear la escucha compartida y el transporte Hono.
- [ ] (3) Refactorizar la suscripción y cierre de recursos. Ejecutar contra Postgres migrado desde #2 y verificar que las señales carecen de datos identificativos.

## R10 — Actualización y recuperación sin recargar

- [ ] (1) Test rojo de Playwright con alta o cambio de estado, nueva lectura, una invalidación durante consulta, desconexión con un cambio perdido y reconexión. Verificar filtro, ruta y número de navegaciones del documento.
- [ ] (2) Implementar la reconsulta agrupada, refresco de la ruta actual y reconciliación al recibir `ready`.
- [ ] (3) Refactorizar la coordinación de consultas y probar la recuperación desde una página vacía bajo el mismo filtro.

## R11 — Carga, vacío, error y reintento

- [ ] (1) Test rojo con respuestas demoradas, lista vacía, 404, serie sin datos, fallo de fetch y fallo de teselas. Afirmar los cinco textos de R11 y el botón «Reintentar».
- [ ] (2) Mostrar estados diferenciados, reintento y último resultado disponible cuando corresponda.
- [ ] (3) Refactorizar la presentación de errores y confirmar que el fallo del mapa no bloquea el detalle.

## R12 — Teclado y ancho móvil

- [ ] (1) Test rojo de Playwright con navegación por teclado a 360 px, foco visible, nombres accesibles, representación textual y ausencia de desplazamiento horizontal.
- [ ] (2) Incorporar controles semánticos y adaptar el layout y el tamaño de las visualizaciones.
- [ ] (3) Refactorizar estilos y ejecutar la suite del navegador y las comprobaciones del harness.
