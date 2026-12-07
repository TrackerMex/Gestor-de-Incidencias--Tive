---
feature: "auth-roles"
status: draft        # draft | approved
tags: [harness, spec]
---

# Diseño — [[auth-roles]]

> Ver [[requirements]] para los requisitos que este diseño implementa y
> [[../../docs/architecture|architecture]] para las reglas de capas del proyecto.

## Decisiones técnicas

- **Módulo `apps/api/src/auth/` en Clean Architecture completa** (`domain/` → `application/` → `infrastructure/`):
  - `domain/`: `AuthUser`, `UserRole` (`'admin' | 'monitorista'`), `Permission` (`'tive:alert:write' | 'tive:read' | 'tive:sync:run' | 'users:manage'`), matriz pura `ROLE_PERMISSIONS` (H2), errores de dominio (`InvalidCredentialsError`, `ForbiddenError`, `DuplicateEmailError`, `UserNotFoundError`) y puertos (`UserRepository`, `PasswordHasher`, `SessionService`, `AuditLogger`).
  - `application/`: casos de uso de responsabilidad única (`Login`, `GetCurrentUser`, `ListUsers`, `CreateUser`, `ChangeUserRole`) y helper `hasPermission(role, permission)`.
  - `infrastructure/`: `DrizzleUserRepository` sobre `users` (#2), `DrizzleAuditLogger` sobre `audit_log` (H3), `ScryptPasswordHasher` (`node:crypto`), `HmacSessionService` (cookie `HttpOnly` HMAC-SHA256), middlewares Hono (`requireAuth`, `requirePermission`), `auth.routes.ts` y `seed-admin.ts`. → R10
- **Tabla `audit_log` y migración propia de #9 (H3)**:
  Se añade `auditLog` en `apps/api/src/db/schema.ts` (`id` bigserial PK, `actor_user_id` uuid FK → `users(id)` `ON DELETE RESTRICT`, `action` text `NOT NULL`, `target_id` text anulable, `detail` jsonb anulable, `occurred_at` timestamptz `NOT NULL DEFAULT now()`, índice por `(actor_user_id, occurred_at)`) y se genera su migración con `drizzle-kit generate` tras el rebase sobre `main`. → R6, R10
- **Sesión en cookie `HttpOnly` firmada (HMAC-SHA256) + relectura de rol en `users`**:
  Payload `{ sub, role, exp }` codificado en Base64URL y firmado con `HMAC-SHA256(AUTH_SESSION_SECRET)`. Verificación con `timingSafeEqual`. `SameSite=Lax; Path=/; HttpOnly` y `Secure` en producción (`NODE_ENV=production`). `requireAuth` relee el usuario en `users` por `sub` en cada petición protegida (PK indexada) y rechaza con `401` si no existe, tomando siempre el `role` vigente en DB. → R2, R3, R4
- **Hashing con `scrypt` nativo de Node 26 (`node:crypto`)**:
  Sal aleatoria de 16 bytes por usuario + `crypto.scrypt` + `timingSafeEqual`, sin añadir dependencias externas (`bcrypt`/`argon2`). → R2, R7
- **Middlewares Hono reutilizables y degradación `503` sin `AUTH_SESSION_SECRET`**:
  `requireAuth` valida la cookie y consulta `UserRepository.findById(sub)`, inyectando `{ userId, role }` en `c.get('authActor')` o respondiendo `401`; `requirePermission(permission)` comprueba `ROLE_PERMISSIONS` o responde `403`. Si `AUTH_SESSION_SECRET` falta o está vacío, `/api/auth/*` y las rutas protegidas responden `503` sin impedir el arranque del tablero público (`GET /health`, `GET /api/dashboard/*`). → R1, R4, R5, R6, R8
- **Configuración dedicada `loadAuthConfig` y `loadSeedAdminConfig`** en `apps/api/src/config/config.ts`:
  Sigue el patrón de `loadTiveConfig` (sin tocar `loadConfig`): `loadAuthConfig(env)` lee `AUTH_SESSION_SECRET` (opcional, mín. 32 chars si existe) y `AUTH_SESSION_TTL_HOURS` (defecto `12`); `loadSeedAdminConfig(env)` lee `ADMIN_EMAIL` y `ADMIN_PASSWORD`. Las 4 variables entran en `CONFIG_ENV_VARS`, `.env.example` (valores de ejemplo no secretos) y `docs/conventions.md`. → R8, R9, R12
- **Bootstrap `auth:seed-admin`**:
  Script CLI en `apps/api/src/auth/infrastructure/seed-admin.ts` (`pnpm --filter @tive/api auth:seed-admin`) que usa `loadSeedAdminConfig(process.env)` y `DATABASE_URL` para hacer upsert idempotente del primer `admin`. → R12
- **Prefijo `/api/auth/*` y parte web (`apps/web/`, R11)**:
  Endpoints montados bajo `/api/auth/*` (`POST /login`, `POST /logout`, `GET /me`, `GET/POST /users`, `PATCH /users/:id/role`) compatibles con el proxy `/api` de Vite/producción. Los componentes Svelte de login, indicador de sesión y guardias `401`/`403` (R11) se implementan en `apps/web/` tras #11 `web-dashboard`. → R1–R7, R11

## Archivos afectados

- `apps/api/src/db/schema.ts` y `apps/api/drizzle/` — tabla `audit_log` y su migración Drizzle. **infrastructure**.
- `apps/api/src/auth/domain/auth-types.ts` — `UserRole`, `Permission`, `ROLE_PERMISSIONS` (con `tive:read`), `AuthUser`, `AuthActor`, `SessionPayload`. **domain**.
- `apps/api/src/auth/domain/auth-errors.ts` — errores de dominio sin secretos. **domain**.
- `apps/api/src/auth/domain/auth-ports.ts` — interfaces `UserRepository`, `PasswordHasher`, `SessionService`, `AuditLogger`. **domain**.
- `apps/api/src/auth/application/*.use-case.ts` — `Login`, `GetCurrentUser`, `ListUsers`, `CreateUser`, `ChangeUserRole` + tests unitarios. **application**.
- `apps/api/src/auth/infrastructure/drizzle-user-repository.ts` — adaptador sobre `users` (#2) + test de integración. **infrastructure**.
- `apps/api/src/auth/infrastructure/drizzle-audit-logger.ts` — adaptador persistente sobre `audit_log` (H3) + test de integración. **infrastructure**.
- `apps/api/src/auth/infrastructure/scrypt-password-hasher.ts` — hash y verificación `scrypt`. **infrastructure**.
- `apps/api/src/auth/infrastructure/hmac-session-service.ts` — firma/verificación HMAC-SHA256. **infrastructure**.
- `apps/api/src/auth/infrastructure/auth.middleware.ts` — `requireAuth` (relectura en `users`, `503` sin secreto) y `requirePermission`. **infrastructure**.
- `apps/api/src/auth/infrastructure/auth.routes.ts` — rutas `/api/auth/*` + tests HTTP con `createApp`. **infrastructure**.
- `apps/api/src/auth/infrastructure/seed-admin.ts` — CLI `auth:seed-admin` + test de integración. **infrastructure**.
- `apps/api/src/config/config.ts`, `.env.example`, `docs/conventions.md` — `loadAuthConfig`, `loadSeedAdminConfig`, `CONFIG_ENV_VARS`.
- `apps/api/src/app.ts` y `apps/api/src/main.ts` — montaje de `/api/auth` y degradación `503` si falta `AUTH_SESSION_SECRET`.
- `apps/web/` (tras #11) — UI de login, indicador de sesión y guardias `401`/`403` + test Playwright (R11).

## Alternativas descartadas

- **Dependencias externas `bcrypt` / `jsonwebtoken`**: Node 26 incluye `scrypt`, `createHmac` y `timingSafeEqual` en `node:crypto`.
- **Auditoría solo por `stdout`**: descartada por decisión vinculante H3; se persiste en `audit_log`.
- **Tabla `sessions` en Postgres desde el día 1**: innecesaria con cookie HMAC + relectura de `users` por `sub` para rol vigente.
- **Abortar `main.ts` sin `AUTH_SESSION_SECRET`**: rompería el acceso público al tablero; se adopta el patrón `503` de `#3`.
