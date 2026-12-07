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

## R2 — Lectura pública y proyección mínima

- [ ] (1) Test rojo con las cuatro rutas sin sesión y filas con marcadores sensibles. Probar la sesión válida de ambos roles mediante un contexto controlado y verificar el cambio de proyección, incluidos tipo de alerta, identificadores, direcciones y precisión. Usar un cliente Tive que falla si se invoca.
- [ ] (2) Montar las rutas de acceso público y las dos proyecciones según el estado de sesión, con frontera para integración de #9.
- [ ] (3) Refactorizar la selección de campos con pruebas verdes y conservar la frontera con #9.

## R3 — Filtro, orden y cursor de incidencias

- [ ] (1) Test rojo de integración con los tres estados, fechas iguales y submilisegundos, página vacía, dos páginas consecutivas del mismo filtro sin duplicados y una alerta con ambas fases que conserve una sola fila.
- [ ] (2) Añadir consulta parametrizada y cursor sobre par fecha–UUID.
- [ ] (3) Refactorizar el mapeo y comprobar límite por defecto, fin de lista y estabilidad del orden.

## R4 — Detalle de la incidencia

- [ ] (1) Test rojo de detalle para UUID local existente, con estados operativos y fechas UTC normalizadas, cierre null o no nulo, tipo de alerta y una condición cerrada cuya incidencia sigue en `open`.
- [ ] (2) Consultar la incidencia y exponer el objeto público.
- [ ] (3) Reutilizar la proyección de lista y volver a ejecutar ambos contratos.

## R5 — Telemetría acotada y ubicación aproximada

- [ ] (1) Test rojo con dispositivos distintos, envíos iguales o distintos con ambos IDs presentes, null en un solo lado y null en ambos, fechas en ambos extremos, rango por defecto, más de 1000 lecturas, null, cero y coordenadas inválidas. Comparar la precisión y la dirección de una lectura con y sin sesión. Incluir un caso donde la ubicación válida más reciente caiga fuera de los 1000 puntos presentados.
- [ ] (2) Resolver el ámbito desde la incidencia, consultar el rango y mapear puntos y ubicación.
- [ ] (3) Refactorizar la conversión numérica y confirmar la consistencia del rango y la precisión de la ubicación.

## R6 — Validación y errores de lectura

- [ ] (1) Test rojo con estado/límite/cursor inválidos, cursor de otro filtro, UUID mal formado, UUID inexistente, extremos incompletos o rango inválido y error de Postgres.
- [ ] (2) Validar los parámetros y mapear resultados a 400, 404 y 503 con códigos fijos.
- [ ] (3) Refactorizar la traducción HTTP y verificar ausencia de detalles internos.

## R7 — Lista y filtro navegable

- [ ] (1) Test rojo de Playwright al cambiar filtro, cargar otra página, volver con historial y recibir una respuesta tardía. Afirmar que «Abierta · condición cerrada» aparece y permanece en el filtro de abiertas.
- [ ] (2) Conectar el listado a parámetros de URL y proteger la aplicación de respuestas frente a cambios de ruta.
- [ ] (3) Refactorizar navegación y estados derivados con tests verdes.

## R8 — Mapa y gráficas del detalle

- [ ] (1) Test rojo de detalle con coordenadas disponibles y ausentes, temperatura en °C, series adicionales, cero, huecos, aviso de truncado y texto exacto de fecha UTC en el tooltip y resumen. Verificar los campos operativos del detalle con sesión, la atribución visible y la simulación de teselas sin red externa.
- [ ] (2) Montar Leaflet con teselas de OpenStreetMap y atribución visible, y uPlot con selector y formato UTC.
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
