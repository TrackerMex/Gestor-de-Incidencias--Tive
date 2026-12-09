import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47271;
const WEB_PORT = 57271;
const dbUrl = scratchDatabaseUrl('web-location-mapping');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const WITH_ADDRESS = '24162416-0001-4416-8416-241624162416';
const COORDINATES_ONLY = '24162416-0002-4416-8416-241624162416';
const ZERO_ZERO = '24162416-0003-4416-8416-241624162416';
const NO_LOCATION = '24162416-0004-4416-8416-241624162416';

/** R16 (#24): la tarjeta «Ubicación» del detalle con dirección, solo con coordenadas y sin ubicación. */
test.describe('R16 (#24): tarjeta «Ubicación» del detalle', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    // Cerradas para que la ventana de telemetría por defecto (24 h hasta el cierre) sea fija.
    const times = { openedAt: '2026-12-05T10:00:00.000Z', closedAt: '2026-12-05T12:00:00.000Z' };
    await seedDashboard(dbUrl, {
      incidents: [
        { id: WITH_ADDRESS, status: 'resolved', deviceId: 'dev-dir', ...times },
        { id: COORDINATES_ONLY, status: 'resolved', deviceId: 'dev-coord', ...times },
        { id: ZERO_ZERO, status: 'resolved', deviceId: 'dev-cero', ...times },
        { id: NO_LOCATION, status: 'resolved', deviceId: 'dev-sin', ...times },
      ],
      readings: [
        {
          deviceId: 'dev-dir',
          entryTime: '2026-12-05T10:05:00.000Z',
          temperatureCelsius: 4,
          latitude: '19.4326077',
          longitude: '-99.1332079',
          address: 'Calle Ficticia 24, Ciudad Prueba',
        },
        {
          deviceId: 'dev-coord',
          entryTime: '2026-12-05T10:05:00.000Z',
          temperatureCelsius: 4,
          latitude: '19.4326077',
          longitude: '-99.1332079',
        },
        {
          deviceId: 'dev-cero',
          entryTime: '2026-12-05T10:05:00.000Z',
          temperatureCelsius: 4,
          latitude: '0',
          longitude: '0',
        },
        { deviceId: 'dev-sin', entryTime: '2026-12-05T10:05:00.000Z', temperatureCelsius: 4 },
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

  const card = async (page: import('@playwright/test').Page, id: string) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${id}`);
    const location = page.locator('.ubic-card');
    await expect(location.getByText('Ubicación', { exact: true })).toBeVisible();
    return location.locator('.ubic-value');
  };

  test('con dirección muestra la dirección como hoy', async ({ page }) => {
    await expect(await card(page, WITH_ADDRESS)).toHaveText('Calle Ficticia 24, Ciudad Prueba');
  });

  test('solo con coordenadas muestra «latitud, longitud» con la precisión recibida', async ({ page }) => {
    await expect(await card(page, COORDINATES_ONLY)).toHaveText('19.4326077, -99.1332079');
  });

  test('las coordenadas 0, 0 se muestran y no cuentan como ausentes', async ({ page }) => {
    await expect(await card(page, ZERO_ZERO)).toHaveText('0, 0');
  });

  test('sin ubicación mantiene «Sin datos de ubicación»', async ({ page }) => {
    await expect(await card(page, NO_LOCATION)).toHaveText('Sin datos de ubicación');
  });
});
