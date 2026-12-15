# TIV-25 · Fase 4 · Cola paginada, filtros y paleta de Tracker México GPS

2026-12-14. Versión integrada de la aplicación para las pruebas del implementer, `5ef6802`.

## Cambios y requisitos

- `5ef6802` · R38–R43. En `apps/web/src/pages/Console.svelte`, una navegación de página pide solo la lista. Mientras llega conserva las filas actuales y evita avanzar dos veces. La pila de cursores se publica al confirmar la respuesta. El contador, el foco y el recorrido con J/K siguen la página confirmada.
- `apps/web/src/lib/queue-pages.ts` y sus unitarios cubren la pila, el retroceso si se vacía una página y el regreso al inicio si se rechaza el cursor (R38 y R42). Cada petición compara su id antes de modificar la cola. Los campos pendientes de aplicar quedan separados de la consulta de la URL.
- `apps/web/tests/ui-queue-pages.spec.ts` · siete pruebas de R38–R43, con tres páginas de 25, 25 y 10 filas, ambos temas y anchos de 320 a 1440 px. El selector de solicitudes cuenta a partir del primer avance porque la señal SSE inicial también pide la página 1. Se comprueba explícitamente el cursor ausente al volver al inicio.
- `5fdfabe` y `5ef6802` · R41 y R44–R47. `App.svelte` conserva la cola al abrir el detalle a más de 480 px. `Console.svelte` usa las rutas de `lib/queue-url.ts` para las filas, atajos, filtros, selección automática, píldora de altas y regreso al listado. [Pruebas de rutas y medición de tráfico](impl_ui-dashboard-redesign-rutas.md). En la sonda de 1024 × 800 las peticiones de apertura pasaron de 16 a 5 y las de regreso de 12 a 1.
- `c5b8668` · R21. Se exige el prefijo de página en la línea de criterio con más de una página.
- `3ae8764` · R32, R33 y R37. Se añaden 12 capturas de la segunda página y la comprobación de reflujo a 320 px.
- `30b82b9` · R48–R50. Tokens y pruebas de los colores de marca para ambos temas.

## Pruebas dirigidas

Los dos unitarios fallaron primero por ausencia de `queue-pages.ts`. Los siete e2e fallaron sobre la versión anterior por falta de paginación o por navegación circular. En el primer pase de implementación se corrigieron los espacios entre fragmentos Svelte de la línea de criterio, el recuento de la señal de arranque de la fixture y el estrechamiento de tipos de TypeScript en dos expresiones derivadas.

Tras restaurar las versiones del lockfile (Playwright 1.65.2), pasaron los dos unitarios y los siete e2e de paginación. Las pruebas de rutas, ambas R21, el reflujo de página 2 y la generación de sus 12 capturas pasaron por separado. La regresión dirigida de R7, R10, R11 y `ui-console` se interrumpió para ceder sus puertos a la suite completa.

## Entrega integrada

El primer `./init.sh` se interrumpió cuando se cerró el proceso temporal de Docker. Se registró `ECONNREFUSED` contra Postgres en los casos 33, 34, 37 y 38. Docker se volvió a iniciar como servicio del usuario y Postgres pasó su comprobación de salud. La nueva ejecución completa arrancó a las 14:02:44 de Nueva York y superó los cuatro casos sin cambios en los tests.

El código de la aplicación es el de `5ef6802`. Durante las pruebas, `ac396ae` ajustó la espera en la captura de la gráfica y de las teselas del detalle. El listado de Playwright de la ejecución completa conservaba los números de línea anteriores, por lo que se programó una comprobación dirigida adicional de esos generadores sobre el mismo build.

[Colores, medición de CLS y capturas de la matriz](impl_ui-dashboard-redesign-matriz.md). La comprobación R34 del build integrado pasó a 390 y 1440 px en Monitoreo, Histórico, detalle y Analítica.

## Alcance de los cambios

- R35. `git diff --name-only main...HEAD -- apps/api packages` vacío. Frente a la fase 3, las únicas adiciones en `apps/web/src/lib` son `queue-pages.ts`, `queue-url.ts` y sus dos unitarios. La prueba de rutas de R35 y R38 verifican tanto los endpoints de carga como el uso de la lista sin pedir de nuevo conteos, KPI o gráfica al paginar.
- R36. Frente a `fc81b7b` se añaden los dos ficheros e2e de la cola. En las expectativas de `ui-dashboard-redesign.spec.ts` cambian el texto de R21 y la tabla de colores de la enmienda 2. `ui-redesign-b.spec.ts` añade las vistas paginadas, el reflujo de 320 px y las esperas de la gráfica y el mapa. R36 pasó sin lectura del CSSOM.

## Resultados

- Vite compiló el tablero en 5,20 s. `pnpm test` y `pnpm test:integration` pasaron en la segunda ejecución de `./init.sh`, 800 s en conjunto. 479 unitarios y 204 integraciones en la API, 101 unitarios y 263 e2e en la web, 54 unitarios y 4 integraciones en la raíz. Las 1105 pruebas pasaron sin modificar las suites protegidas de R25.
- La repetición sobre el mismo build con `ac396ae` pasó 15/15 en 1,4 min. Se comprobó la carpeta y se generaron de nuevo los estados de Monitoreo con la gráfica, del detalle de escritorio con el mapa y de la segunda página en ambos temas. El commit `84ceeef` incluye las 164 imágenes de matriz, entre ellas las 12 nuevas, y 22 capturas de otras pruebas.
- Lint correcto en los 453 archivos. Se ejecutó el Oxfmt del lockfile con emulación QEMU por compatibilidad de CPU en esta máquina. Typecheck de la API, la web y la raíz correctos. Svelte sin errores ni advertencias. La unidad de usuario `tive-phase4-implementer` terminó con `Result=success` y `ExecMainStatus=0`.

## Para el reviewer

Ejecutar `./init.sh` independientemente sobre la entrega, incluido el generador de `ac396ae`, y revisar la matriz de 164 capturas. La aprobación visual humana se registra por separado. No se añadieron variables de configuración de la aplicación.

## Correcciones tras la revisión, ronda 1

**H1 · R25, R41, R43 · `66b8ed9`.** La respuesta de un salto solicitado con J se aplicaba aunque se hubiera desmontado la cola o cambiado la selección durante la espera. El identificador de petición protegía los cambios de consulta, pero salir de la sección y cambiar solo el detalle no lanzan otra petición de lista que lo invalidara.

- Se reprodujo con la sonda de la revisión sobre `c8b21d3`. Cuatro de los cinco destinos se sobrescribían. El filtro Críticas sí se conservaba.
- Antes de corregir el componente fallaron los seis casos nuevos `R25 R41 R43 (#25)` de `apps/web/tests/ui-queue-pages.spec.ts`. Retienen el GET de paginación y comprueban J seguido de Histórico, Analítica, Atrás o clic de fila, K seguido de clic y «Siguiente» seguido de clic con foco. Verifican el destino, la página confirmada al permanecer en la cola y, con botón, el foco de la fila elegida.
- La limpieza del efecto de la selección descarta la paginación en curso cuando cambia la incidencia o se desmonta la consola. Se comprueba la vigencia del salto antes de navegar y después de esperar al DOM para mover el foco. La recarga completa mantiene su ciclo independiente. No cambian el marcado, los estilos, el contrato HTTP ni los módulos de rutas.
- Con la corrección, la sonda de revisión sobre el build nuevo mantuvo los cinco destinos y pasaron los 17 e2e dirigidos de rutas y paginación, incluidos los seis casos nuevos.

### Verificación posterior a H1

1. En el primer intento, `r11-states.spec.ts` encontró el puerto 57214 ocupado por una conexión cliente en `TIME-WAIT` con destino 57255. Los cinco casos pasaron en una red local aislada con esos puertos reservados para los servidores de pruebas.
2. En el segundo intento pasaron los 269 e2e. El test de webhook local rechazó el nombre de host de la puerta de enlace del espacio de red, pese a que Postgres seguía en el mismo equipo. Se verificó con éxito el reenvío TCP en 127.0.0.1:5432 al Postgres local de Docker, manteniendo la URL del proyecto y la comprobación de localidad.
3. Se ejecutó de nuevo `./init.sh` con esa red aislada, sin alterar configuración ni tests para resolver los problemas de entorno. Superó las 1111 pruebas en 796 s. API 479 unitarios y 204 de integración, web 101 unitarios y 269 e2e, raíz 54 unitarios y 4 de integración.

4. El build de Vite, lint y typecheck también pasaron. Svelte informó cero errores y cero advertencias. La ejecución completa del implementer sobre la corrección `66b8ed9` terminó con `ExecMainStatus=0`.

### Evidencias de imagen

La comprobación de las regeneraciones incluyó dimensiones y zonas de píxeles distintos, con inspección visual de gráfica, mapa y consola con sesión. Las variaciones menores de renderizado, por ejemplo en los textos de ejes de las gráficas, no justificaron sustituir las 164 capturas aprobadas de `84ceeef`. La matriz se conserva sin diferencias frente a ese commit.

En los PNG auxiliares, fuera de la matriz, `3e26bb0` conserva la sesión clara con KPI, cola, detalle y mapa cargados. La sesión oscura de `84ceeef` ya mostraba todos los datos. La prueba de las capturas auxiliares puede escribir un estado de carga intermedio porque vuelve a leer la vista al hacer la captura. Tras las comprobaciones se conservan ambas vistas completas.
