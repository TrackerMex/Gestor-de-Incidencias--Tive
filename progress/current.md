# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: event-worker
id: 6
issue: TIV-4
inicio: 2026-12-07
rama: TIV-4-event-worker (worktree .worktrees/impl-event-worker)
plan:
  - implementer: OpenCode (herdr w2:p3), TDD de R1–R13 → progress/impl_event-worker.md
  - reviewer: Antigravity (herdr w2:p4) → progress/review_event-worker.md
  - siguientes: #9 auth-roles → #11 web-dashboard
estado: in_progress
modo: supervisor automático
bloqueos: —
implementer: done (progress/impl_event-worker.md en la rama)
reviewer: en curso (Antigravity)
```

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
