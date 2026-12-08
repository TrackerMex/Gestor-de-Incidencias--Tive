# impl: ui-extensions (#17, TIV-17)

Fecha: 2026-12-08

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

## Pendiente de integración

- Después de #16, montar `/muro` y el indicador, enlazar el token y estado del SSE y suspender el audio y los atajos de consola en muro.
- Montar Guardia en la navegación operativa y enlazar su `href`, sesión, navegación e Histórico con #16. Restaurar la pestaña al volver del detalle.
- Montar el diálogo desde el botón y el atajo de cierre de #16, entregar el estado y protocolo de la incidencia, refrescar al recibir el recibo o un conflicto y coordinar el foco con login.
- Ejecutar E2E, axe, capturas y comparación con la maqueta según R14–R16. Registrar los hashes de trazabilidad tras los commits del leader.
