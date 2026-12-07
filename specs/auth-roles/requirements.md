---
feature: "auth-roles"
status: approved        # draft | approved
tags: [harness, spec]
---

# Requisitos — [[auth-roles]]

> Feature #9 · issue TIV-8 · prioridad P2.
> Notación EARS. Cada requisito tiene id único R<n>, inmutable una vez aprobado.
> Ver [[design]] para las decisiones técnicas, [[../../docs/architecture|architecture]]
> para las reglas de arquitectura y [[../data-model/requirements|data-model]] (R8, R9)
> para la tabla `users` y `incident_events.actor_user_id` ya existentes.

Criterios de aceptación de `feature_list.json` → requisitos:

| Criterio | Requisitos |
|---|---|
| Ver el tablero no requiere sesión | R1 |
| Toda acción que llama a la API de Tive exige sesión en front y backend | R2, R3, R4, R11 |
| Roles `admin` y `monitorista` con permisos definidos | R5, R7 |
| Cada acción registra quién la hizo | R6 |
| (Configuración, bootstrap, higiene de secretos y arquitectura) | R8, R9, R10, R12 |

## Requisitos funcionales

### Acceso público y ciclo de sesión

- **R1**: WHEN una petición HTTP consulta cualquiera de las rutas públicas de lectura del tablero (`GET /health`, `GET /api/dashboard/incidents`, `GET /api/dashboard/incidents/{id}`, `GET /api/dashboard/incidents/{id}/telemetry` y `GET /api/dashboard/events`), THE SYSTEM SHALL permitir el acceso sin exigir cookie ni cabecera de sesión (`200`), incluso si el cliente envía una cookie ausente, inválida o caducada (la proyección pública omite IDs de envío/dispositivo y direcciones según decisión H4). Verificable con un test HTTP sobre `createApp` sin sesión y con cookie expirada.
- **R2**: WHEN `POST /api/auth/login` recibe un cuerpo JSON `{ email, password }` válido, THE SYSTEM SHALL buscar el usuario en `users` comparando `lower(email)` (`specs/data-model/requirements.md` R9), verificar `password` contra `users.password_hash` con `scrypt` (`node:crypto`) y comparación en tiempo constante (`timingSafeEqual`), actualizar `users.last_login_at`, emitir una cookie de sesión `HttpOnly` (`SameSite=Lax; Path=/`, añadiendo `Secure` cuando se ejecute en producción) firmada con `AUTH_SESSION_SECRET` y responder `200` con `{ id, email, role }` sin `password_hash`; IF el correo no existe, el cuerpo es inválido o la contraseña no coincide, THEN THE SYSTEM SHALL responder `401` (o `400` si falta el JSON/campos) con un mensaje genérico que no revele si el correo existe. Nota: la limitación de intentos ante fuerza bruta queda fuera de alcance en #9. Verificable con tests unitarios y de integración contra Postgres.
- **R3**: WHEN `POST /api/auth/logout` se invoca, THE SYSTEM SHALL limpiar la cookie de sesión (`Max-Age=0`) y responder `204`; WHEN `GET /api/auth/me` se invoca con una sesión válida, THE SYSTEM SHALL responder `200` con `{ id, email, role }`; y IF `GET /api/auth/me` se invoca sin cookie o con una firma inválida o expirada, THEN THE SYSTEM SHALL responder `401`. Verificable con tests HTTP sobre `authRoutes`.

### Protección de acciones, autorización y auditoría

- **R4**: WHEN cualquier ruta protegida (bajo `/api/auth/users*` o cualquier acción que invoque a `TiveApiClient`) recibe una petición sin cookie de sesión válida o con sesión expirada, THE SYSTEM SHALL rechazarla con `401 Unauthorized` antes de ejecutar el caso de uso o llamar a Tive; y WHEN la firma es válida, `requireAuth` SHALL releer la fila de `users` por `sub` en cada petición protegida (respondiendo `401` si el usuario ya no existe) para usar su rol vigente en base de datos en lugar del rol cacheado en la cookie. Verificable con tests HTTP y de integración simulando usuario eliminado o degradado.
- **R5**: WHEN un usuario autenticado solicita una acción protegida, THE SYSTEM SHALL comprobar que su rol vigente (`admin` o `monitorista`) posee el permiso requerido según la matriz aprobada (H2):
  - Sin sesión: solo lectura del tablero (`GET /health`, `GET /api/dashboard/*`).
  - `monitorista`: todo lo público + sesión (`/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) + cambiar estado de incidencias/alertas y comentar en Tive (`tive:alert:write`, #10) + consultar Tive en vivo (`tive:read`).
  - `admin`: todo lo de `monitorista` + disparar conciliación manual con Tive (`tive:sync:run`, #7) + gestionar usuarios y roles (`users:manage`).
  IF el rol no posee el permiso requerido, THEN THE SYSTEM SHALL responder `403 Forbidden` sin ejecutar la acción ni llamar a Tive. Verificable con tests unitarios de `requirePermission` y de matriz para ambos roles.
- **R6**: WHEN un usuario autenticado ejecuta `CreateUser` o `ChangeUserRole` (#9), THE SYSTEM SHALL persistir un registro en la tabla `audit_log` (creada con migración Drizzle propia de #9: `id` bigserial PK, `actor_user_id` uuid FK → `users(id)` `ON DELETE RESTRICT`, `action` text `NOT NULL`, `target_id` text anulable, `detail` jsonb anulable, `occurred_at` timestamptz `NOT NULL DEFAULT now()`); además, THE SYSTEM SHALL propagar `actorUserId` (`users.id`) en el contexto `AuthActor` de las rutas protegidas para que #10 lo persista en `incident_events.actor_user_id` (`specs/data-model/requirements.md` R8) y #7 reutilice `AuditLogger` para `audit_log`. Verificable con un test de integración sobre `audit_log` tras `CreateUser`/`ChangeUserRole` y un test unitario de propagación de `AuthActor`.

### Gestión de usuarios, configuración y bootstrap

- **R7**: WHEN un usuario con rol `admin` invoca `GET /api/auth/users`, `POST /api/auth/users` (`{ email, password, role }`) o `PATCH /api/auth/users/:id/role` (`{ role }`), THE SYSTEM SHALL validar email, contraseña (mínimo 8 caracteres) y rol (`admin` | `monitorista`), hashear la contraseña con `scrypt` y sal aleatoria antes de persistir en `users`, y responder `200`/`201` sin `password_hash`; IF `lower(email)` ya existe en `users`, THEN THE SYSTEM SHALL responder `409 Conflict`; IF el usuario autenticado tiene rol `monitorista`, THEN THE SYSTEM SHALL responder `403 Forbidden`. Verificable con tests HTTP y de integración contra Postgres.
- **R8**: WHEN se carga la configuración mediante `loadAuthConfig(env)` y `loadSeedAdminConfig(env)` en `apps/api/src/config/config.ts` (siguiendo el patrón de `loadTiveConfig` sin alterar `loadConfig`), THE SYSTEM SHALL leer `AUTH_SESSION_SECRET` (opcional al arrancar, mínimo 32 caracteres si está presente), `AUTH_SESSION_TTL_HOURS` (entero positivo, por defecto `12`), `ADMIN_EMAIL` y `ADMIN_PASSWORD` únicamente desde `env`, lanzando `ConfigError` que nombra la variable sin su valor si algún valor presente es inválido; IF `AUTH_SESSION_SECRET` falta o está vacío en runtime, THEN `/api/auth/*` y las rutas protegidas SHALL responder `503` mientras las rutas públicas del tablero y `GET /health` siguen funcionando. Todas estas variables SHALL constar en `CONFIG_ENV_VARS`, `.env.example` (con valores de ejemplo no secretos, incluido un `AUTH_SESSION_SECRET` de ≥ 32 caracteres) y `docs/conventions.md`. Verificable con tests unitarios de `loadAuthConfig`, `loadSeedAdminConfig`, `CONFIG_ENV_VARS` y arranque sin `AUTH_SESSION_SECRET`.
- **R12**: WHEN se ejecuta el comando explícito `pnpm --filter @tive/api auth:seed-admin` con `DATABASE_URL`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` válidos (mínimo 8 caracteres), THE SYSTEM SHALL crear o actualizar de forma idempotente el usuario con `role = 'admin'` y contraseña hasheada con `scrypt` en `users`; IF falta `ADMIN_EMAIL`/`ADMIN_PASSWORD` o la contraseña tiene menos de 8 caracteres, THEN THE SYSTEM SHALL abortar con exit code distinto de 0 nombrando la variable sin imprimir su valor. Verificable con un test de integración contra Postgres.

### Seguridad, arquitectura y frontend

- **R9**: THE SYSTEM SHALL garantizar que ninguna respuesta HTTP, mensaje de error ni registro de `audit_log` o traza del módulo `auth` incluya `password`, `password_hash`, `AUTH_SESSION_SECRET`, `ADMIN_PASSWORD` ni el valor completo de la cookie de sesión. Verificable con tests unitarios con marcadores secretos.
- **R10**: THE SYSTEM SHALL organizar `apps/api/src/auth/` según [[../../docs/architecture|architecture]]: entidades, matriz de permisos, errores de dominio y puertos (`UserRepository`, `PasswordHasher`, `SessionService`, `AuditLogger`) en `domain/` sin imports de `hono`, `pg`, `drizzle` ni `infrastructure/`; casos de uso (`Login`, `GetCurrentUser`, `ListUsers`, `CreateUser`, `ChangeUserRole`) en `application/` dependiendo solo de puertos de `domain/`; y adaptadores (`DrizzleUserRepository`, `DrizzleAuditLogger`, `ScryptPasswordHasher`, `HmacSessionService`, middleware Hono y `auth.routes.ts`) en `infrastructure/` junto con la tabla `audit_log` en `apps/api/src/db/schema.ts` y su migración Drizzle en `apps/api/drizzle/`, cumpliendo `apps/api/src/architecture.test.ts` y un test de presencia del módulo.
- **R11**: WHEN `apps/web/` exista (tras #11 `web-dashboard`), THE SYSTEM SHALL proveer en la SPA una vista/modal de inicio de sesión (`POST /api/auth/login`), un indicador del usuario autenticado y cierre de sesión (`GET /api/auth/me`, `POST /api/auth/logout`), y guardias en las acciones protegidas que redirijan/abran el login ante `401` y muestren un aviso de permisos insuficientes ante `403` sin ejecutar la acción. Verificable con tests de navegador (Playwright) sobre la SPA servida con el proxy `/api`.

## Fuera de alcance

- Implementación de los endpoints de incidencias (#10 `alert-status-sync`) o conciliación manual (#7 `reconciliation`), que aplicarán `requireAuth`/`requirePermission` de #9.
- Registro público de usuarios, recuperación de contraseña por email, OAuth/SSO externo para operadores, MFA o limitación de intentos/rate limit en `POST /api/auth/login`.
- Tabla persistente `sessions` para revocación individual antes del TTL (puede añadirse en una migración futura si se requiere).
- Proyección pública concreta de los datos del tablero (H4 pertenece a #11 `web-dashboard`, aunque R1 respeta su frontera).

## Decisiones tomadas (2026-12-07)

> Resoluciones vinculantes del humano (H1–H5) y propuestas por defecto aprobadas tras el cross-check de #6, #9 y #11 (`progress/spec_crosscheck_6_9_11.md`).

1. **Matriz de permisos `admin` y `monitorista` (H2)**: Sin sesión solo lectura del tablero (`GET /health`, `GET /api/dashboard/*`); `monitorista` = cambiar estado de incidencias o alertas y comentar en Tive (`tive:alert:write`) + consultar Tive en vivo (`tive:read`); `admin` = todo lo de `monitorista` + conciliación manual (`tive:sync:run`) + gestión de usuarios y roles (`users:manage`). Copiada íntegramente en R5.
2. **Auditoría persistente en `audit_log` (H3)**: Las acciones administrativas (`CreateUser`, `ChangeUserRole` en #9, y futura conciliación manual en #7) se persisten en una tabla nueva `audit_log` creada con migración Drizzle propia de #9 (no solo `stdout`). Las acciones sobre incidencias (#10) reciben `actorUserId` para `incident_events.actor_user_id`.
3. **Mecanismo de sesión, TTL, `Secure` y rol vigente**: Cookie `HttpOnly`, `SameSite=Lax`, `Path=/` (`Secure` en producción) con payload firmado HMAC-SHA256 y TTL por defecto de `12` h. `requireAuth` relee `users` por `sub` en cada petición protegida para evitar permisos obsoletos tras `PATCH .../role` o borrado.
4. **Prefijo `/api/auth/*` y tolerancia ante falta de `AUTH_SESSION_SECRET`**: Rutas bajo `/api/auth/*` para alinearse con el proxy `/api` de `apps/web/` (#11). Si falta `AUTH_SESSION_SECRET`, `/api/auth/*` y rutas protegidas responden `503` sin tumbar el tablero público ni `GET /health`.
5. **Alcance frontend (`apps/web/`) en #9**: Añadido R11 para cubrir el criterio *"en front y backend"* en `apps/web/` (login, indicador de sesión y guardias `401`/`403`); se implementa tras #11 `web-dashboard`.
6. **Bootstrap del primer `admin` (`auth:seed-admin`)**: Comando explícito `pnpm --filter @tive/api auth:seed-admin` con `loadSeedAdminConfig(env)` en `config.ts` y valores de ejemplo en `.env.example` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`), cumpliendo `config.test.ts`.
7. **Frontera con H1, H4 y H5**: H1 (cierre del sensor no resuelve la incidencia), H4 (proyección pública con coordenadas a 2 decimales sin IDs/direcciones) y H5 (teselas OSM con atribución) rigen #6 y #11; #9 respeta esa frontera manteniendo las lecturas públicas sin sesión (R1) y las acciones de Tive protegidas (R4–R5).

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-07) ← usar YYYY-MM-DD; gate obligatorio antes de implementar
