# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: ui-extensions
id: 17
issue: TIV-17
inicio: 2026-12-08
rama: TIV-17-ui-extensions (worktree .worktrees/impl-ui-extensions)
plan:
  - implementer: OpenCode (herdr w2:p3), TDD + respuestas del humano → progress/impl_ui-extensions.md
  - reviewer: Antigravity o Codex → progress/review_ui-extensions.md
estado: in_progress
modo: supervisor automático
bloqueos: —
implementer: en curso
reviewer: pendiente
```

En paralelo (aprobado por el humano): #18 `audit-and-tive-live` en `.worktrees/impl-audit-and-tive-live` (rama `TIV-18-audit-and-tive-live`); backend aprobado (`progress/review_audit-and-tive-live_backend.md`), falta montar las pantallas.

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
