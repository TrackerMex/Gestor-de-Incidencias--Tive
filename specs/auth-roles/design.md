---
feature: "auth-roles"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[auth-roles]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.
> Las decisiones marcadas "(propuesta)" dependen de las Preguntas abiertas de [[requirements]].

## Decisiones técnicas

- **Módulo `apps/api/src/auth/` en Clean Architecture completa** (`domain/` → `application/` → `infrastructure/`):
  - `domain/`: `AuthUser`, `UserRole` (`'admin' | 'monitorista'`), `Permission` (`'tive:alert:write' | 'tive:sync:run' | 'users:manage'`), matriz pura `ROLE_PERMISSIONS` (propuesta 1), errores de dominio (`InvalidCredentialsError`, `ForbiddenError`, `DuplicateEmailError`, `UserNotFoundError`) y puertos (`UserRepository`, `PasswordHasher`, `SessionService`, `AuditLogger`).
  - `application/`: casos de uso de responsabilidad única (`Login`, `GetCurrentUser`, `ListUsers`, `CreateUser`, `ChangeUserRole`) y helper `hasPermission(role, permission)`.
  - `infrastructure/`: `DrizzleUserRepository` sobre `users` de `src/db/schema.ts` (#2), `ScryptPasswordHasher` (`node:crypto`), `HmacSessionService` (token firmado HMAC-SHA256 en cookie `HttpOnly`, propuesta 2), `StdoutAuditLogger`, middlewares Hono (`requireAuth`, `requirePermission`) y `auth.routes.ts`. → R10
- **Sesión en cookie `HttpOnly` firmada (HMAC-SHA256)** (propuesta 2):
  Payload `{ sub, role, exp }` codificado en Base64URL y firmado con `HMAC-SHA256(AUTH_SESSION_SECRET)`. Verificación con `timingSafeEqual`. `SameSite=Lax`, `Path=/`, `HttpOnly`. Evita una tabla de sesiones en Postgres en #9 y funciona directamente con `fetch(..., { credentials: 'include' })` desde `apps/web/` (#11). → R2, R3, R4
- **Hashing con `scrypt` nativo de Node 26 (`node:crypto`)**:
  Sal aleatoria de 16 bytes por usuario + `crypto.scrypt` + `timingSafeEqual`, sin añadir dependencias externas (`bcrypt`/`argon2`). → R2, R7
- **Middlewares Hono reutilizables para futuras features (#7, #10)** (propuesta 1):
  `requireAuth(sessionService)` valida la cookie, inyecta `{ userId, role }` en el contexto Hono (`c.get('authActor')`) o responde `401`; `requirePermission(permission)` comprueba `ROLE_PERMISSIONS` o responde `403`. Las rutas públicas (`GET /health`, futuros `GET /incidents*`) no montan `requireAuth`. → R1, R4, R5, R6
- **Configuración dedicada `loadAuthConfig(env)`** en `apps/api/src/config/config.ts`:
  Sigue el patrón de `loadTiveConfig` (C7): `loadConfig(env)` sigue exigiendo solo `DATABASE_URL` para no romper el arranque de `/health` ni la ingesta; `loadAuthConfig(env)` valida `AUTH_SESSION_SECRET` (mín. 32 caracteres) y `AUTH_SESSION_TTL_HOURS` (defecto `12`). Sus variables entran en `CONFIG_ENV_VARS`, `.env.example` y `docs/conventions.md`. → R8, R9
- **Bootstrap `auth:seed-admin`** (propuesta 5):
  Script CLI en `apps/api/src/auth/infrastructure/seed-admin.ts` (`pnpm --filter @tive/api auth:seed-admin`) que lee `DATABASE_URL`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` y crea o actualiza el usuario `admin` sin exponer contraseñas en código ni en `.env.example`. → R8
- **Contrato HTTP para `apps/web/` (#11)** (propuesta 3):
  `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /auth/users`, `POST /auth/users`, `PATCH /auth/users/:id/role` quedan montados en `createApp` cuando `auth` está habilitado (o opcional en `AppDependencies` hasta cablear en `main.ts`). → R1–R7

## Archivos afectados

- `apps/api/src/auth/domain/auth-types.ts` — `UserRole`, `Permission`, `ROLE_PERMISSIONS`, `AuthUser`, `AuthActor`, `SessionPayload`. **domain**.
- `apps/api/src/auth/domain/auth-errors.ts` — errores de dominio sin secretos. **domain**.
- `apps/api/src/auth/domain/auth-ports.ts` — interfaces `UserRepository`, `PasswordHasher`, `SessionService`, `AuditLogger`. **domain**.
- `apps/api/src/auth/application/*.use-case.ts` — `Login`, `GetCurrentUser`, `ListUsers`, `CreateUser`, `ChangeUserRole` + tests unitarios. **application**.
- `apps/api/src/auth/infrastructure/drizzle-user-repository.ts` — adaptador sobre `users` (#2) + test de integración. **infrastructure**.
- `apps/api/src/auth/infrastructure/scrypt-password-hasher.ts` — hash y verificación `scrypt`. **infrastructure**.
- `apps/api/src/auth/infrastructure/hmac-session-service.ts` — firma/verificación HMAC-SHA256. **infrastructure**.
- `apps/api/src/auth/infrastructure/auth.middleware.ts` — `requireAuth` y `requirePermission` en Hono. **infrastructure**.
- `apps/api/src/auth/infrastructure/auth.routes.ts` — rutas `/auth/*` + tests HTTP con `createApp`. **infrastructure**.
- `apps/api/src/auth/infrastructure/seed-admin.ts` — CLI `auth:seed-admin`. **infrastructure**.
- `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` — `loadAuthConfig` y variables `AUTH_SESSION_SECRET`, `AUTH_SESSION_TTL_HOURS`.
- `apps/api/src/app.ts` y `apps/api/src/main.ts` — montaje opcional/cableado de `authRoutes`.

## Alternativas descartadas

- **Dependencias externas `bcrypt` / `jsonwebtoken`**: Node 26 incluye `scrypt`, `createHmac` y `timingSafeEqual` en `node:crypto`, evitando native builds y dependencias extra.
- **Tabla `sessions` en Postgres desde el día 1**: añade una migración y latencia de consulta en cada petición cuando un token HMAC `HttpOnly` con TTL cubre la necesidad actual (puede añadirse después si se requiere revocación inmediata).
- **Exigir `AUTH_SESSION_SECRET` en `loadConfig`**: rompería los tests existentes de R9 (#1) y el arranque mínimo de `/health`/ingesta.
