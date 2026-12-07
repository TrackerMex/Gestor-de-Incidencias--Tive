---
feature: "project-foundation"
status: approved     # draft | approved
tags: [harness, spec]
---

# Trazabilidad — [[project-foundation]]

| Requisito | Test (archivo::nombre) | Commit (hash + mensaje) |
|---|---|---|
| R1 | `tests/workspace-install.integration.test.ts::R1: pnpm install --frozen-lockfile instala el workspace` | `26b2090` feat(foundation): pnpm workspace with pinned toolchain, test and typecheck scripts |
| R2 | `tests/toolchain.test.ts::R2: toolchain fijada en el package.json raíz` | `26b2090` feat(foundation): pnpm workspace with pinned toolchain, test and typecheck scripts |
| R3 | `tests/docker-compose.test.ts::R3: docker-compose.yml declara un único Postgres 18 con healthcheck`; `tests/docker-compose.integration.test.ts::R3: docker compose up deja Postgres healthy en 60 s o menos` | `e4f70d7` feat(foundation): local Postgres 18 via docker compose with healthcheck |
| R4 | `apps/api/src/app.test.ts::R4: GET /health con la base arriba responde 200`; `apps/api/src/health/application/check-health.use-case.test.ts::R4: la base responde → la salud reporta la base arriba` | `7714d76` feat(health): GET /health use case and Hono route with timeout, layered module |
| R5 | `apps/api/src/app.test.ts::R5: GET /health con la base caída responde 503 sin filtrar detalles`; `apps/api/src/health/application/check-health.use-case.test.ts::R5: la base no es alcanzable o la consulta falla → base caída` | `7714d76` feat(health): GET /health use case and Hono route with timeout, layered module |
| R6 | `apps/api/src/app.test.ts::R6: GET /health responde 503 antes de HEALTH_DB_TIMEOUT_MS + 1000 ms`; `apps/api/src/health/application/check-health.use-case.test.ts::R6: la consulta no termina en el timeout → base caída` | `7714d76` feat(health): GET /health use case and Hono route with timeout, layered module |
| R7 | `apps/api/src/health/infrastructure/postgres-database-health-probe.integration.test.ts::R7: el adaptador Postgres reporta el estado real de la base` | `af5cea1` feat(health): Postgres health probe adapter and test:integration suite |
| R8 | `apps/api/src/architecture.test.ts::R8: domain y application no importan hono, pg ni infrastructure` | `7714d76` feat(health): GET /health use case and Hono route with timeout, layered module |
| R9 | `apps/api/src/config/config.test.ts::R9: configuración solo desde variables de entorno` | `2c8b942` feat(api): environment config and composition root for the API server |
| R10 | `tests/test-scripts.test.ts::R10: pnpm test ejecuta node:test sobre los tests unitarios del workspace` | `26b2090` feat(foundation): pnpm workspace with pinned toolchain, test and typecheck scripts |
| R11 | `tests/test-scripts.test.ts::R11: pnpm typecheck ejecuta tsc --noEmit estricto en todo el workspace` | `26b2090` feat(foundation): pnpm workspace with pinned toolchain, test and typecheck scripts |
| R12 | `tests/init-config.test.ts::R12: init.config.sh define install, test y typecheck reales`; verificación: `./init.sh` sin avisos "vacío — se salta" para install/test/typecheck | `3007edf` feat(foundation): real install, test and typecheck commands in init.config.sh |
| R13 | `tests/integration-scripts.test.ts::R13: pnpm test:integration ejecuta los *.integration.test.ts contra Postgres` (+aserción: el hijo sin DATABASE_URL termina en <30 s, sin handles vivos); `apps/api/src/health/infrastructure/postgres-database-health-probe.test.ts::R13: la sonda rechaza connectionString vacía sin abrir conexiones` | `af5cea1` feat(health): Postgres health probe adapter and test:integration suite; `fee7361` fix(health): rechaza connectionString vacía sin abrir el pool (R13) |

Regla: el reviewer no aprueba si alguna fila queda "pendiente".
Convención de commit: `feat(<scope>): <desc> (R1,R2)`.
El implementer actualiza esta tabla tras cada commit; el reviewer la valida
al aprobar (ver [[../../docs/specs|specs]] y [[../../CHECKPOINTS|CHECKPOINTS]] C5).
