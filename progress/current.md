# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: tive-alert-presets
id: 28
inicio: 2026-12-15 · análisis desde main 721c4b6
plan: auditar evidencia local, estimar el selector por cuenta y preparar el borrador de la primera etapa
estado: pending
bloqueos: el servidor conserva credenciales de ejemplo. No hay consulta real ni cambios en Tive.
spec_author: borrador terminado en specs/tive-alert-presets/requirements.md, pendiente de aprobación humana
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
