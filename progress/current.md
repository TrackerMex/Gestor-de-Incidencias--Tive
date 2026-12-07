# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: project-foundation
id: 1
issue: TIV-11
inicio: 2026-12-07
rama: TIV-11-project-foundation
plan:
  - implementer: TDD de R1–R13 según specs/project-foundation/tasks.md → progress/impl_project-foundation.md
  - reviewer: validar contra CHECKPOINTS.md y ./init.sh → progress/review_project-foundation.md
estado: in_progress
bloqueos: —
spec_author: done (spec aprobada 2026-12-07)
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
