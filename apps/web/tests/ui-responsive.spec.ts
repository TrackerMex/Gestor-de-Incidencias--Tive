import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47235;
const WEB_PORT = 57235;
const dbUrl = scratchDatabaseUrl('web-ui-responsive');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** R8: la consola apila KPIs → Cola → Detalle → Contexto sin scroll horizontal. */
test.describe('R8: consola responsive hasta 360px', () => {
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
          deviceId: 'dev-r',
          openedAt: '2026-12-01T12:00:00.000Z',
          alertId: 'AL-R',
        },
      ],
      alerts: [
        {
          alertId: 'AL-R',
          isClosed: false,
          deviceId: 'dev-r',
          occurredAt: '2026-12-01T12:00:00.000Z',
          alertType: 'TEMP_HIGH',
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

  const noOverflow = (page: import('@playwright/test').Page): Promise<boolean> =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

  test('a 1024px apila en orden y sin desplazamiento', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await expect(page.getByRole('region', { name: 'Cola de incidencias' })).toBeHidden();
    const order = await page.evaluate(() => {
      const zones = ['Resumen del turno', 'Detalle', 'Contexto'];
      return zones.map((name) => {
        const el = document.querySelector(`section[aria-label="${name}"]`);
        const rect = el?.getBoundingClientRect();
        return rect === undefined ? -1 : rect.top;
      });
    });
    expect(order[0]).toBeLessThan(order[1] as number);
    expect(order[1]).toBeLessThan(order[2] as number);
    expect(await noOverflow(page)).toBe(true);
  });

  test('a 360px todo cabe sin scroll horizontal', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('link', { name: /Ver detalle de AL-R/ })).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await expect(page.getByRole('button', { name: 'Volver al listado' })).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
  });
});
