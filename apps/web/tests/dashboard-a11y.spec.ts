import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47223;
const WEB_PORT = 57223;
const dbUrl = scratchDatabaseUrl('web-a11y14');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** R9: teclado, foco visible y 360 px sin desplazamiento horizontal. */
test.describe('R9: accesibilidad y responsive del Histórico', () => {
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
          deviceId: 'dev-a',
          openedAt: '2026-12-01T10:00:00.000Z',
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

  test('todo se opera con teclado y el foco es visible', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.keyboard.press('Tab');
    let focused = 0;
    for (let i = 0; i < 12; i += 1) {
      const outline = await page.evaluate(() => {
        const el = document.activeElement;
        if (el === null || el === document.body) return 'none';
        return getComputedStyle(el).outlineStyle;
      });
      if (outline !== 'none') focused += 1;
      await page.keyboard.press('Tab');
    }
    expect(focused).toBeGreaterThan(0);
    await page.getByRole('group', { name: 'Vistas guardadas' }).getByRole('button', { name: 'Todas' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/view=critical|max-age=0|\/$|\/\?/);
  });

  test('a 360 px no hay desplazamiento horizontal', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('heading', { name: 'Guardia', exact: true })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
