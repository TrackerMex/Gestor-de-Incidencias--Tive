import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47212;
const WEB_PORT = 57212;
const dbUrl = scratchDatabaseUrl('web-r7');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const OPEN_CLOSED = '22222222-2222-4222-8222-222222222222';

/** R7: lista filtrable con etiqueta de condición cerrada y fechas de México. */
test.describe('R7: lista y filtro navegable', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const incidents: Array<{
      id: string;
      status: 'open' | 'in_progress' | 'resolved';
      deviceId: string;
      openedAt: string;
      closedAt?: string;
    }> = [
      {
        id: OPEN_CLOSED,
        status: 'open' as const,
        deviceId: 'dev-oc',
        openedAt: '2026-12-03T12:00:00.000Z',
        closedAt: '2026-12-04T12:00:00.000Z',
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        status: 'in_progress' as const,
        deviceId: 'dev-ip',
        openedAt: '2026-12-02T12:00:00.000Z',
      },
      // Instante UTC cuya fecha en México es el día anterior (2026-11-30).
      {
        id: '44444444-4444-4444-8444-444444444444',
        status: 'resolved' as const,
        deviceId: 'dev-mx',
        openedAt: '2026-12-01T05:30:00.000Z',
      },
    ];
    for (let i = 0; i < 26; i += 1) {
      incidents.push({
        id: `55555555-5555-4555-8555-55555555${String(i).padStart(4, '0')}`,
        status: 'open',
        deviceId: `dev-extra-${i}`,
        openedAt: '2026-11-01T00:00:00.000Z',
      });
    }
    await seedDashboard(dbUrl, { incidents });
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('condición cerrada visible y permanente en abiertas, con IDs sin sesión', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/?status=open`);
    await expect(page.getByText('Abierta · condición cerrada')).toBeVisible();
    await expect(page.getByRole('link', { name: OPEN_CLOSED })).toBeVisible();
    await expect(page.getByText('dev-oc')).toBeVisible();
  });

  test('cambiar de filtro vuelve a la primera página y conserva la URL', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/history`);
    await expect(page.getByRole('button', { name: 'Siguiente' })).toBeVisible();
    await page.getByRole('button', { name: 'En progreso' }).click();
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/history?status=in_progress`);
    await expect(page.getByText('dev-ip')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Siguiente' })).toHaveCount(0);
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Siguiente' })).toBeVisible();
  });

  test('respuesta tardía no reemplaza el filtro actual', async ({ page }) => {
    await stubTiles(page);
    let first = true;
    await page.route('**/api/dashboard/incidents**', async (route) => {
      if (first && route.request().url().includes('status=open')) {
        first = false;
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
      await route.continue();
    });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/history?status=open`);
    await page.getByRole('button', { name: 'Resueltas' }).click();
    await expect(page.getByText('dev-mx')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1000);
    await expect(page.getByText('dev-mx')).toBeVisible();
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/history?status=resolved`);
  });

  test('la apertura se muestra en America/Mexico_City aunque sea otro día UTC', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/history?status=resolved`);
    await expect(page.getByText('2026-11-30', { exact: true })).toHaveCount(0);
    await page.getByRole('link', { name: '44444444-4444-4444-8444-444444444444' }).click();
    await expect(page.getByLabel('Detalle de la incidencia').getByText(/Recibida 2026-11-30 23:30:00/)).toBeVisible();
    const rows = await queryDb(
      dbUrl,
      `SELECT opened_at FROM incidents WHERE id = '44444444-4444-4444-8444-444444444444'`,
    );
    expect(((rows[0] as Record<string, unknown>)['opened_at'] as Date).toISOString()).toContain('2026-12-01');
  });
});
