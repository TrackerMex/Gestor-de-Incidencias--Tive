import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47214;
const WEB_PORT = 57214;
const dbUrl = scratchDatabaseUrl('web-r11');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MISSING_ID = '99999999-9999-4999-8999-999999999999';
const EMPTY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/** R11: estados de carga, vacío, error y reintento. */
test.describe('R11: carga, vacío, error y reintento', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    await seedDashboard(dbUrl, {
      incidents: [{ id: EMPTY_ID, status: 'resolved', deviceId: 'dev-r11', openedAt: '2026-12-01T12:00:00.000Z' }],
    });
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('muestra Cargando… al inicio', async ({ page }) => {
    await stubTiles(page);
    await page.route('**/api/dashboard/incidents**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await route.continue();
    });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByText('Cargando…')).toBeVisible();
    await expect(page.getByRole('link', { name: EMPTY_ID })).toBeVisible({ timeout: 10_000 });
  });

  test('lista vacía y detalle inexistente tienen su texto', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/?status=open`);
    await expect(page.getByText('Sin incidencias')).toBeVisible();
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${MISSING_ID}`);
    await expect(page.getByText('Incidencia no encontrada')).toBeVisible();
  });

  test('serie sin valores muestra su aviso', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${EMPTY_ID}`);
    await expect(page.getByText('Sin datos para este sensor')).toBeVisible();
  });

  test('fallo de lectura con Reintentar que recupera', async ({ page }) => {
    await stubTiles(page);
    await page.route('**/api/dashboard/incidents**', async (route) => {
      await route.abort();
    });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByText('No se pudo cargar · Reintentar')).toBeVisible();
    await page.unrouteAll({ behavior: 'wait' });
    await stubTiles(page);
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.getByRole('link', { name: EMPTY_ID })).toBeVisible();
  });

  test('error con datos previos los conserva como desactualizados', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/history`);
    await expect(page.getByRole('link', { name: EMPTY_ID })).toBeVisible();
    await page.route('**/api/dashboard/incidents**', async (route) => {
      await route.abort();
    });
    await page.getByRole('button', { name: 'Abiertas' }).click();
    await expect(page.getByText('puede estar desactualizado')).toBeVisible();
    await expect(page.getByRole('link', { name: EMPTY_ID })).toBeVisible();
  });
});
