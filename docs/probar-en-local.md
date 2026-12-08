# Probar el Gestor de Incidencias en local

Guía corta para levantar la app en tu máquina con lo que ya está en `main`.
No hace falta esperar a las features en curso: viven en otras ramas.

## Requisitos

- Postgres del proyecto arriba: `docker compose up -d` (nunca `docker compose down`).
- `.env` en la raíz (ya existe; las credenciales de Tive viven ahí y en `secrets/tive.md`, fuera de git).
- Dependencias: `pnpm install`.

## Pasos (desde la raíz del repo)

Terminal 1 — API (puerto 3000):

```bash
pnpm --filter ./apps/api db:migrate
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='elige-una-clave' pnpm --filter ./apps/api auth:seed-admin
pnpm --filter ./apps/api start
```

Terminal 2 — Front:

```bash
pnpm --filter ./apps/web dev
```

Abre <http://localhost:5173>.

- Sin sesión ves el tablero, la analítica y el Modo muro.
- Con sesión (correo y clave del `auth:seed-admin`) ves Administración, Auditoría,
  Atender / Resolver, observaciones, exportar a Excel y «Consultar en Tive».

## Qué esperar

- **Sincronización con Tive apagada** mientras `TIVE_ACCOUNT_ID` no esté en el `.env`
  de `main`: la API escribe «Sincronización con Tive deshabilitada» y no llama a Tive.
  Así puedes resolver incidencias sin tocar alertas reales.
- **Sin datos reales todavía:** las alertas de Tive llegan cuando el receptor esté
  publicado en `tive-test.trackersystem.tech` (fase 2 de #4). Para ver incidencias en
  local se usan los ejemplos firmados de la fase 1 de #4 (ver abajo cuando se integre).

## Datos de ejemplo (fase 1 de #4)

Pendiente: cuando se integre la fase 1 de `webhook-live-test`, aquí irá el comando
para enviar al receptor local ejemplos firmados de tracker, envío y alerta.
