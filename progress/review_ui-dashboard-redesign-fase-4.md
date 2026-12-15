# Revisión independiente de TIV-25 · Fase 4

## Ronda 1 · 2026-12-14 · Rechazado

Revisé `c8b21d3` frente a `b3f4016`. El árbol estaba limpio al iniciar la revisión. La evidencia visual aprobada en `b6948b7` corresponde a `84ceeef`. La aprobación del usuario condiciona la integración al resultado de esta revisión.

### H1 · Una respuesta tardía de J cambia la sección tras otra navegación

**Bloqueante para R25, R41 y R43.** En Chromium, con un viewport de 1440 × 900 y la fixture local anonimizada, abrí la última fila de Monitoreo y pulsé J. Retuve la respuesta de la segunda página, hice otra acción y comprobé la URL antes y después de entregarla. Repetí la prueba desde cero para cada acción.

| Acción posterior a J | Antes de responder | Al llegar la página 2 |
|---|---|---|
| Ir a Histórico | `/history` | Abrió el detalle de la primera fila de la página 2 en Monitoreo |
| Ir a Analítica | `/analytics` | Abrió ese mismo detalle |
| Atrás del navegador | `/` | Reabrió un detalle de la página 2 |
| Elegir manualmente la primera incidencia visible | Detalle elegido | Sustituyó la elección por la primera de la página 2 |
| Cambiar a Críticas | Detalle original con `?view=critical` | Mantuvo la vista correcta |

En `apps/web/src/pages/Console.svelte`, `changePage()` (líneas 294–304) abre la fila después de esperar la respuesta. `requestPage()` comprueba el identificador de petición y publica la página. El identificador solo cambia si se pide otra página desde la misma instancia. Al desmontarse la cola o cambiar de selección, una solicitud pendiente todavía puede navegar. La prueba de control con Críticas sí lanza una petición nueva y descarta la anterior.

### Comprobaciones

- [x] **C2.** Una sola feature en curso, #25. El estado y la bitácora describen el trabajo. El arnés confirmó 22 de 27 terminadas.
- [x] **C3.** No cambian `apps/api` ni `packages`. La fase 4 introduce solo dos módulos de presentación en `apps/web/src/lib/` y sus unitarios. No hay peticiones a rutas nuevas.
- [ ] **C4.** Las pruebas de paginación y navegación no detectan H1. Los informes y registros de ejecución documentan rojo y verde. En la versión revisada hay 49 de 50 identificadores explícitos de #25. R25 tiene cobertura indirecta por las suites conservadas, como indica su verificación, pero carece de una prueba con su identificador literal.
- [x] **C5.** Encontré las 50 filas, sin celdas de trabajo pendiente. Los hashes abreviados de las filas existen en la historia de la entrega. La enmienda 1 afecta las expectativas de R21 y R37. La 2 cambia los valores de color y amplía pruebas. Las suites protegidas permanecen intactas.
- [x] **C6.** `requirements.md` aprobado el 2026-12-09 y enmiendas aprobadas el 11 y el 14. Los cuatro registros de conformidad visual están en `progress/impl_ui-dashboard-redesign.md`. La matriz contiene 164 PNG, 12 de paginación.
- [x] **C7.** Se retiraron la concatenación de páginas, la vuelta circular con J y las rutas anteriores sin contexto. No quedan módulos sin uso por la sustitución.

Comprobé además el cambio por botón a una segunda página de 25 filas en 320, 360, 481, 768, 1280, 1440 y 1920 px. Con movimiento reducido, el primer enlace conservó el foco y se vio entero en los siete anchos. Las esquinas superior e inferior quedaron disponibles para el puntero y no se desbordó el documento.

### Ejecución independiente

Ejecuté `./init.sh` sobre la entrega limpia. Al confirmar H1 detuve la unidad de usuario `tive-phase4-reviewer` para liberar los puertos. La suite quedó incompleta y no hay aprobación técnica en esta ronda. No hubo cambios de PNG que restaurar.

```text
apps/web pretest: ✓ built in 6.56s
apps/web test: ℹ pass 101
apps/api test: ℹ pass 479
apps/web test: Running 263 tests using 1 worker
apps/web test: ✓ 19 tests/audible-alerts.spec.ts:239:3
```

## Ronda 2 · 2026-12-15 · Aprobado

Revisé la entrega `84c44c1` en `TIV-25-fase-4`. El árbol estaba limpio en `9d2212c` al arrancar mi verificación a las 09:48 EST. Mientras corría la suite, el coordinador corrigió en `4894501` los tres separadores de R48–R50 para que los leyera el validador. Comprobé ese cambio de puntuación y ejecuté `bash scripts/validate-feature-gates ui-dashboard-redesign done` con salida 0. La implementación, las pruebas y su configuración se mantuvieron intactas.

### H1 resuelto · R25, R41 y R43

En `66b8ed9`, el efecto que observa la selección invalida el salto en curso al cambiar de incidencia o desmontar la cola. La respuesta debe coincidir con el identificador vigente antes de sustituir las filas, abrir una incidencia o mover el foco tras el siguiente ciclo de renderizado.

Repetí la prueba con una sonda propia en Chromium a 1440 × 900, con datos simulados y sin llamadas externas. Retuve el GET del salto, navegué, dejé llegar la respuesta y comparé la URL y los enlaces de las filas antes y después de recibirla. Ejecuté los nueve escenarios sobre una compilación aislada de `c8b21d3` y sobre el build de la suite independiente.

| Acción mientras se espera la respuesta | Versión anterior | Entrega corregida |
|---|---|---|
| J y navegación a Histórico, a Analítica, Atrás o selección de otra fila | Se perdió el destino en los cuatro casos | Cuatro destinos y listas conservados |
| J y cambio a Críticas | Se conservó el filtro | Se conservó el filtro |
| J y paso por Histórico para regresar a Monitoreo | Se abrió el detalle tardío | Se mantuvo Monitoreo |
| K y selección de otra fila o Atrás | Se perdió el destino en ambos casos | Ambas navegaciones conservadas |
| Siguiente y selección de otra fila | Se sustituyó la lista | Lista y destino conservados |

La versión anterior falló en ocho de nueve escenarios. La corregida pasó los nueve. También pasaron los seis casos versionados de `ui-queue-pages.spec.ts` que cubren H1, incluidos los de foco y conservación de la página.

### Comprobaciones de cierre

- [x] **C2.** #25 es la única tarea en curso. El arnés validó 22 de 27 terminadas antes del cierre administrativo.
- [x] **C3.** No hay diferencias en `apps/api` ni en `packages` respecto de `main`. Las funciones de URL y cursor son módulos puros de presentación. No se incorporaron dependencias de infraestructura.
- [x] **C4.** Confirmé R1–R50 en los nombres de las pruebas de #25, incluido R25. Los informes documentan la ejecución en rojo previa a la implementación. La historia contiene cambios de pruebas por separado y commits que agrupan algunas pruebas con su implementación, incluido H1. La comparación entre versiones confirmó la regresión.
- [x] **C5.** Las 58 filas de trazabilidad incluyen los 50 requisitos y ocho entradas de enmienda. No quedan celdas pendientes. Comprobé los 72 hashes distintos de la columna de commits contra la historia de la entrega, los archivos de prueba y las referencias de requisitos. El cambio de R21, el generador R37 y los colores coinciden con las enmiendas aprobadas. La fase 4 conserva las suites protegidas.
- [x] **C6.** La especificación tiene estado aprobado, con conformidades del 9, 11 y 14 de diciembre. Las cuatro fases tienen registro de conformidad. La aprobación de las 164 capturas figura en `b6948b7`.
- [x] **C7.** La cola utiliza la pila de cursores y los constructores de rutas. Se retiraron la concatenación de filas, la vuelta circular de J y el retorno fijo que perdía filtros.

### Evidencia visual

Comparé los 164 PNG de la matriz con la versión aprobada. Coincidieron todos los nombres y dimensiones. De ellos, 88 fueron idénticos y 76 variaron como máximo en el 0,410 % de sus píxeles RGB. Los recortes inspeccionados muestran diferencias en el dibujo de flechas, los ejes de gráficas y la tipografía del mapa. De las 12 vistas nuevas, diez fueron idénticas y las dos de Histórico con detalle cambiaron menos del 0,075 % de píxeles. Verifiqué la gráfica y el mapa con el marcador visible.

Fuera de la matriz hubo diferencias en 15 imágenes auxiliares. En `main-sesion-oscuro.png` se repitió la captura durante la carga que ya documentó el implementador. Las comprobaciones previas de sesión, acciones y gráfica pasaron. Restituí exclusivamente los PNG regenerados por mi ejecución y verifiqué que la matriz coincide con `84ceeef`.

### Verificación independiente

Ejecuté `./init.sh` sin argumentos, en un espacio de red aislado con los puertos de la suite reservados y PostgreSQL 18 local. Usé Node 26.15.0, pnpm 12.26.0 y el Oxfmt del lockfile bajo QEMU por compatibilidad con el procesador. La unidad de usuario `tive25-review-final` terminó con código 0. Pasaron 1111 pruebas. Este es el extracto de la ejecución.

```text
apps/web pretest: ✓ built in 5.52s
apps/web test: ℹ pass 101
apps/api test: ℹ pass 479
apps/web test:   269 passed (12.0m)
ℹ pass 54
apps/web test:integration: ℹ pass 0
apps/api test:integration: ℹ pass 204
ℹ pass 4
✅ Tests pasados (848 s)
Finished in 39192ms on 453 files using 4 threads.
✅ Lint sin errores
apps/web typecheck: svelte-check found 0 errors and 0 warnings
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```
