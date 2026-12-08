# impl: ui-extensions (#17, TIV-17)

Fecha: 2026-12-08

## Fase autónoma, antes de la integración de #16

## Archivos creados

- `apps/web/src/pages/Wall.svelte`. Muro público con reloj de México, cinco KPIs, mapa, críticas y cinta de eventos.
- `apps/web/src/components/OpenAlertsMap.svelte`. Mapa compartido con Guardia, teselas OSM, leyenda y alternativa textual.
- `apps/web/src/components/GuidedCloseDialog.svelte`. Diálogo nativo, protocolo, resultados y notas, con la acción de resolución existente.
- `apps/web/src/pages/GuardMobile.svelte`. Tarjetas y aviso de críticas, mapa, Histórico y Turno.
- `apps/web/src/lib/`. Proyecciones, cola de actualización, navegación móvil y borrador de resolución. Las pruebas nuevas están en `ui-extensions.test.ts`.

## Archivos modificados

- `apps/web/src/lib/api.ts`. Señal de cancelación opcional en las lecturas que usan las vistas nuevas. Se conservan las rutas y las firmas de llamada existentes.

## Cobertura de esta entrega

| Requisitos | Evidencia y alcance |
| --- | --- |
| R1–R3 | Composición pública de sala sin controles, reloj independiente del SSE y KPIs de #14. La prueba `R2 R3` verifica la medianoche de México, el orden y los ceros. Quedan el montaje y la comprobación del viewport de sala. |
| R4–R6 | Mapa y críticas desde ambos estados abiertos, paginación, coordenadas exactas y lecturas de ubicación acotadas. Cinta de tres eventos con altas, fases y simulaciones, sin datos de operativa. Pruebas `R4 R11`, `R5` y `R6` de paginación, fallo aislado, deduplicación, relectura y cancelación. Las vistas consumen señales del controlador compartido cuando se monten. |
| R7–R10 | Modal autorizado con resultado inicial aprobado, cuatro opciones, notas obligatorias y protocolo completo aunque queden pasos pendientes. La clave se reutiliza en un reintento incierto idéntico. Pruebas `R7 R8 R13`, `R9` y `R10` de permisos, payload, clave y destino de foco. El comportamiento nativo del foco y las guardias de sesión se verificarán en la pantalla integrada. |
| R11–R13 | Vista hasta 480 px, controles de 44 × 44 px, CTA solo para incidencia sin atender y operador autorizado, Histórico inicial de resueltas y filtros públicos conservados. Pruebas `R4 R11`, `R11 R12` y `R12 R13`. Se reutilizan las operaciones existentes y se omite «Consultar en Tive» según la decisión humana. |
| R14–R16 | Tipado, compilación y unitarios de esta entrega. Pendientes los E2E integrados, axe, capturas y comparación visual. |

## Decisiones de diseño

- Las vistas consumen `reloadToken` y `streamStatus` del anfitrión. No abren conexiones SSE propias. Las lecturas de un panel se agrupan y se cancelan al salir.
- Guardia reutiliza la lista histórica vigente por defecto. Su ranura `history` permite montar el Histórico de #16 con el mismo filtro y la misma navegación cuando se integre.
- El diálogo usa `postResolve` y devuelve el recibo mediante `onResolved` para que la consola actualice la resolución local y su sincronización por separado. Mantener el componente montado mientras la petición esté en curso permite que Escape cierre el diálogo sin perder el recibo.

## Verificación

- `pnpm install` completado sin cambios en el lockfile.
- `node --test 'src/**/*.test.ts'` desde `apps/web`. 51 pruebas pasaron, incluidas 9 nuevas.
- `pnpm --filter @tive/web typecheck`. Svelte y TypeScript en verde, sin avisos.
- Vite compiló en memoria `Wall.svelte`, `GuardMobile.svelte` y `GuidedCloseDialog.svelte` como entradas independientes.
- `./init.sh --harness-only` en verde. No se ejecutaron los E2E ni se generaron capturas en esta fase.

## Pendientes registrados al cierre de la fase autónoma

- Después de #16, montar `/muro` y el indicador, enlazar el token y estado del SSE y suspender el audio y los atajos de consola en muro.
- Montar Guardia en la navegación operativa y enlazar su `href`, sesión, navegación e Histórico con #16. Restaurar la pestaña al volver del detalle.
- Montar el diálogo desde el botón y el atajo de cierre de #16, entregar el estado y protocolo de la incidencia, refrescar al recibir el recibo o un conflicto y coordinar el foco con login.
- Ejecutar E2E, axe, capturas y comparación con la maqueta según R14–R16. Registrar los hashes de trazabilidad tras los commits del leader.


## Integración sobre #16 (79150e4)

- **R1–R6.** La cabecera y el pie enlazan a `/muro`. El marcador anterior de `/wall` muestra el mismo muro para conservar enlaces existentes. El muro utiliza el indicador real y el SSE compartido. Al entrar se cancela el audio en curso y se descarta su cola. Al regresar se vuelve a tomar una base de altas sin reproducir lo que ocurrió en el muro. La consola y sus atajos se desmontan en esa vista.
- **R7–R10.** «Resolver incidencia» y `C` abren el mismo diálogo con «Resuelta con el responsable» preseleccionada. El cierre usa la acción de #10. La consola se refresca al confirmar o recibir un conflicto, y el borrador se conserva cuando corresponde. Tab y Mayús+Tab circulan dentro del diálogo. Cancelar y Escape recuperan el foco o lo devuelven a un destino visible del detalle. La guardia de sesión entrega el foco al login si vence la sesión.
- **R11–R13.** Guardia se monta hasta 480 px. Conserva la sesión y la navegación del tablero. Histórico usa los filtros de #14 y abre en resueltas. Al volver del detalle recupera la pestaña y los parámetros. El mapa y los datos públicos siguen disponibles sin sesión. «Consultar en Tive» sigue a cargo de #18.
- **R14–R16.** `apps/web/tests/ui-extensions.spec.ts` verifica las tres pantallas en ambos temas con axe y datos simulados. Cubre teclado, foco, navegación, sesión, SSE y capturas. Los specs existentes de consola, operación y responsive conservan sus comprobaciones con los selectores de la nueva presentación.

`Admin.svelte` quedó intacto. Los cambios en `Detail.svelte` se limitaron a los disparadores, el formulario y el retorno de foco del cierre. El montaje de #18 queda separado.

### Comparación de las seis capturas con la maqueta local

| Tablero | Capturas en `apps/web/tests/screenshots/` | Comparación |
| --- | --- | --- |
| `VideoWall.dc.html` | `muro-oscuro.png` y `muro-claro.png`, 1920 × 1080 | Se conserva la fila de cinco KPIs, el reloj, el mapa dominante, la columna de críticas y la cinta. Las tarjetas y la cinta son más compactas que en la maqueta. Las teselas de prueba dibujan caminos esquemáticos y los textos equivalentes quedan bajo el mapa, con la atribución OSM visible. El puesto de voz y los nombres del operador se omiten en la vista pública. |
| `CierreGuiado.dc.html` | `cierre-guiado-oscuro.png` y `cierre-guiado-claro.png`, 1280 × 900 | Coinciden el modal sobre la consola, los tres bloques en orden, dos pasos marcados y uno pendiente, las cuatro opciones y las acciones al pie. El aviso permite cerrar con el paso pendiente y el texto distingue resolución local de sincronización con Tive. |
| `Movil.dc.html` | `guardia-oscuro.png` y `guardia-claro.png`, 390 × 844 | Se conserva el aviso, la prioridad de las críticas, las tarjetas con botones de 44 px y las cuatro pestañas al pie. La cabecera compacta mantiene los controles de sesión y tema. Las tarjetas muestran envío e identificadores ficticios y dejan los detalles de posición y lecturas en el detalle. Las filas adicionales se alcanzan con desplazamiento. |

### Verificación de la integración

- `pnpm install` en el worktree.
- Los seis escenarios de `ui-extensions.spec.ts` pasaron. Axe no reportó violaciones serias ni críticas y se generaron las seis capturas.
- `pnpm typecheck` pasó sin errores ni avisos.
- `./init.sh` completo se ejecutó una vez. Validó el harness y pasaron 400 unitarios de API, 54 unitarios web y 99 de 101 E2E. El único fallo fue `EADDRINUSE` en el puerto local 57222, durante la preparación del spec de exportación. Su segundo caso quedó sin ejecutar en esa pasada.
- Repetí solo `dashboard-export.spec.ts` cuando se liberó el puerto. Pasaron sus 2 casos, por lo que quedaron verificados los 101 E2E entre ambas ejecuciones.
- Ejecuté las etapas que el harness dejó pendientes tras ese fallo. Pasaron 24 unitarios de raíz, 164 pruebas de integración de API y 4 de integración de raíz.
- No se ejecutó `docker compose down`. Los commits y hashes de trazabilidad quedan a cargo del leader.
