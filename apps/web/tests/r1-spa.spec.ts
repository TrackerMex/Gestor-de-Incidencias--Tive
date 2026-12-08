import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47211;
const WEB_PORT = 57211;
const dbUrl = scratchDatabaseUrl('web-r1');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const INCIDENT_ID = '11111111-1111-4111-8111-111111111111';

/** R1: la SPA abre `/` y el detalle por navegación interna o acceso directo. */
test.describe('R1: SPA estática con lista y detalle', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    await seedDashboard(dbUrl, {
      incidents: [{ id: INCIDENT_ID, status: 'open', deviceId: 'dev-r1', openedAt: '2026-12-01T12:00:00.000Z' }],
    });
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('carga /, navega al detalle y vuelve al listado', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('link', { name: INCIDENT_ID })).toBeVisible();
    await page.getByRole('link', { name: INCIDENT_ID }).click();
    await expect(page.getByText(INCIDENT_ID).first()).toBeVisible();
    // En escritorio (≥1280 px) no hay botón Volver (maqueta): se vuelve por la cabecera.
    await page.getByRole('banner').getByRole('link', { name: 'Monitoreo' }).click();
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('link', { name: INCIDENT_ID })).toBeVisible();
  });

  test('carga directa del detalle y regreso con el historial', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INCIDENT_ID}`);
    await expect(page.getByText(INCIDENT_ID).first()).toBeVisible();
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('link', { name: INCIDENT_ID })).toBeVisible();
    await page.getByRole('link', { name: INCIDENT_ID }).click();
    await expect(page.getByText(INCIDENT_ID).first()).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('link', { name: INCIDENT_ID })).toBeVisible();
  });
});
