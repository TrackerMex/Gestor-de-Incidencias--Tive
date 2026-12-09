import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47232;
const WEB_PORT = 57232;
const dbUrl = scratchDatabaseUrl('web-analytics-a11y15');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** R9: teclado, responsive 360 px y ausencia de datos privados en Analítica. */
test.describe('R9: Analítica accesible y sin datos privados', () => {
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
          deviceId: 'dev-1',
          openedAt: new Date(Date.now() - 3600_000).toISOString(),
          alertId: 'AL-1',
        },
      ],
      alerts: [
        {
          alertId: 'AL-1',
          isClosed: false,
          deviceId: 'dev-1',
          occurredAt: new Date(Date.now() - 3600_000).toISOString(),
          alertType: 'OTRO',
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

  test('periodos por teclado y sin desplazamiento horizontal en 360 px', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/analytics`);
    await expect(page.getByRole('heading', { name: 'Analítica' })).toBeVisible();
    await page.getByRole('button', { name: '30 días' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Total: \d+/)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('pública sin sesión ni rastro de observaciones, autores o controles de sesión', async ({ page, request }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/analytics`);
    await expect(page.getByText(/Total: \d+/)).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Iniciar sesión' })).toHaveCount(0);
    for (const texto of ['Última observación', 'Notas de cierre', 'Exportar Excel']) {
      await expect(page.getByText(texto, { exact: false })).toHaveCount(0);
    }
    const res = await request.get(`http://127.0.0.1:${API_PORT}/api/analytics?period=today`);
    expect(res.status()).toBe(200);
    const text = JSON.stringify(await res.json()).toLowerCase();
    for (const secreto of ['observation', 'closingnotes', 'actor', 'email', 'password', 'audit']) {
      expect(text.includes(secreto)).toBe(false);
    }
  });
});
