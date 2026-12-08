---
feature: "audit-and-tive-live"
status: draft
tags: [harness, spec]
---

# Trazabilidad — [[audit-and-tive-live]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
| --- | --- | --- |
| R1 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R1 R2 R3 R4: auditoría con permiso vigente, búsqueda literal, cursor exacto y DTO permitido` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R2 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R1 R2 R3 R4: auditoría con permiso vigente, búsqueda literal, cursor exacto y DTO permitido` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R3 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R1 R2 R3 R4: auditoría con permiso vigente, búsqueda literal, cursor exacto y DTO permitido` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R4 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R1 R2 R3 R4: auditoría con permiso vigente, búsqueda literal, cursor exacto y DTO permitido` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R5 | `apps/web/src/lib/audit-and-tive-live.test.ts::R5 (componente): la búsqueda reinicia el cursor y el detalle solo presenta metadatos conocidos` + `apps/web/tests/audit-tive-live.spec.ts::R5: admin ve Auditoría como cuarta sección con tabla en hora de México` / `::R5: buscar vuelve a la primera página y Siguiente sigue el cursor` / `::R5: vacío, error con reintento y acceso directo con guardias` / `::R5: ignora respuestas tardías de otra búsqueda` | `aa07a15 feat(web): integra Auditoría y Tive Live en pantalla (R5,R12,R13)` |
| R6 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R6 R7 R8 R9: consulta protegida, IDs locales y GET paginado de solo lectura` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R7 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R6 R7 R8 R9: consulta protegida, IDs locales y GET paginado de solo lectura` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R8 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R6 R7 R8 R9: consulta protegida, IDs locales y GET paginado de solo lectura` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R9 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R6 R7 R8 R9: consulta protegida, IDs locales y GET paginado de solo lectura` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R10 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R10: una consulta por actor, cuatro por proceso y ventana deslizante` y `::R10: cancelar una lectura no despacha la página siguiente ni invalida el token de otros consumidores` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R11 | `apps/api/src/incidents/infrastructure/audit-and-tive-live.integration.test.ts::R10 R11: cupo, credenciales, tiempo y resultado parcial sin exponer errores` y `::R10 R11: Retry-After remoto mayor que el plazo, token rechazado y página malformada` | `c7e3127 feat(api, web): auditoría para admin y consulta en vivo a Tive, con componentes autónomos (R1-R4, R6-R11; R5, R12 y R13 parciales)` |
| R12 | `apps/web/src/lib/audit-and-tive-live.test.ts::R12 (componente): errores legibles y espera segura sin exponer el código recibido` + `apps/web/tests/audit-tive-live.spec.ts::R12: sin sesión oculta el botón y muestra el aviso` / `::R12: consulta explícita sin auto-fetch, con hora de México y sin doble clic` / `::R12: 429 respeta la espera sin reintentar y el cambio de selección retira el resultado` | `aa07a15 feat(web): integra Auditoría y Tive Live en pantalla (R5,R12,R13)` |
| R13 | `apps/web/tests/audit-tive-live.spec.ts::R13: axe en auditoría y detalle, capturas admin-auditoria y detalle-tive-live` (axe sin serious/critical + capturas deterministas comparadas con `Admin.dc.html` y `Main.dc.html`) | `aa07a15 feat(web): integra Auditoría y Tive Live en pantalla (R5,R12,R13)` |

Actualizar cada fila con la evidencia de implementación. La revisión comprueba la relación requisito, test y commit según [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5.

R1–R13 verificados: backend en `c7e3127` (revisión `progress/review_audit-and-tive-live_backend.md`,
veredicto APROBADO) e integración en pantalla en `aa07a15` (E2E + axe + capturas
en `progress/impl_audit-and-tive-live.md`, sección «Integración»).
