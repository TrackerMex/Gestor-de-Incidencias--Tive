# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: data-model
id: 2
issue: TIV-2
inicio: 2026-12-07
rama: TIV-2-data-model (worktree .worktrees/impl-data-model)
plan:
  - implementer: OpenCode (herdr w2:p3), TDD de R1–R14 → progress/impl_data-model.md
  - reviewer: Antigravity (herdr w2:p4) → progress/review_data-model.md
  - en paralelo: Codex (herdr w2:p1) explora la #4 → progress/explore_webhook-live-test.md
estado: in_progress
modo: supervisor automático (cierre y merge local autorizados por el humano)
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
