# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: webhook-live-test
id: 4
issue: TIV-1
inicio: 2026-12-08
rama: TIV-1-webhook-live-test (worktree .worktrees/impl-webhook-live-test)
plan:
  - implementer: Codex (herdr w2:p1), fase 1 local R1–R6 → progress/impl_webhook-live-test.md (commit 8d29d06)
  - reviewer: OpenCode (herdr w2:p3) → progress/review_webhook-live-test.md: fase 1 APROBADA e integrada; fase 2 (R7–R12) pendiente de VPS/DNS/permisos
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
