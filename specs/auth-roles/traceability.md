---
feature: "auth-roles"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[auth-roles]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `apps/api/src/auth/infrastructure/auth-routes.test.ts::R1: lectura pública sin sesión; sin puerta de auth global` | C6 feat(auth): http routes, middleware and app wiring (R1,R2,R3,R4,R5,R7,R8,R9) |
| R2 | `apps/api/src/auth/infrastructure/hmac-session-service.test.ts::R2: la sesión firmada se verifica en tiempo constante` + `apps/api/src/auth/infrastructure/scrypt-password-hasher.test.ts::R2: scrypt verifica contraseñas con comparación en tiempo constante` + `apps/api/src/auth/application/auth-login.use-case.test.ts::R2: Login valida credenciales y emite sesión` + `apps/api/src/auth/infrastructure/auth-routes.test.ts::R2: POST /api/auth/login emite sesión firmada` + `apps/api/src/main.auth.integration.test.ts::R2: la API arranca con secreto y el login funciona de extremo a extremo` | `d3ac437` + `e322f70` + C6 feat(auth): http routes, middleware and app wiring (R1,R2,R3,R4,R5,R7,R8,R9) |
| R3 | `apps/api/src/auth/application/auth-login.use-case.test.ts::R3: GetCurrentUser devuelve el perfil sin secretos` + `apps/api/src/auth/infrastructure/auth-routes.test.ts::R3: logout limpia la cookie y /me refleja la sesión` | `e322f70` + C6 feat(auth): http routes, middleware and app wiring (R1,R2,R3,R4,R5,R7,R8,R9) |
| R4 | `apps/api/src/auth/application/auth-users.use-case.test.ts::R4/R5: requirePermission exige sesión y aplica la matriz sobre el rol vigente` + `apps/api/src/auth/infrastructure/auth-routes.test.ts::R4: requireAuth rechaza sin sesión y relee el usuario vigente` | `e322f70` + C6 feat(auth): http routes, middleware and app wiring (R1,R2,R3,R4,R5,R7,R8,R9) |
| R5 | `apps/api/src/auth/application/permissions.test.ts::R5: matriz de permisos admin / monitorista (H1, H2)` + `apps/api/src/auth/application/auth-users.use-case.test.ts::R4/R5…` + `apps/api/src/auth/infrastructure/auth-routes.test.ts::R5: requirePermission aplica la matriz (monitorista vs admin)` | `8bf711f` + `e322f70` + C6 feat(auth): http routes, middleware and app wiring (R1,R2,R3,R4,R5,R7,R8,R9) |
| R6 | `apps/api/src/auth/application/auth-users.use-case.test.ts::R6: auditoría persistente con actorUserId, action y targetId` + `apps/api/src/auth/infrastructure/drizzle-user-repository.integration.test.ts::R6: DrizzleAuditLogger persiste actor, acción y objetivo` | `e322f70` + `e78c048` feat(auth): drizzle user repository and audit logger (R6,R7,R10) |
| R7 | `apps/api/src/auth/application/auth-users.use-case.test.ts::R7: gestión de usuarios solo para admin` + `apps/api/src/auth/infrastructure/drizzle-user-repository.integration.test.ts::R7: DrizzleUserRepository persiste y busca usuarios` + `apps/api/src/auth/infrastructure/auth-routes.test.ts::R7: gestión de usuarios por admin` | `e322f70` + `e78c048` + C6 feat(auth): http routes, middleware and app wiring (R1,R2,R3,R4,R5,R7,R8,R9) |
| R8 | `apps/api/src/config/auth-config.test.ts::R8: loadAuthConfig lee la configuración de sesión` + `::R8: loadSeedAdminConfig lee las credenciales del admin inicial` + `apps/api/src/main.auth.integration.test.ts::R8: sin AUTH_SESSION_SECRET la API arranca y /api/auth responde 503` | `46aa731` + C6 feat(auth): http routes, middleware and app wiring (R1,R2,R3,R4,R5,R7,R8,R9) |
| R9 | `apps/api/src/auth/infrastructure/auth-routes.test.ts::R9 (rutas): cuerpos de error genéricos sin secretos` + `apps/api/src/auth/infrastructure/drizzle-user-repository.integration.test.ts::R7: duplicado por email (sin filtrar el hash)` + `::R6: DrizzleAuditLogger persiste actor, acción y objetivo (sin secretos)` | C6 feat(auth): http routes, middleware and app wiring (R1,R2,R3,R4,R5,R7,R8,R9) |
| R10 | pendiente | pendiente |
| R11 | pendiente | pendiente |
| R12 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
