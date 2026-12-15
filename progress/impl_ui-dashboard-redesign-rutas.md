# TIV-25 · Fase 4 · Navegación de la cola

2026-12-14 · Enmienda 1, R41 y R44–R47. Commit `5fdfabe`. La integración de los enlaces y filtros en `Console.svelte` se registra con la paginación en [el informe de fase 4](impl_ui-dashboard-redesign-fase-4.md).

## Cambios

- `apps/web/src/App.svelte` mantiene una instancia de la cola al abrir el detalle y regresar. La sección distingue Monitoreo de Histórico y una entrada desde «Vistas» reinicia la página incluso dentro de la misma sección. En Guardia se conserva el regreso con el historial del navegador.
- `apps/web/src/lib/queue-url.ts` normaliza los nueve filtros admitidos, separa la sección de la consulta enviada a la API y construye los enlaces de detalle y de lista.
- `apps/web/src/lib/queue-url.test.ts` cubre orden, valores predeterminados y caracteres especiales en R41, R44, R46 y R47.
- `apps/web/tests/ui-queue-navigation.spec.ts` verifica abrir y copiar enlaces (R44), títulos y navegación activa (R45), cambiar filtros con detalle abierto y volver atrás (R46) y regresar al listado correcto (R47). Comparte la fixture visual y usa un servidor de pruebas propio.

## Pruebas dirigidas

Los cuatro tests unitarios fallaron primero por falta del módulo y pasaron después de implementarlo. Los cuatro e2e fallaron sobre el build anterior por pérdida de consulta o sección al abrir o filtrar. Los cuatro pasaron en Chromium con los cambios de `App` y `Console`. El build se generó en una carpeta independiente para evitar colisiones con las demás pruebas de la fase.

## Peticiones R41

Sonda con Chromium a 1024 × 800, sin sesión ni filtros, con la fixture visual. Después de cargar Monitoreo y esperar al reposo de la red, se abrió la primera fila y se pulsó «Volver al listado», registrando un segundo de actividad por acción.

| Acción | Fase 3 | Fase 4 |
|---|---|---|
| Abrir detalle | 16 solicitudes (2 catálogo, 9 KPI, 1 lista, 2 detalle, 2 telemetría) | 5 solicitudes (1 catálogo, 2 detalle, 2 telemetría) |
| Volver al listado | 12 solicitudes (1 catálogo, 9 KPI, 1 lista, 1 analítica) | 1 solicitud de analítica |

El nuevo montaje evita recargar la cola y sus conteos. Las dos consultas de detalle y las dos de telemetría ya estaban presentes. La medición no usa servicios de Tive.

La ejecución integrada de `./init.sh` corresponde al implementador que coordina las pruebas de la fase.

También pasaron las ocho pruebas existentes de R8, R10, R20, R23 y R35 en Chromium. La copia temporal usó un puerto distinto para no interferir con la ejecución del resto del equipo.
