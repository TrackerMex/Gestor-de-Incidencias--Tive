# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

Ninguna feature en curso.

---

## Plantilla (sesión sin iniciar)

```
feature: —
inicio: —
agentes lanzados: —
estado: sin sesión activa
```

---

_Cuando inicies una sesión, reemplaza la plantilla con:_

```
feature: <nombre de la feature>
id: <id en feature_list.json>
inicio: <fecha y hora>
plan:
  - <paso 1>
  - <paso 2>
estado: pending / spec_ready / in_progress / done
bloqueos: —
spec_author: pendiente / en curso / done
implementer: pendiente / en curso / done
reviewer: pendiente / en curso / aprobado / rechazado
```

### Nota del leader (2026-12-08): exploración de solo lectura de la cuenta Omnisource

A petición del humano se leyó la cuenta Omnisource con el transporte de solo lectura de la fase 1 (solo GET y /authenticate; 12 peticiones, todas 200). Sin escrituras en Tive y sin datos versionados.

- `GET /Accounts` lista 5 cuentas: Omnisource, Admin Tracker, Test, Tavi Logistics y Kensa Logistics.
- Omnisource tiene dispositivos y envíos activos con alertas recientes (Test no tiene datos).
- **Hallazgo:** la alerta REST real trae el tipo y la fecha dentro de `details[].type` / `details[].dateTime` y `trigger.type`, con `accountId`, `isClosed`, `statusChanges[]` y `comments[]`. `TiveAlert` del cliente #5 espera `type` y `dateTime` en la raíz, así que hoy los lee como vacíos. Afecta a la conciliación (#6) y a lo que muestra «Consultar en Tive». Igual que `accountName` vs `name` en `/Accounts`.
- Cada alerta trae `accountId`: base para la propuesta multi-cuenta.

### Decisión del humano (2026-12-08): solo Omnisource

- Se usará solo la cuenta **Omnisource** (la única con datos). No se hace la propuesta multi-cuenta.
- En local: `TIVE_READ_ONLY=true`, Account ID de Omnisource en `.env` y conciliación inicial de 7 días (`RECONCILIATION_INITIAL_LOOKBACK_HOURS=168`).
- Pendiente para la fase 2: el webhook de Tive sigue suscrito a Omnisource, Test y Kensa Logistics; conviene dejarlo solo en Omnisource para no recibir eventos de otras cuentas.
