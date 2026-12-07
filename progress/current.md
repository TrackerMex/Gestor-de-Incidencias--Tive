# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: web-dashboard
id: 11
issue: TIV-10
inicio: 2026-12-07
rama: TIV-10-web-dashboard (worktree .worktrees/impl-web-dashboard)
plan:
  - implementer: OpenCode (herdr w2:p3), TDD de R1–R12 (spec enmendada) → progress/impl_web-dashboard.md
  - referencia visual: docs/design/maqueta.md (maqueta de diseño del cliente)
  - también cubre la deuda de #9: E2E de /api/dashboard/* (R1 de auth-roles) y guardias de Playwright (R11 de auth-roles)
  - reviewer: Antigravity (herdr w2:p4) → progress/review_web-dashboard.md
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
