---
feature: "auth-roles"
status: draft        # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[auth-roles]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | pendiente | pendiente |
| R2 | `apps/api/src/auth/infrastructure/hmac-session-service.test.ts::R2: la sesión firmada se verifica en tiempo constante` + `apps/api/src/auth/infrastructure/scrypt-password-hasher.test.ts::R2: scrypt verifica contraseñas con comparación en tiempo constante` | `d3ac437` feat(auth): scrypt hasher and HMAC session service (R2) |
| R3 | pendiente | pendiente |
| R4 | pendiente | pendiente |
| R5 | `apps/api/src/auth/application/permissions.test.ts::R5: matriz de permisos admin / monitorista (H1, H2)` | `8bf711f` feat(auth): domain types, errors and permissions matrix (R5,R10) |
| R6 | pendiente | pendiente |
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
