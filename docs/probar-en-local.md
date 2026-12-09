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

### Completar la ubicación de lecturas ya guardadas (#24)

Las lecturas que la conciliación guardó antes de #24 tienen las medidas, pero no la ubicación. El comando `readings:backfill-locations` las completa con `GET /Shipments/{shipmentId}/trackerData`. Solo rellena latitud, longitud, dirección, método y el punto original en filas `api` del mismo envío que aún no tienen ubicación. No inserta lecturas ni toca las filas del webhook. Cada envío se escribe en una sola transacción, con su ventana: desde la primera lectura pendiente menos un minuto hasta la última más un minuto.

Primero, el plan. `--dry-run` solo lee el Postgres local: no carga las credenciales de Tive ni hace peticiones, y no escribe.

```bash
pnpm --filter @tive/api readings:backfill-locations --dry-run
```

Imprime una línea JSON con el número de envíos y de lecturas pendientes, las lecturas sin envío (que no se pueden completar), las páginas por envío y las peticiones estimadas (páginas más el token).

Después, el relleno. Exige `TIVE_READ_ONLY=true` y un tope `--max-requests` de 1 a 500. Sin ellos termina con código `1` antes de cualquier petición.

```bash
TIVE_READ_ONLY=true pnpm --filter @tive/api readings:backfill-locations --max-requests=50
```

- Usa su propio cliente y su propio token. Solo admite `POST /authenticate` y `GET /Shipments/{shipmentId}/trackerData`, sin redirecciones. El tope cuenta todas las peticiones, también el token y los reintentos.
- Si el tope no alcanza para un envío, el relleno para: ese envío queda intacto y los ya completados se conservan.
- Imprime un resumen JSON con el estado (`ok`, `partial` o `budget_exhausted`), los envíos procesados y fallidos, las filas completadas y pendientes, las peticiones hechas y los estados HTTP por ruta parametrizada. No incluye IDs, coordenadas, direcciones ni credenciales.
- Códigos de salida: `0` si todo fue bien, `1` por configuración, guardas o error, y `2` si el resultado es `partial` o `budget_exhausted`.
- Se puede repetir: lo ya completado no se vuelve a escribir y no avisa a la consola si nada cambia.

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
