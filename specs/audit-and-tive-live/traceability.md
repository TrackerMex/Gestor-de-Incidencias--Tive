---
feature: "audit-and-tive-live"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[audit-and-tive-live]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R1 R2 R3 R4: auditoría con permiso vigente, búsqueda literal, cursor exacto y DTO permitido` | pendiente |
| R2 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R1 R2 R3 R4: auditoría con permiso vigente, búsqueda literal, cursor exacto y DTO permitido` | pendiente |
| R3 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R1 R2 R3 R4: auditoría con permiso vigente, búsqueda literal, cursor exacto y DTO permitido` | pendiente |
| R4 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R1 R2 R3 R4: auditoría con permiso vigente, búsqueda literal, cursor exacto y DTO permitido` | pendiente |
| R5 | `apps/web/src/lib/audit-and-tive-live.test.ts::R5 (componente): la búsqueda reinicia el cursor y el detalle solo presenta metadatos conocidos` (parcial) | pendiente |
| R6 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R6 R7 R8 R9: consulta protegida, IDs locales y GET paginado de solo lectura` | pendiente |
| R7 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R6 R7 R8 R9: consulta protegida, IDs locales y GET paginado de solo lectura` | pendiente |
| R8 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R6 R7 R8 R9: consulta protegida, IDs locales y GET paginado de solo lectura` | pendiente |
| R9 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R6 R7 R8 R9: consulta protegida, IDs locales y GET paginado de solo lectura` | pendiente |
| R10 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R10: una consulta por actor, cuatro por proceso y ventana deslizante` y `::R10: cancelar una lectura no despacha la página siguiente ni invalida el token de otros consumidores` | pendiente |
| R11 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R10 R11: cupo, credenciales, tiempo y resultado parcial sin exponer errores` y `::R10 R11: Retry-After remoto mayor que el plazo, token rechazado y página malformada` | pendiente |
| R12 | `apps/web/src/lib/audit-and-tive-live.test.ts::R12 (componente): errores legibles y espera segura sin exponer el código recibido` (parcial) | pendiente |
| R13 | pendiente | pendiente |

Actualizar cada fila con la evidencia de implementación. La revisión comprueba la relación requisito, test y commit según [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.

R5 y R12 tienen componentes y pruebas unitarias. Su montaje, los E2E de #18 y la evidencia visual de R13 quedan pendientes tras integrar #16. El leader completará los hashes al hacer los commits.
