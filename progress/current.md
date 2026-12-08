# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: reconciliation
id: 7
issue: TIV-6
inicio: 2026-12-07
rama: TIV-6-reconciliation (worktree .worktrees/impl-reconciliation)
plan:
  - implementer: OpenCode (herdr w2:p3), TDD de R1–R10 + respuestas del humano → progress/impl_reconciliation.md
  - reviewer: Antigravity o Codex → progress/review_reconciliation.md
  - después: #13 → #8 → #14 → #15 (todas spec_ready)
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
