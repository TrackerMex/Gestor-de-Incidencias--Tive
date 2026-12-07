# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: alert-status-sync
id: 10
issue: TIV-9
inicio: 2026-12-07
rama: TIV-9-alert-status-sync (worktree .worktrees/impl-alert-status-sync)
plan:
  - implementer: OpenCode (herdr w2:p3), TDD de R1–R16 → progress/impl_alert-status-sync.md
  - reviewer: Antigravity o Codex (el que esté libre) → progress/review_alert-status-sync.md
estado: in_progress
modo: supervisor automático (el humano está ausente)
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
