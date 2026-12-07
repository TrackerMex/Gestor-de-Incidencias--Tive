# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: alert-catalog
id: 12
issue: TIV-12
inicio: 2026-12-07
rama: TIV-12-alert-catalog (worktree .worktrees/impl-alert-catalog)
plan:
  - implementer: OpenCode (herdr w2:p3), TDD de R1–R10 → progress/impl_alert-catalog.md
  - reviewer: Antigravity o Codex (el que esté libre) → progress/review_alert-catalog.md
  - siguiente: #10 alert-status-sync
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
