# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

Ninguna feature en curso. Las 14 features con spec aprobada están terminadas.

Esperan al humano:
- #4 `webhook-live-test`: accesos y credenciales de Tive y un VPS con HTTPS (`progress/explore_webhook-live-test.md`). Con payloads reales se confirman la equivalencia de AlertId webhook↔REST (#7), el identificador de envío y el campo de simulación (`apps/api/src/simulation/`).
- Push a GitHub: todo está solo en local.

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
