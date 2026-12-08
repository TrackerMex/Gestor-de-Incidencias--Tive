---
feature: "webhook-live-test"
status: approved
tags: [harness, spec, enmienda]
---

# Enmienda — lectura real de Omnisource y modo solo lectura

TIV-1 (#4). Sale de la exploración de solo lectura del 2026-12-08 (`progress/current.md`):
la cuenta Test no tiene datos y la alerta REST real tiene otra forma que la esperada por
el cliente de #5. El humano eligió «Arreglar y modo lectura» para ver Omnisource en el
tablero local sin modificar nada en Tive.

Forma real observada de `GET /Shipments/{id}/alerts` (`data[]`, solo claves):
`alertId, accountId, deviceId, deviceName, shipmentId, publicShipmentId, isClosed,
details[{type, details, dateTime, reasons[], location}], trigger{alertPresetId, type,
alertOn, isEnabled, …}, statusChanges[{toStatus, createdAt}], comments[]`.

## Requisitos

- **A1**: WHEN el cliente de #5 recibe alertas REST con la forma real, THE SYSTEM SHALL
  obtener el tipo de `details[].type` (o `trigger.type` si falta) y la fecha del
  `details[].dateTime` más reciente, y conservar `accountId` e `isClosed`, sin perder
  compatibilidad con la forma anterior. Tests con un fixture anonimizado de la forma real.
- **A2**: WHEN se usan lecturas de tracker data, envío, dispositivo o cuenta con forma real
  distinta de la esperada, THE SYSTEM SHALL mapearlas igual que en A1 (el implementer
  verifica las claves reales con el transporte de solo lectura de la fase 1, sin versionar
  valores reales). `GET /Accounts` usa `accountName`.
- **A3**: WHERE `TIVE_READ_ONLY=true`, THE SYSTEM SHALL no emitir ninguna escritura a Tive
  (ni `PUT` de estado de alertas ni otra): Atender, Resolver y observaciones se guardan solo
  en local, la sincronización queda en un estado visible «Solo lectura: no se envía a Tive»
  y no se reintenta. Conciliación, «Consultar en Tive» y demás lecturas siguen activas.
  Por defecto `false`; documentado en `.env.example` y `docs/probar-en-local.md`.
- **A4**: WHEN la API local arranca con `TIVE_READ_ONLY=true` y el Account ID de Omnisource,
  THE SYSTEM SHALL traer por conciliación los envíos activos y sus alertas recientes y
  mostrarlos como incidencias con tipo y severidad del catálogo, dentro del límite de la API.

## Fuera de alcance

- Multi-cuenta simultánea (varias cuentas a la vez): propuesta aparte.
- Cambios en el webhook o en la configuración de Tive.

## Aprobación

- [x] Aprobado por humano (fecha: 2026-12-08; opción «Arreglar y modo lectura» elegida en la sesión)
