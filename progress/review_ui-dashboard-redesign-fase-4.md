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
