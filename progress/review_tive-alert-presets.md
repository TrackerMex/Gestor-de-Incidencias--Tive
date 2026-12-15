# Revisión independiente de TIV-28 · fase 1

15 de diciembre de 2026 · **APROBADO**

Revisé `05335f2`, incluida la implementación `b58e9cb`. Ejecuté `./init.sh` en un árbol de trabajo separado, con PostgreSQL de prueba e interfaz de red aislados. La instalación comenzó en `468c7c3`. Antes de las comprobaciones del arnés, del build y de las pruebas pasé a `3600797`, que contiene la corrección de arquitectura de #5 R12. Comprobé con Git que desde ahí hasta `05335f2` el árbol de archivos solo cambió en documentación, registro de sesión y trazabilidad. Verifiqué la guía, el [informe del implementador](impl_tive-alert-presets.md) y la tabla final.

## Criterios de cierre

- [x] C2. Solo #28 figuraba en curso. El estado y el recuento concordaban con la sesión activa.
- [x] C3. El dominio tiene contratos y transformaciones sin infraestructura. La coordinación en `verification/application` depende del puerto de lectura. El adaptador restringe el origen y las rutas, usa OAuth y envía la cuenta en la cabecera.
- [x] C4. Las 23 pruebas específicas cubren R1–R10. El historial local agrupa las pruebas en `55276c4` antes de `b58e9cb`. El coordinador separó los commits después de integrar los cambios y documentó el proceso.
- [x] C5. Verifiqué los diez nombres de prueba en sus archivos y las referencias al commit de implementación. `bash scripts/validate-feature-gates tive-alert-presets done` devolvió 0.
- [x] C6. Los requisitos aprobados el 15 de diciembre conservan la autorización registrada en `c708735` y su texto.
- C7 no aplica. Es una herramienta adicional que no sustituye otro módulo.

## Comprobación independiente de la auditoría

Ejecuté la CLI en una terminal interactiva con `fetch` simulado y verifiqué que el listado muestra la cuenta sintética. La invocación documentada con `pnpm --silent` evita que el gestor de paquetes repita los argumentos en sus mensajes de diagnóstico.

También conecté el transporte con la orquestación y los informes mediante respuestas sintéticas. Seleccioné dos cuentas con el mismo ID de preset y repetí una de ellas. El ensayo produjo 23 solicitudes simuladas, una de autenticación, una de listado y 15 y 6 GET respectivamente. Solo A1 coincidió con los diez nombres. Las asignaciones y los indicadores de batería y luz se mantuvieron separados, incluso con IDs coincidentes. Un 403 por dispositivo quedó registrado en cada cuenta sin interrumpir la lectura posterior de las alertas del envío.

Comprobé los trece puntos de ambos informes y busqué las cadenas de control de nombres, identificadores, credenciales, destinatarios y cuerpos de error en la salida y los archivos. No aparecieron. Eliminé los informes temporales. No se usaron credenciales reales ni se contactó con la API operativa. La cobertura y la entrega efectiva en las cuentas del usuario siguen sin verificar.

## Resultado de la ejecución independiente

El build de la aplicación web con Vite finalizó correctamente. Pasaron 1.134 pruebas sin omisiones. Revisé la salida del arnés completo y estos son sus resultados.

| Grupo | Aprobadas |
|---|---:|
| API unitaria | 502 |
| Web unitaria | 101 |
| Playwright | 269 |
| Raíz unitaria | 54 |
| API de integración | 204 |
| Raíz de integración | 4 |

```text
apps/web pretest: ✓ built in 5.60s
apps/web test:   269 passed (12.7m)
✅ Tests pasados (921 s)
All matched files use the correct format.
✅ Lint sin errores
apps/web typecheck: svelte-check found 0 errors and 0 warnings
✅ Typecheck sin errores
✅ Todo verde. Listo para trabajar.
```

El proceso terminó con código 0. Antes del cierre administrativo también pasó la validación de requisitos y trazabilidad para el estado `done`.
