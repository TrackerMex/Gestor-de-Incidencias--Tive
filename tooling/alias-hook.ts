// Hook de resolución del alias `@/` para Node (#23, R5).
//
// Node 26 ejecuta TypeScript con eliminación de tipos, pero no resuelve `@/`:
// sus importaciones de subruta nativas exigen el prefijo `#`. Este hook se
// precarga con `--import=<ruta de este archivo>` y traduce `@/<ruta>` a
// `<raíz del paquete que importa>/src/<ruta>`, la misma semántica que los
// `paths` (`@/*` → `./src/*`) del tsconfig de cada app. Depende del módulo que
// importa y no de una raíz fija: un solo hook sirve para `apps/api` y
// `apps/web`, y un módulo de una app cargado desde la otra resuelve hacia su
// propio `src/`.
//
// Siempre delega en `nextResolve`, así que conserva las validaciones de Node:
// un destino inexistente da `ERR_MODULE_NOT_FOUND` con la ruta resuelta. No
// sondea extensiones: el especificador lleva la extensión real (`.ts`).
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ALIAS = '@/';

/** Raíz del paquete de cada directorio ya visto: el del `package.json` más cercano. */
const packageRootByDir = new Map<string, string | undefined>();

/**
 * Sube directorios hasta el `package.json` más cercano. No usa
 * `module.findPackageJSON`: en Node 26.14 devuelve la ruta del propio módulo
 * cuando no hay ningún `package.json` por encima.
 */
function packageRootOf(dir: string): string | undefined {
  if (packageRootByDir.has(dir)) return packageRootByDir.get(dir);
  const parent = path.dirname(dir);
  const root = existsSync(path.join(dir, 'package.json'))
    ? dir
    : parent === dir
      ? undefined
      : packageRootOf(parent);
  packageRootByDir.set(dir, root);
  return root;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(ALIAS) && context.parentURL?.startsWith('file:')) {
      const root = packageRootOf(path.dirname(fileURLToPath(context.parentURL)));
      if (root !== undefined) {
        const target = path.join(root, 'src', specifier.slice(ALIAS.length));
        return nextResolve(pathToFileURL(target).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
