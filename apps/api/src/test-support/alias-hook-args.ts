import { fileURLToPath } from 'node:url';

// Argumentos del hook de alias `@/` (#23, R7) para los procesos hijos de Node que ejecutan código
// de una app. Un hijo lanzado con `process.execPath` no hereda `execArgv` y casi todos usan un
// entorno limpio, así que cada sitio los pasa de forma explícita: `[...aliasHookArgs, script]`.
// Es la fuente única para los tests de la API y los e2e de la web (que la importan en relativo).
const aliasHookPath = fileURLToPath(new URL('../../../../tooling/alias-hook.ts', import.meta.url));

export const aliasHookArgs: readonly string[] = ['--import', aliasHookPath];
