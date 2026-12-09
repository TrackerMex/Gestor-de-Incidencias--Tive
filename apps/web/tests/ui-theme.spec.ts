import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47233;
const WEB_PORT = 57233;
const dbUrl = scratchDatabaseUrl('web-ui-theme');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** R5: IBM Plex empaquetada y tokens visuales de la maqueta. */
test.describe('R5/R6: tipografía, tokens y tema de la maqueta', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    await seedDashboard(dbUrl, {
      incidents: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          status: 'open',
          deviceId: 'dev-plex',
          openedAt: '2026-12-01T12:00:00.000Z',
        },
      ],
    });
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('Plex Sans y Plex Mono cargadas desde el propio bundle', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('link', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const loaded = await page.evaluate(() => {
      const faces = [...document.fonts].map((f) => ({
        family: f.family,
        weight: String(f.weight).split(' ')[0],
        status: f.status,
      }));
      const rule = (family: string, weight: string): boolean =>
        faces.some((f) => f.family === family && f.weight === weight);
      const loadedWeight = (family: string, weight: string): boolean =>
        faces.some((f) => f.family === family && f.weight === weight && f.status === 'loaded');
      return {
        sans: loadedWeight('IBM Plex Sans', '400'),
        sansBold: rule('IBM Plex Sans', '600') || rule('IBM Plex Sans', '700'),
        mono: loadedWeight('IBM Plex Mono', '400'),
        monoSemi: rule('IBM Plex Mono', '600'),
      };
    });
    assertLoaded(loaded);
  });

  test('tokens: base 14px, radios 6/8/4 y escala KPI en la hoja', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('link', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
    const tokens = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      const panel = document.querySelector('.panel');
      const rules: Record<string, string> = {};
      for (const sheet of [...document.styleSheets]) {
        let list: CSSRuleList | null = null;
        try {
          list = sheet.cssRules;
        } catch {
          continue;
        }
        if (list === null) continue;
        for (const rule of [...list]) {
          if (
            rule instanceof CSSStyleRule &&
            (rule.selectorText === '.sev' || rule.selectorText === '.kpi-valor' || rule.selectorText === '.chip')
          ) {
            rules[rule.selectorText] = rule.style.cssText;
          }
        }
      }
      return {
        base: body.fontSize,
        chipRadius: rules['.chip'] ?? null,
        panelRadius: panel === null ? null : getComputedStyle(panel).borderRadius,
        sev: rules['.sev'] ?? null,
        kpiValor: rules['.kpi-valor'] ?? null,
      };
    });
    expect(tokens.base).toBe('14px');
    expect(tokens.chipRadius).toContain('border-radius: 6px');
    expect(tokens.panelRadius).toBe('8px');
    expect(tokens.sev).toContain('border-radius: 4px');
    expect(tokens.kpiValor).toContain('26px');
    expect(tokens.kpiValor).toContain('IBM Plex Mono');
  });
  /** R6: conmutador de tema oscuro/claro persistente. */
  test('R6: alterna data-theme, cambia colores y persiste tras recargar', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('link', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
    const toggle = page.getByRole('button', { name: /Cambiar a tema/ });
    await expect(toggle).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(lightBg).not.toBe(darkBg);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: /Cambiar a tema/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

function assertLoaded(loaded: { sans: boolean; sansBold: boolean; mono: boolean; monoSemi: boolean }): void {
  expect(loaded.sans).toBe(true);
  expect(loaded.sansBold).toBe(true);
  expect(loaded.mono).toBe(true);
  expect(loaded.monoSemi).toBe(true);
}
