# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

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

---

## Trabajo en paralelo (sin feature in_progress)

```
inicio: 2026-12-07
specs en borrador (worktrees en .worktrees/, ramas spec/<feature>):
  - #2 data-model       → OpenCode   (herdr w2:p3)
  - #3 webhook-receiver → Codex      (herdr w2:p1)
  - #5 tive-api-client  → Antigravity (herdr w2:p4)
estado: escribiendo specs → aprobación humana → leader integra a main y pone spec_ready
```
