import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47215;
const WEB_PORT = 57215;
const dbUrl = scratchDatabaseUrl('web-r12');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const INCIDENT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

/** R12: teclado, viewport de 360 px y representación textual. */
test.describe('R12: teclado y ancho móvil', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    await seedDashboard(dbUrl, {
      incidents: [
        {
          id: INCIDENT_ID,
          status: 'open',
          deviceId: 'dev-kb',
          openedAt: '2026-12-01T12:00:00.000Z',
          closedAt: '2026-12-01T13:00:00.000Z',
        },
      ],
      readings: [
        {
          deviceId: 'dev-kb',
          entryTime: '2026-12-01T11:00:00.000Z',
          temperatureCelsius: 20,
          latitude: '19.43',
          longitude: '-99.13',
          address: 'Calle Teclado 1',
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

  test.use({ viewport: { width: 360, height: 640 } });

  test('todo con teclado y sin desplazamiento horizontal', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/history`);
    await expect(page.getByRole('button', { name: 'Resueltas' })).toHaveAttribute('aria-current', 'true');
    await expect(page.getByRole('link', { name: INCIDENT_ID })).toHaveCount(0);
    // Solo con Tab + Enter: filtrar, abrir el detalle, elegir sensor y volver.
    // Los filtros de estado viven en Histórico: hay más paradas de tab que antes.
    await page.keyboard.press('Tab');
    let focused = '';
    for (let i = 0; i < 30; i += 1) {
      focused = (await page.evaluate(() => document.activeElement?.textContent ?? '')).trim();
      if (focused === 'Abiertas') break;
      await page.keyboard.press('Tab');
    }
    expect(focused).toBe('Abiertas');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/status=open.*guard=historico/);
    await expect(page.getByRole('link', { name: INCIDENT_ID })).toBeVisible();
    await page.keyboard.press('Tab');
    for (let i = 0; i < 20; i += 1) {
      focused = (await page.evaluate(() => document.activeElement?.textContent ?? '')).trim();
      if (focused.includes(INCIDENT_ID)) break;
      await page.keyboard.press('Tab');
    }
    expect(focused).toContain(INCIDENT_ID);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Volver al listado' })).toBeVisible();
    const noOverflow = async (): Promise<boolean> =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(await noOverflow()).toBe(true);
    await page.keyboard.press('Tab');
    for (let i = 0; i < 20; i += 1) {
      focused = (await page.evaluate(() => document.activeElement?.textContent ?? '')).trim();
      if (focused === 'Volver al listado') break;
      await page.keyboard.press('Tab');
    }
    expect(focused).toBe('Volver al listado');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/status=open.*guard=historico/);
    await expect(
      page.getByRole('navigation', { name: 'Guardia móvil' }).getByRole('link', { name: 'Histórico' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(await noOverflow()).toBe(true);
  });

  test('ubicación y última lectura también en texto', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INCIDENT_ID}`);
    await expect(page.getByText('Calle Teclado 1')).toBeVisible();
    await expect(page.getByText('Última lectura: 20 °C')).toBeVisible();
  });
});
