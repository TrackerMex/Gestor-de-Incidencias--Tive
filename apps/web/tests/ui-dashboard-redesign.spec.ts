import { expect, test, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { startWeb } from './helpers/servers.ts';
import { fixture, type Role } from './helpers/visual/fixture.ts';

/**
 * #25 `ui-dashboard-redesign` (TIV-25). Requisitos de la fase 1 (R1–R16) y las partes de
 * R32–R36 que tocan a esta fase. Todas las rutas `/api/**` se simulan con la fixture visual común.
 */
const firstPort = 57308;
let root: string;
let stop: () => Promise<void>;

test.beforeAll(async ({}, worker) => {
  const port = firstPort + worker.parallelIndex;
  root = `http://127.0.0.1:${port}`;
  ({ stop } = await startWeb(path.join(import.meta.dirname, '..', 'dist'), port, 'http://127.0.0.1:1'));
});
test.afterAll(async () => {
  await stop?.();
});

/** Abre una ruta con la fixture, el ancho, el tema y el rol pedidos. */
async function open(
  page: Page,
  route: string,
  { width = 1440, height = 900, theme = 'dark', role = null }: Partial<Viewport> = {},
) {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
  const data = await fixture(page, theme);
  data.identify(role);
  await page.goto(`${root}${route}`);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  return data;
}
type Viewport = { width: number; height: number; theme: 'dark' | 'light'; role: Role };

test('R36 (#25): ningún test lee el CSSOM', () => {
  const tests = import.meta.dirname;
  const self = path.basename(import.meta.filename);
  const offenders: string[] = [];
  for (const file of readdirSync(tests, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.ts') || file === self) continue;
    const text = readFileSync(path.join(tests, file), 'utf8');
    for (const api of ['styleSheets', 'cssRules', 'cssText']) if (text.includes(api)) offenders.push(`${file}: ${api}`);
  }
  expect(offenders).toEqual([]);
});
