# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

- **Feature**: #16 `ui-console` (TIV-16) · in_progress · implementer OpenCode (herdr w2:p3) en `.worktrees/impl-ui-console`, rama `TIV-16-ui-console`. Reviewer previsto: Antigravity (w2:p4).
- **Spec**: `specs/ui-console/requirements.md` (aprobada 2026-12-08). Referencia visual: `docs/design/maqueta/*.dc.html`. Exploración: `progress/explore_ui-maqueta.md`.
- **En paralelo (aprobado por el humano 2026-12-08)**: #18 `audit-and-tive-live` — Codex (w2:p1) implementa backend y componentes nuevos en `.worktrees/impl-audit-and-tive-live` (rama `TIV-18-audit-and-tive-live`); la integración en pantalla espera a que #16 entre a main. Sigue en `spec_ready` en feature_list.json hasta entonces.
- **También en paralelo (2026-12-08, el humano pidió apurar)**: #17 `ui-extensions` — Codex hace las piezas nuevas (Modo muro, Cierre guiado, Guardia móvil) en `.worktrees/impl-ui-extensions` (rama `TIV-17-ui-extensions`); el cableado en las pantallas espera a #16. OpenCode corrige los puntos I–L de #16 en `.worktrees/impl-ui-console-fix` mientras Antigravity revisa.
- **En cola**: #17 `ui-extensions` (spec aprobada 2026-12-08). #18 `audit-and-tive-live` (spec aprobada 2026-12-08). Orden: #16 → #17 → #18.
- **Espera al humano**: #4 (accesos de Tive y VPS) y el push.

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
