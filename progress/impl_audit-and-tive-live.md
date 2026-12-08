# impl: audit-and-tive-live (#18, TIV-18)

Fecha: 2026-12-08

## Archivos creados

- `apps/api/src/auth/{domain,application,infrastructure}/`. Contrato, lectura paginada en Drizzle, proyección permitida y ruta de auditoría.
- `apps/api/src/incidents/{domain,application,infrastructure}/`. Lectura del vínculo, consulta interactiva, ruta protegida y pruebas de integración con Postgres y transporte Tive falso.
- `apps/api/drizzle/0013_audit-read-index.sql` y su snapshot. Índice compuesto de orden para `audit_log`.
- `apps/web/src/components/AuditLogView.svelte` y `TiveLivePanel.svelte`. Vistas autónomas listas para montar tras #16. Sus modelos, cancelación y pruebas unitarias están en `apps/web/src/lib/`.

## Archivos modificados

- `apps/api/src/{app,main}.ts`, permisos de autenticación y sus pruebas. Montaje de las dos rutas y reutilización de las guardias de #9.
- `apps/api/src/incidents/infrastructure/drizzle-operator-store.ts`. Reutilización de la lectura de una referencia de alerta normalizada.
- `apps/api/src/tive-api/`. Lecturas cancelables con el cliente, sus credenciales, su token compartido y su limitador existentes.
- `apps/api/src/config/config.ts`, `.env.example` y `docs/conventions.md`. Configuración del plazo total de 8 s.
- `apps/api/src/db/schema.ts` y journal de Drizzle. Índice de auditoría.
- `apps/web/src/lib/api.ts`. Funciones de lectura de ambas rutas mediante el cliente de sesión existente.
- `specs/audit-and-tive-live/traceability.md`. Referencias de pruebas. Los hashes quedan para el leader.

## Requisitos cubiertos

| Requisitos | Evidencia |
| --- | --- |
| R1–R4 | `audit-and-tive-live.integration.test.ts`. Permiso vigente, búsqueda literal, cursor preciso con empates y registros nuevos, proyección sin datos crudos. |
| R6–R9 | `audit-and-tive-live.integration.test.ts`. Rutas montadas en `createApp`, guardias, IDs resueltos en servidor, alerta exacta en una página posterior y verificación de solo lectura. |
| R10–R11 | `audit-and-tive-live.integration.test.ts`. Cuota de seis consultas por minuto, una simultánea por operador y cuatro por proceso. Cancelación de páginas, conservación del token de otros consumidores, 429 remoto, plazo, credenciales y resultados parciales. |
| R5 y R12, parciales | `audit-and-tive-live.test.ts`. Cliente HTTP local, cancelación de respuestas obsoletas, búsqueda y detalle de auditoría, errores y espera de Tive. Componentes autónomos sin montaje en las pantallas. |
| R13, parcial | Arquitectura, tipado y regresiones de las suites existentes. Las pruebas de navegador y la comparación visual propias de #18 requieren el montaje. |

## Decisiones de diseño

- Auditoría usa el permiso `audit:read`, limitado a admin. El cursor conserva la precisión de Postgres y el ID decimal completo. La búsqueda opera sobre actor, acciones conocidas e IDs de incidencias vinculadas, y la respuesta proyecta solo metadatos permitidos.
- La consulta conserva los estados locales de la incidencia y utiliza solo lecturas del cliente de Tive compartido. Muestra la condición del sensor y la medición disponible. La resolución remota queda sin dato hasta verificar un contrato GET según la decisión humana del 2026-12-08.
- Ambos servicios son de lectura. La consulta en vivo y su control de frecuencia no escriben filas. La migración añade únicamente el índice y se verificó en las bases temporales de prueba.

## Verificación de la entrega

- `pnpm install` completado con el lockfile existente.
- Pruebas nuevas de integración con Postgres y Tive falso: 6 pasaron.
- Pruebas unitarias nuevas del cliente y modelos web: 4 pasaron.
- `pnpm typecheck`: pasó sin errores ni avisos de Svelte.
- `./init.sh` validó el harness y ejecutó el build de Vite mediante el pretest web. Pasaron 401 pruebas unitarias de API, 46 unitarias web, 24 unitarias de raíz y los 66 E2E existentes.
- La primera pasada de integración falló porque la URL aislada apuntaba a una base sin crear y tres archivos de pruebas existentes se conectan directamente a esa base. Repetí `pnpm test:integration` con una base temporal dedicada y pasaron las 170 pruebas de integración de API y las 4 de raíz. La base temporal se eliminó después. Postgres de Compose quedó activo.
- Volví a ejecutar las 401 pruebas unitarias de API y el tipado sobre el estado final. Ambos pasaron.

## Pendiente de integración

- Tras integrar #16 en main, montar `AuditLogView` en Administración con el ID del actor y la guardia admin, y `TiveLivePanel` en el detalle con el ID de incidencia y el actor vigente.
- Ejecutar los E2E de R5 y R12 y completar R13 con accesibilidad y evidencia comparada frente a `Admin.dc.html` y `Main.dc.html`.
- Esta entrega no modifica `Admin.svelte`, `Detail.svelte`, `App.svelte` ni `Console.svelte`. Commit y hashes de trazabilidad corresponden al leader.
