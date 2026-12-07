# review: auth-roles
Fecha: 2026-12-07
Veredicto: APROBADO

Feature #9 · TIV-8 · rama `TIV-8-auth-roles` (worktree `.worktrees/impl-auth-roles/`, commits `46aa731`..`a6aaad0` sobre `main`).
Revisado contra: `specs/auth-roles/requirements.md` (R1–R12 + "Decisiones tomadas"),
`design.md`, `traceability.md`, `docs/architecture.md`, `docs/conventions.md` y `CHECKPOINTS.md` C2–C7.

## Verificación independiente (hecha por el reviewer)

| Punto | Resultado |
|---|---|
| `./init.sh` sin argumentos en el worktree | **exit 0** (`Tests pasados (17 s)`): apps/api unit 224/224 (2545,08 ms), raíz unit 24/24, apps/api integration 82/82 (10873,40 ms), raíz integration 4/4 (1037,53 ms); `fail 0`, `skipped 0`; typecheck estricto sin errores. |
| Matriz de roles (H2, R5) | `ROLE_PERMISSIONS` en `auth-types.ts`: `monitorista` → `['tive:alert:write', 'tive:read']`; `admin` → `['tive:alert:write', 'tive:read', 'tive:sync:run', 'users:manage']`; sin sesión solo lecturas públicas (`GET /health`). |
| Protección backend y sesión (R2–R4) | `requireAuth` verifica cookie `tive_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` en producción), firma HMAC-SHA256 con `timingSafeEqual` y expiración por TTL, y relee `users` por `sub` en cada petición protegida (`401` si no existe, rol vigente de DB). `requirePermission` devuelve `403` si falta permiso. |
| Tabla `audit_log` (H3, R6) | Migración `apps/api/drizzle/0005_audit-log.sql` + `schema.ts` (`actor_user_id` FK `ON DELETE RESTRICT`, índice `(actor_user_id, occurred_at)`); `DrizzleAuditLogger` persiste `CreateUser` y `ChangeUserRole`. |
| Contraseñas e higiene (R2, R9, R12) | `ScryptPasswordHasher` usa `scrypt` con sal aleatoria y `timingSafeEqual`; `POST /api/auth/login` devuelve `401` genérico (`invalid_credentials`) sin enumeración de usuarios; sin secretos/hashes/cookies en respuestas, errores ni `audit_log`; `seed-admin.ts` usa `loadSeedAdminConfig(process.env)` sin contraseña por defecto insegura. |
| Degradación sin `AUTH_SESSION_SECRET` (R8) | `main.auth.integration.test.ts::R8` confirma `/health` `200` y `/api/auth/*` `503` sin tumbar la API. |
| Compatibilidad con #3, #5 y #6 | Todos los tests de ingesta (#3), cliente Tive (#5) y worker (#6) pasan en `./init.sh`. |
| Capas y aislamiento (R10, C3) | `rg`, `auth-module.test.ts` y `architecture.test.ts` confirman `auth/domain` y `auth/application` sin imports de `drizzle`, `pg`, `hono` ni `infrastructure/`. |

## Checklist C2 — Estado coherente
- [x] Solo `auth-roles` `in_progress` en el worktree (`./init.sh` supera gates de `in_progress`)
- [x] `progress/impl_auth-roles.md` completo y consistente con `git log main..HEAD`

## Checklist C3 — Arquitectura
- [x] `auth/` organizado en `domain/`, `application/` e `infrastructure/`
- [x] Puertos en `domain/` son interfaces puras; `application/` depende solo de interfaces

## Checklist C4 — TDD
- [x] Cada requisito R1–R12 tiene al menos un test (`describe('R<n>: ...')`) que lo nombra
- [x] Historial de commits incremental por grupo de requisitos (`46aa731`, `8bf711f`, `d3ac437`, `e322f70`, `e78c048`, `fb71c66`, `4773922`, `a6aaad0`)

## Checklist C5 — Trazabilidad
- [x] `specs/auth-roles/traceability.md` sin filas "pendiente" (12/12 completas)
- [x] Todos los hashes de `traceability.md` (`46aa731`, `8bf711f`, `d3ac437`, `e322f70`, `e78c048`, `fb71c66`, `4773922`) existen en `main..HEAD` y corresponden a los tests y código de cada requisito
- [x] Commits siguen la convención `feat(auth): ... (R-ids)`

## Checklist C6 — Spec aprobada
- [x] `specs/auth-roles/requirements.md` con `status: approved` y casilla humana marcada (`2026-12-07`)

## Checklist C7 — Sin código huérfano
- [x] N/A — módulo nuevo (`auth/`), no reemplaza código existente

## Observaciones
Ninguna bloqueante. Nota de coordinación: la cobertura E2E de `/api/dashboard/*` (R1) y las vistas/guardias Playwright en `apps/web/` (R11) quedan diferidas hasta que #11 `web-dashboard` cree `apps/web/` y las rutas del tablero, tal como consta en `traceability.md` y `progress/impl_auth-roles.md`.

## Output de ./init.sh
```
══════════════════════════════════════════
  INIT — Tive · Gestor de Incidencias (Harness SDD)
══════════════════════════════════════════
→ Verificando entorno...
✅ node disponible (/home/pakotako/.local/share/pnpm/bin/node)
✅ pnpm disponible (/home/pakotako/.local/share/pnpm/bin/pnpm)
✅ docker disponible (/usr/bin/docker)
✅ graphify disponible (/home/pakotako/.local/bin/graphify)
→ Verificando variables de entorno...
✅ .env encontrado
✅   DATABASE_URL definida
→ Instalando dependencias...
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Done in 35ms using pnpm v12.26.0
✅ Dependencias instaladas (0 s)
→ Verificando coherencia del harness...
✅ Archivos del harness presentes
✅ feature_list.json válido
⚠️  Feature en progreso: auth-roles
✅ Feature 'project-foundation' supera los gates para done
✅ Feature 'data-model' supera los gates para done
✅ Feature 'webhook-receiver' supera los gates para done
✅ Feature 'tive-api-client' supera los gates para done
✅ Feature 'event-worker' supera los gates para done
✅ Feature 'auth-roles' supera los gates para in_progress
✅ Feature 'web-dashboard' supera los gates para spec_ready
✅ STATUS.md sincronizado con feature_list.json
→ Build...
⚠️  BUILD_CMD vacío en init.config.sh — se salta build
→ Ejecutando tests...
 Container gestor-de-incidencias--tive-postgres-1 Healthy 0.5s
apps/api unit: 224/224 pass, 0 fail, 0 skipped (duration_ms 2545.08)
raíz unit: 24/24 pass, 0 fail, 0 skipped
apps/api integration: 82/82 pass, 0 fail, 0 skipped (duration_ms 10873.40)
raíz integration: 4/4 pass, 0 fail, 0 skipped (duration_ms 1037.53)
✅ Tests pasados (17 s)
⚠️  LINT_CMD vacío en init.config.sh — se salta lint
→ Typecheck...
$ pnpm -r typecheck && tsc --noEmit -p .
$ tsc --noEmit -p .
✅ Typecheck sin errores
══════════════════════════════════════════
✅ Todo verde. Listo para trabajar.
  Features: 5/15 completadas | 8 pendientes
  Próxima feature:
  [#4] webhook-live-test (P1)
```
