# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: audit-and-tive-live
id: 18
issue: TIV-18
inicio: 2026-12-08
rama: TIV-18-audit-and-tive-live (worktree .worktrees/impl-audit-and-tive-live); backend aprobado en progress/review_audit-and-tive-live_backend.md
plan:
  - implementer: Codex (backend + componentes) y OpenCode (integración en pantalla) → progress/impl_audit-and-tive-live.md
  - reviewer: Antigravity o Codex → progress/review_audit-and-tive-live.md
estado: in_progress
modo: supervisor automático
bloqueos: —
implementer: en curso
reviewer: pendiente
```

Accesos de Tive (2026-12-08): el humano entregó la clave del webhook y el Client ID/Secret de la API (guardados en `secrets/tive.md` y `.env`, fuera de git; falta el Account ID). Decidió probar primero en local y desplegar después. Codex redacta la spec de #4 en `.worktrees/spec-webhook-live-test`.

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
