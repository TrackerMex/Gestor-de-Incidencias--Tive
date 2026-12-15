# Revisión independiente de TIV-29 · Supervisión de alertas Tive

**Fecha** 15 de diciembre de 2026 · **Versión** `8b2cc73` · **Base** `8c25805`

**Veredicto** APROBADO. Revisé los doce requisitos y el [registro de implementación](impl_tive-alert-supervision.md). La prueba independiente utilizó un árbol de trabajo aislado, el archivo de ejemplo y una base de PostgreSQL exclusiva. No se hicieron consultas a cuentas reales.

## Controles del proyecto

- [x] C1. `./init.sh` completo finalizado con código 0. El build de Vite se ejecutó en el paso previo a los tests web.
- [x] C2. TIV-29 es la única tarea en curso, con sus decisiones registradas en `progress/current.md`. La validación del estado del repositorio pasó antes del cierre.
- [x] C3. El dominio evalúa reglas y agrupa observaciones sin dependencias de infraestructura. La aplicación utiliza el puerto de lectura y las rutas componen los controles de acceso y el almacenamiento efímero.
- [x] C4. R1–R12 tienen pruebas identificadas. Los commits de pruebas `f701a66`, `e9f895c`, `fbdcc6f`, `d8f4024` y `8c85bc8` preceden a las implementaciones respectivas.
- [x] C5. Comprobé la correspondencia de las doce filas de [trazabilidad](../specs/tive-alert-supervision/traceability.md) con nombres de tests y commits. Pasó `bash scripts/validate-feature-gates tive-alert-supervision done`.
- [x] C6. La especificación aprobada en `adc92dd` conserva R1–R12 con la aprobación humana fechada.
- C7 no aplica. Se conserva el uso independiente de la CLI de TIV-28 y los cuatro destinos anteriores de Administración.

## Comprobaciones adicionales

- Ensayé la composición real de Hono con sesiones firmadas y un transporte simulado. Las 114 solicitudes simuladas cubrieron dos cuentas, una denegación de Tive, la paginación de 101 dispositivos y la continuación de la consulta manteniendo el intervalo de 24 horas. La cuenta accesible pasó de parcial a completa. La otra permaneció sin acceso.
- Comprobé que una regla del tramo no se atribuye al dispositivo. Dos alertas distintas repetidas en las dos fuentes REST produjeron un grupo de dos. Verifiqué la ausencia de campos privados en el resultado y el descarte del informe al cerrar sesión.
- Reproduje con axe la discrepancia de nombres accesibles en `7191661`. Tras `796dfa0`, verifiqué el detalle desplegado con teclado a 360 px en claro, 768 y 1440 px en oscuro, sin infracciones detectadas ni desbordamiento horizontal. La suite de la entrega comprobó la vista en las seis combinaciones.
- Interrumpí ejecuciones preliminares para incorporar la corrección de accesibilidad y la sincronización de las pruebas de navegación. La ejecución de `fd0983a` pasó los 277 tests de navegador y falló por el import relativo de tipos en la prueba de supervisión. `707f0c7` lo corrigió con el alias del proyecto. El ensayo posterior se interrumpió al actualizar la espera de los cinco enlaces en Administración. En la versión final verifiqué las aserciones originales, los cinco destinos y el cambio de sección con peticiones en vuelo.
- Se descartaron en el árbol de revisión únicamente las capturas regeneradas por Playwright.

## Resultado de la ejecución completa

Pasaron 1.169 pruebas, sin omisiones. Las 525 unitarias de la API, 105 unitarias web, 277 de Playwright y 54 unitarias de raíz se complementan con 204 de integración de la API y cuatro de integración de raíz.

```text
apps/web pretest: ✓ built in 6.47s
apps/web test:   277 passed (13.4m)
✅ Tests pasados (948 s)
All matched files use the correct format.
✅ Lint sin errores
apps/web typecheck: svelte-check found 0 errors and 0 warnings
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```
