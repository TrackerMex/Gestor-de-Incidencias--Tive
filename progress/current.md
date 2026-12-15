# Sesión activa

> Este archivo describe el estado de la sesión en curso.
> Al cerrar la sesión, mueve este contenido a progress/history.md y deja solo esta plantilla.

---

## Sesión en curso

```
feature: tive-alert-supervision (#29)
inicio: 2026-12-15 · fase 2 desde 8c25805
plan: 13:10 · implementar R1–R12, probar con datos simulados y verificar en revisión independiente
agentes lanzados: spec_author, dominio, ejecución, interfaz
estado: in_progress
spec_author: aprobado el 15 de diciembre por el usuario
implementer: 7191661 · pruebas focalizadas en verde, verificación completa en entorno aislado con datos sintéticos
reviewer: revisión independiente en curso en un segundo árbol de trabajo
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
