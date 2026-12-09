import { expect, test } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { MX_ZONE, formatMxDateTime } from '@/lib/format-mx.ts';

// Specs sin navegador de #23: el alias `@/` en Vite (R2) y en Playwright (R3).
const webDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test.describe('R2 (#23): Vite resuelve @/ hacia apps/web/src sin capturar los paquetes con ámbito', () => {
  let server: ViteDevServer;

  test.beforeAll(async () => {
    server = await createServer({
      configFile: path.join(webDir, 'vite.config.ts'),
      root: webDir,
      logLevel: 'silent',
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    });
  });

  test.afterAll(async () => {
    await server.close();
  });

  test('@/lib/api.ts se resuelve a apps/web/src/lib/api.ts', async () => {
    const importer = path.join(webDir, 'src', 'pages', 'Console.svelte');
    const resolved = await server.pluginContainer.resolveId('@/lib/api.ts', importer);
    expect(resolved?.id).toBe(path.join(webDir, 'src', 'lib', 'api.ts'));
  });

  test('@fontsource/ibm-plex-sans/400.css sigue resolviéndose al paquete', async () => {
    const importer = path.join(webDir, 'src', 'main.ts');
    const resolved = await server.pluginContainer.resolveId('@fontsource/ibm-plex-sans/400.css', importer);
    expect(resolved?.id).toMatch(/node_modules\/.*@fontsource\/ibm-plex-sans\/400\.css$/);
    expect(resolved?.id.startsWith(path.join(webDir, 'src'))).toBe(false);
  });
});

test.describe('R3 (#23): Playwright resuelve @/ también en importaciones de valores', () => {
  test('el spec usa un valor importado de @/lib/format-mx.ts', () => {
    expect(MX_ZONE).toBe('America/Mexico_City');
    expect(formatMxDateTime('2026-12-09T18:00:00.000Z')).toBe('2026-12-09 12:00:00');
  });
});
