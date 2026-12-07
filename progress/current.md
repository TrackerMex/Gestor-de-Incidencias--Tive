# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: auth-roles
id: 9
issue: TIV-8
inicio: 2026-12-07
rama: TIV-8-auth-roles (worktree .worktrees/impl-auth-roles)
plan:
  - implementer: OpenCode (herdr w2:p3), TDD de R1–R12 → progress/impl_auth-roles.md
  - reviewer: Antigravity (herdr w2:p4) → progress/review_auth-roles.md
  - en paralelo: Codex enmienda la spec #11 (rama spec/web-dashboard-amend), que necesita una nueva aprobación humana
  - siguiente: #11 web-dashboard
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
