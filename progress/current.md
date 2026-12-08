# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

Ninguna feature en curso. No queda ninguna spec aprobada sin implementar.

Esperan al humano:
- Aprobar las specs en borrador de #7, #8, #13, #14 y #15 (ramas `spec/<name>`; resumen y 21 preguntas en `progress/specs_para_aprobar.md`).
- #4 `webhook-live-test`: accesos y credenciales de Tive y un VPS (`progress/explore_webhook-live-test.md`).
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
