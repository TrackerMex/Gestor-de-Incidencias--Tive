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
INGESTION_SPOOL_DIR="$PWD/data/spool" pnpm --filter ./apps/api start
```

`INGESTION_SPOOL_DIR` es obligatoria porque el receptor del webhook está activo
(`data/` está fuera de git).

Terminal 2 — Front:

```bash
pnpm --filter ./apps/web dev
```

Abre <http://localhost:5173>.

- Sin sesión ves el tablero, la analítica y el Modo muro.
- Con sesión (correo y clave del `auth:seed-admin`) ves Administración, Auditoría,
  Atender / Resolver, observaciones, exportar a Excel y «Consultar en Tive».

## Qué esperar

- Sin credenciales REST configuradas, el tablero local puede usar los ejemplos firmados.
- Con credenciales y cuenta configuradas, la conciliación de arranque puede recuperar envíos activos y alertas recientes. Las entregas entrantes del webhook real corresponden a la fase 2 de #4.

## Lecturas reales de Tive en local

Configura el Client ID, el Client Secret y el ID de la cuenta autorizada en el `.env` privado. Para probar con datos reales sin enviar cambios a Tive, arranca la API con:

```bash
TIVE_READ_ONLY=true pnpm --filter @tive/api start
```

La conciliación y «Consultar en Tive» siguen disponibles. Atender, Resolver y guardar observaciones quedan en el Postgres local. El detalle muestra «Solo lectura: no se envía a Tive» y las acciones realizadas en este modo no generan reintentos. Los trabajos anteriores quedan en pausa mientras el modo está activo. El valor de `TIVE_READ_ONLY` por defecto es `false`.

## Datos de ejemplo (fase 1 de #4)

Ya está en `main`. Con la API
arriba (Terminal 1) y el worker activo, en una tercera terminal:

```bash
pnpm --filter @tive/api webhook:demo
```

Firma en memoria con la clave del `.env` y envía a `127.0.0.1` un tracker, un envío
y una alerta (ficticios). Cada ejecución crea una alerta nueva con la hora actual,
así que en el tablero aparece una incidencia de `demo-device-a`; repítelo para ver
varias y oír el aviso por voz. Si la API usa otro puerto: `PORT=3001 pnpm --filter @tive/api webhook:demo`.

Para arrancar la API de demostración sin la integración REST de Tive:

```bash
TIVE_CLIENT_ID= TIVE_CLIENT_SECRET= INGESTION_SPOOL_DIR="$PWD/data/spool" pnpm --filter ./apps/api start
```
