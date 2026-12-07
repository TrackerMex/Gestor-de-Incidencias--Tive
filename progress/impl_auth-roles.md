# impl: auth-roles
Fecha: 2026-12-07 · Rama: `TIV-8-auth-roles` (worktree `.worktrees/impl-auth-roles/`)
Spec aprobada: `specs/auth-roles/requirements.md` (`status: approved`, casilla humana 2026-12-07).

## Archivos creados
- `apps/api/src/auth/domain/` — `auth-types.ts` (`UserRole`, `Permission`, `ROLE_PERMISSIONS`, `AuthUser`, `AuthActor`), `auth-errors.ts` (errores sin secretos), `auth-ports.ts` (`UserRepository`, `PasswordHasher`, `SessionService`, `AuditLogger`).
- `apps/api/src/auth/application/` — `login.use-case.ts` (lower email, scrypt, touchLastLogin, 401 genérico), `get-current-user.use-case.ts`, `list-users.use-case.ts`, `create-user.use-case.ts` (valida, hashea, audita `users:create`), `change-user-role.use-case.ts` (audita `users:change-role`), `permissions.ts` (`hasPermission` pura).
- `apps/api/src/auth/infrastructure/` — `drizzle-user-repository.ts` (23505 → `DuplicateEmailError`, resto → `Error` genérico sin volcar params), `drizzle-audit-logger.ts` (error genérico), `scrypt-password-hasher.ts`, `hmac-session-service.ts` (HMAC-SHA256, `timingSafeEqual`), `auth.middleware.ts` (`requireAuth` relee `users` por `sub`, 401/503; `requirePermission`), `auth.routes.ts` (`/api/auth/*`: login/logout/me/users, errores genéricos sin secretos), `seed-admin.ts` (`seedAdmin` idempotente + CLI `auth:seed-admin`).
- Tests: `permissions.test.ts` (R5), `auth-login.use-case.test.ts` (R2,R3), `auth-users.use-case.test.ts` (R4/R5,R6,R7), `hmac-session-service.test.ts` + `scrypt-password-hasher.test.ts` (R2), `auth-routes.test.ts` (R1,R2 Secure, R3,R4,R5,R7,R9), `auth-secrets.test.ts` (R9), `auth-module.test.ts` (R10), `auth-frontend-contract.test.ts` (R11 backend), `drizzle-user-repository.integration.test.ts` (R6,R7,R10 + no-leak), `seed-admin.integration.test.ts` (R12 + CLI exit codes), `main.auth.integration.test.ts` (R8 503 + R2 boot E2E).
- `apps/api/drizzle/0005_audit-log.sql` + snapshot/journal — tabla `audit_log` (H3).
- `apps/api/package.json` — script `auth:seed-admin`.

## Archivos modificados
- `apps/api/src/config/config.ts` — `loadAuthConfig` (secreto opcional ≥32, TTL 12), `loadSeedAdminConfig`, `CONFIG_ENV_VARS` con las 4 variables (ya en C1 `46aa731`).
- `.env.example` + `docs/conventions.md` — las 4 variables documentadas con ejemplos no secretos (C1).
- `apps/api/src/db/schema.ts` — `auditLog` + índice `(actor_user_id, occurred_at)`, FK `RESTRICT` (C5).
- `apps/api/src/app.ts` — monta `/api/auth` o stub `503 {error: auth_unavailable}` sin tumbar `/health` (C6 `fb71c66`).
- `apps/api/src/main.ts` — pool propio `authPool`, `authDeps` o `undefined`, cierre en `shutdown` (C6).
- `specs/auth-roles/traceability.md` — 12/12 filas sin "pendiente" (R1 parcial verificable + resto a #11; R11 backend + Playwright a #11).

## Requisitos cubiertos
- R1: test `auth-routes.test.ts::R1` (health 200 sin/con cookie inválida/expirada; dashboard desconocido 404 no 401/403/503), commit `fb71c66`. Cobertura total de `/api/dashboard/*` (200) en #11 (sin `apps/web` no existen las rutas; H4 rige #11).
- R2: tests hmac/scrypt + login use-case + `auth-routes::R2` (+ Secure en prod) + `main.auth::R2` boot E2E, commits `d3ac437` + `e322f70` + `fb71c66` + `4773922`.
- R3: tests use-case + `auth-routes::R3` (logout 204 `Max-Age=0`, me 200/401), commits `e322f70` + `fb71c66`.
- R4: tests use-case matriz + `auth-routes::R4` (sin cookie/firma/expirada 401, borrado 401, degradado sin re-login), commits `e322f70` + `fb71c66`.
- R5: tests `permissions::R5` + use-case + `auth-routes::R5` (monitorista 403 sin tocar DB), commits `8bf711f` + `e322f70` + `fb71c66`.
- R6: tests use-case + `drizzle::R6` (actor/acción/objetivo, sin SECRETO, FK RESTRICT), commits `e322f70` + `e78c048`.
- R7: tests use-case + `drizzle::R7` + `auth-routes::R7` (lista/crea 201/cambia rol, 409 case-insensitive, 400, 404, 403), commits `e322f70` + `e78c048` + `fb71c66`.
- R8: tests `auth-config::R8` + `main.auth::R8` (sin secreto: health 200, `/api/auth/*` 503), commits `46aa731` + `fb71c66`.
- R9: tests `auth-routes::R9` + drizzle no-leak (hash-2, SECRETO) + `auth-secrets::R9` (scrypt/HMAC/ConfigError sin valores), commits `fb71c66` + `4773922`.
- R10: tests `drizzle::R10` (esquema + journal + columnas) + `auth-module::R10` (ficheros, matriz H2, audit_log, sin imports prohibidos), commits `e78c048` + `4773922`.
- R11: test `auth-frontend-contract::R11` (login→me→logout→me 401; 401 sin sesión / 403 monitorista), commit `4773922`. Playwright sobre `apps/web/` diferido a #11 (no existe `apps/web/` en #9; decisión H5).
- R12: test `seed-admin.integration::R12` (crea, idempotente actualiza hash/rol, COUNT 1; CLI exit≠0 nombrando var sin valor), commit `4773922`.

## Decisiones de diseño
- Matriz/autenticación en `application/permissions.ts` como `hasPermission` pura; `requirePermission` vive en infrastructure (middleware necesita Hono).
- `Login` devuelve `{user, token, maxAgeSeconds}` y recibe `SessionService` (firma del test).
- Errores Drizzle sanitizados: `cause.code 23505` → `DuplicateEmailError`; resto → `Error` genérico (drizzle vuelca params con hashes).
- `requireAuth` relee `users` por `sub` en cada petición (rol vigente; 401 si borrado); infra caída → 503 genérico.
- Sin `AUTH_SESSION_SECRET` la API arranca: `app.ts` monta stub 503 para `/api/auth/*`, tablero y health intactos.
- `seedAdmin` busca por `lower(email)`, crea o actualiza hash+rol admin; CLI no imprime secretos, exit≠0 con nombre de var.
- R1/R11 completos requieren #11 (`apps/web`, `/api/dashboard/*`); #9 deja backend verificado y documenta la transferencia (H1/H4/H5 vinculantes; H3 persistente vía migración #9).

## Verificación de la entrega
`./init.sh` en el worktree: exit 0.
```
✅ Tests pasados (17 s)
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```
- Unit `apps/api`: 224/224 pass (81 suites); integración `apps/api`: 82/82 pass (32 suites, `--test-concurrency=1` con scratch DBs); harness raíz: 4/4 pass; `fail 0`, `skipped 0`.
- `pnpm --filter @tive/api exec tsc --noEmit -p .` limpio (`import type`, sin `pg`/`hono` en domain/application).
- TDD: dos rojos reales (23505 vía `cause` no mensaje; tamper base64url con flip interior no append) + rojos de presencia/seed-admin antes de implementar.

## Notas para el reviewer
- Revisar especialmente: `auth.routes.ts` (traducción errores→401/400/403/404/503 sin secretos), `auth.middleware.ts` (relectura rol vigente), `drizzle-user-repository.ts` (sanitización), `seed-admin.ts` (idempotencia + CLI), y que `main.auth.integration` mata el hijo con SIGTERM antes de `dropScratchDb` (si no, DROP falla por conexiones activas).
- No se tocó `feature_list.json`, `STATUS.md` ni `progress/current.md`; no hay push/merge (solo worktree + branch `TIV-8-auth-roles`).
- Commits: `46aa731`, `8bf711f`, `d3ac437`, `e322f70`, `e78c048`, `fb71c66`, `4773922`, más este reporte.
