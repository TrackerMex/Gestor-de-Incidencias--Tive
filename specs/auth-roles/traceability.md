---
feature: "auth-roles"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[auth-roles]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | pendiente | pendiente |
| R2 | `apps/api/src/auth/infrastructure/hmac-session-service.test.ts::R2: la sesión firmada se verifica en tiempo constante` + `apps/api/src/auth/infrastructure/scrypt-password-hasher.test.ts::R2: scrypt verifica contraseñas con comparación en tiempo constante` + `apps/api/src/auth/application/auth-login.use-case.test.ts::R2: Login valida credenciales y emite sesión` | `d3ac437` + `e322f70` feat(auth): auth use cases with fake ports (R2,R3,R4,R5,R6,R7) |
| R3 | `apps/api/src/auth/application/auth-login.use-case.test.ts::R3: GetCurrentUser devuelve el perfil sin secretos` | `e322f70` feat(auth): auth use cases with fake ports (R2,R3,R4,R5,R6,R7) |
| R4 | `apps/api/src/auth/application/auth-users.use-case.test.ts::R4/R5: requirePermission exige sesión y aplica la matriz sobre el rol vigente` | `e322f70` feat(auth): auth use cases with fake ports (R2,R3,R4,R5,R6,R7) |
| R5 | `apps/api/src/auth/application/permissions.test.ts::R5: matriz de permisos admin / monitorista (H1, H2)` + `apps/api/src/auth/application/auth-users.use-case.test.ts::R4/R5…` | `8bf711f` + `e322f70` feat(auth): auth use cases with fake ports (R2,R3,R4,R5,R6,R7) |
| R6 | `apps/api/src/auth/application/auth-users.use-case.test.ts::R6: auditoría persistente con actorUserId, action y targetId` | `e322f70` feat(auth): auth use cases with fake ports (R2,R3,R4,R5,R6,R7) |
| R7 | pendiente | pendiente |
| R8 | `apps/api/src/config/auth-config.test.ts::R8: loadAuthConfig lee la configuración de sesión` + `::R8: loadSeedAdminConfig lee las credenciales del admin inicial` | `46aa731` feat(auth): auth and seed config (R8) |
| R9 | pendiente | pendiente |
| R10 | pendiente | pendiente |
| R11 | pendiente | pendiente |
| R12 | pendiente | pendiente |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
