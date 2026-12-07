#!/usr/bin/env bash
# init.config.sh — Comandos específicos del proyecto. Editar al instalar.

PROJECT_NAME="Tive · Gestor de Incidencias"

# Binarios del stack que deben existir en PATH. El harness detecta
# automáticamente node o python3 para validar feature_list.json.
REQUIRED_TOOLS=("node" "pnpm" "docker" "graphify")

# Variables de entorno críticas, ej: ("DATABASE_URL" "JWT_SECRET")
REQUIRED_ENV_VARS=("DATABASE_URL")

# Comandos del stack. Vacío = saltar con aviso.
# TEST_CMD levanta Postgres (docker compose, credenciales de .env), instala
# Chromium para la suite web de #11 y ejecuta los tests unitarios (incluido
# Playwright sobre el build de apps/web) y los de integración. Build y lint
# quedan fuera de alcance por ahora (Node 26 ejecuta TypeScript directamente).
INSTALL_CMD="pnpm install --frozen-lockfile"
BUILD_CMD=""
TEST_CMD="docker compose up -d --wait && pnpm --filter @tive/web exec playwright install chromium && pnpm test && pnpm test:integration"
LINT_CMD=""
TYPECHECK_CMD="pnpm typecheck"
