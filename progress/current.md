# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: webhook-receiver
id: 3
issue: TIV-3
inicio: 2026-12-07
rama: TIV-3-webhook-receiver (worktree .worktrees/impl-webhook-receiver)
plan:
  - implementer: Codex (herdr w2:p1), TDD de R1–R11, SIN commits (los hace el leader) → progress/impl_webhook-receiver.md
  - reviewer: OpenCode (herdr w2:p3) → progress/review_webhook-receiver.md
estado: in_progress
modo: supervisor automático
bloqueos: —
implementer: en curso
reviewer: pendiente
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
