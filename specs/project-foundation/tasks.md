---
feature: "project-foundation"
status: draft        # draft | approved
tags: [harness, spec]
---

# Tareas — [[project-foundation]]

> Disciplina TDD. Cada tarea corresponde a un requisito de [[requirements]] y
> tiene siempre los mismos 3 sub-items, en este orden. En los requisitos de
> tooling (R1, R3, R10–R12) el "rojo" es el comando de verificación fallando
> antes de existir la configuración.

## R1 — `pnpm install --frozen-lockfile` instala el workspace

- [ ] (1) Escribir test que falla para R1 (comando falla sin manifest/lockfile)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R2 — Toolchain fijada con `packageManager` y `devEngines`

- [ ] (1) Escribir test que falla para R2
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R3 — Postgres 18 en Docker Compose queda `healthy`

- [ ] (1) Escribir test que falla para R3 (sin `docker-compose.yml` no hay servicio healthy)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R4 — `GET /health` → 200 con la base arriba

- [ ] (1) Escribir test que falla para R4
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R5 — `GET /health` → 503 con la base caída, sin filtrar detalles

- [ ] (1) Escribir test que falla para R5
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R6 — Timeout de la comprobación → 503 en menos de 3000 ms

- [ ] (1) Escribir test que falla para R6
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R7 — Adaptador Postgres real: arriba contra Compose, caída sin excepción

- [ ] (1) Escribir test que falla para R7
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R8 — Capas domain/application sin imports prohibidos

- [ ] (1) Escribir test que falla para R8
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R9 — Configuración solo por entorno, aborta sin `DATABASE_URL`, `.env.example` completo

- [ ] (1) Escribir test que falla para R9
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R10 — `pnpm test` ejecuta `node:test` sobre todo el workspace

- [ ] (1) Escribir test que falla para R10
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R11 — `pnpm typecheck` con `tsc --noEmit` estricto

- [ ] (1) Escribir test que falla para R11
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R12 — `init.config.sh` con comandos reales y `./init.sh` en verde

- [ ] (1) Escribir test que falla para R12 (`./init.sh` avisa "vacío — se salta")
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes

## R13 — `pnpm test:integration` ejecuta los tests de integración contra Postgres

- [ ] (1) Escribir test que falla para R13 (el script no existe / falla con la base caída)
- [ ] (2) Implementación mínima que lo pasa
- [ ] (3) Refactor con tests verdes
