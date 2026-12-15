# Entrega de TIV-29 · Supervisión de alertas Tive

El usuario aprobó R1–R12 el 15 de diciembre de 2026. Se integraron la proyección de las reglas, las lecturas por lotes y la sección de Administración. Los resultados de cada ejecución están acotados a su sesión. Dos inicios de sesión del mismo administrador en el mismo segundo reciben cookies distintas. La cuenta operativa del gestor permanece intacta.

## Verificaciones focalizadas

- Los tests de ejecución y transporte comprueban el aislamiento entre cuentas, las lecturas parciales, la continuación y la revocación de permisos. Las pruebas de dominio incluyen 12 alertas agrupadas en seis coincidencias, repeticiones entre fuentes y una etapa de viaje ambigua.
- Las rutas rechazan los permisos insuficientes y las selecciones erróneas. Una petición de otro origen devolvía 403 y además retiraba los resultados de una sesión válida. El ajuste conserva los resultados cuando el rol sigue autorizado.
- La navegación de Administración conserva sus cuatro destinos anteriores y añade una quinta sección. Se actualizó la expectativa de cantidad y se verificó la presentación en tres anchos y dos temas.
- Se reprodujo una discrepancia de nombre accesible con axe en las tarjetas. Se eliminaron etiquetas que ocultaban parte del texto de los botones. Pasaron las ocho pruebas de navegador, incluidas las combinaciones a 360, 768 y 1440 px, la navegación con teclado y el descarte de respuestas tardías. Revisión manual complementaria de las cuatro vistas con el servidor Hono en memoria y un lector simulado. La [guía](../docs/tive/supervision.md) incluye capturas sintéticas.
- Se utilizaron dos copias de trabajo con la plantilla de entorno y dos bases de datos PostgreSQL independientes. No se solicitó información a cuentas reales.

## Incidencias durante la verificación

Se reiniciaron las suites tras la corrección de accesibilidad. Una ejecución de verificación terminó con señal de interrupción y se retomó en un servicio aislado del usuario.

Una ejecución de Playwright falló en el caso de #25 que mantiene en vuelo la petición de la tecla K mientras se abre otra fila. Se esperaba la fila 27 y se obtuvo la 2. El caso aislado pasó cinco veces. En una copia temporal se demoró 10 ms el interceptor y se comprobó que la prueba había retirado la espera al recibir el evento de red, antes de que el interceptor la capturara. Se reprodujo exactamente la misma diferencia de filas. En `fd0983a` el interceptor confirma la captura antes de liberar la espera. La misma prueba con demora pasó. La corrección se limita al entorno de prueba, conserva todas las aserciones y no añade temporizadores al código versionado.

Las dos ejecuciones sobre `fd0983a` pasaron las 277 pruebas de navegador, incluida la paginación corregida. La verificación de importaciones detectó una referencia relativa entre directorios en la prueba de supervisión. Se cambió solo la importación de tipos a `@/lib/supervision-types.ts` en `707f0c7`. Las 54 pruebas de raíz y la comprobación de formato de los archivos modificados pasaron antes de repetir la verificación completa.

Una repetición detectó otra carrera en el test de orden de las secciones de Administración. `allTextContents()` se ejecutaba antes de que el servidor respondiera y el índice de «Usuarios y roles» era -1. El commit `8b2cc73` espera con Playwright los cinco enlaces antes de leerlos. Conserva las posiciones de las cuatro secciones originales y comprueba también el quinto enlace nuevo. No se alteró la aplicación.

## Resultado final

`./init.sh` sobre `8b2cc73` terminó con estado 0. Pasaron 525 pruebas unitarias de API, 105 de web, 277 de Playwright, 54 de raíz, 204 de integración de API y cuatro de integración de raíz. Son 1.169 pruebas sin omisiones, 35 más que en la entrega anterior. El build de Vite, Oxfmt y los chequeos de tipos pasaron. Svelte registró cero errores y advertencias. El entorno de prueba no modificó el servidor operativo.
