import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { failTiles, stubTiles } from './helpers/tiles.ts';

const API_PORT = 47213;
const WEB_PORT = 57213;
const dbUrl = scratchDatabaseUrl('web-r8');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const INCIDENT_ID = '66666666-6666-4666-8666-666666666666';
const EMPTY_ID = '77777777-7777-4888-8888-888888888888';

/** R8: detalle con mapa OSM, gráfica con selector y hora de México. */
test.describe('R8: mapa y gráficas del detalle', () => {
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
          deviceId: 'dev-map',
          shipmentId: 'ship-map',
          alertId: 'al-map',
          openedAt: '2026-12-01T05:30:00.000Z',
          closedAt: '2026-12-02T06:00:00.000Z',
        },
        { id: EMPTY_ID, status: 'open', deviceId: 'dev-vacio', openedAt: '2026-12-03T00:00:00.000Z' },
      ],
      alerts: [
        {
          alertId: 'al-map',
          isClosed: false,
          deviceId: 'dev-map',
          occurredAt: '2026-12-01T04:00:00.000Z',
          alertType: 'TEMP_HIGH',
        },
        {
          alertId: 'al-map',
          isClosed: true,
          deviceId: 'dev-map',
          occurredAt: '2026-12-02T06:00:00.000Z',
          alertType: null,
        },
      ],
      readings: [
        {
          deviceId: 'dev-map',
          entryTime: '2026-12-01T06:30:00.000Z',
          temperatureCelsius: 21.5,
          humidityPercent: 55,
          latitude: '19.4326077',
          longitude: '-99.1332079',
          address: 'Av. Juárez 123, CDMX',
        },
        {
          deviceId: 'dev-map',
          entryTime: '2026-12-01T07:00:00.000Z',
          temperatureCelsius: null,
          humidityPercent: 0,
          lightLux: 100,
        },
        { deviceId: 'dev-map', entryTime: '2026-12-01T08:00:00.000Z', temperatureCelsius: 0, batteryPercent: 80 },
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

  test('estado, fases, IDs, dirección y hora de México sin sesión', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INCIDENT_ID}`);
    await expect(page.getByText('dev-map').first()).toBeVisible();
    await expect(page.getByLabel('Detalle de la incidencia').getByText(/Envío ship-map/)).toBeVisible();
    await expect(page.getByText('Av. Juárez 123, CDMX')).toBeVisible();
    await expect(page.getByText('Hora de México').first()).toBeVisible();
    // 2026-12-01T05:30:00Z es 2026-11-30 en México.
    // La recepción va en la cabecera del detalle (maqueta).
    await expect(page.getByLabel('Detalle de la incidencia').getByText(/Recibida 2026-11-30 23:30:00/)).toBeVisible();
    const stored = await queryDb(dbUrl, `SELECT opened_at FROM incidents WHERE id = '${INCIDENT_ID}'`);
    expect(((stored[0] as Record<string, unknown>)['opened_at'] as Date).toISOString()).toContain('2026-12-01');
  });

  test('mapa OSM con atribución y marcador en las coordenadas exactas', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INCIDENT_ID}`);
    const map = page.getByRole('img', { name: 'Mapa de la ubicación' });
    await expect(map).toBeVisible();
    expect(await map.getAttribute('data-lat')).toBe('19.4326077');
    expect(await map.getAttribute('data-lng')).toBe('-99.1332079');
    await expect(page.getByRole('link', { name: 'OpenStreetMap contributors' })).toBeVisible();
  });

  test('gráfica con selector, nulos, ceros y tooltip en hora de México', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INCIDENT_ID}`);
    await expect(page.getByRole('img', { name: 'Gráfica de temperatura' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Temperatura' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Humedad' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Batería' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Luz' })).toBeVisible();
    await expect(page.getByText('Última lectura: 0 °C')).toBeVisible();
    await page.getByRole('button', { name: 'Humedad' }).click();
    await expect(page.getByText('Última lectura: 0 %')).toBeVisible();
    const over = page.locator('.uplot .u-over');
    await expect(over).toBeVisible();
    await over.hover({ position: { x: 100, y: 50 } });
    await expect(page.locator('[aria-live="polite"]')).toContainText(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
  });

  test('sin ubicación muestra el estado textual y sin serie el aviso', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${EMPTY_ID}`);
    await expect(page.getByText('Ubicación no disponible')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Mapa de la ubicación' })).toHaveCount(0);
    await expect(page.getByText('Sin datos para este sensor')).toBeVisible();
  });

  test('el fallo de teselas deja el detalle y la ubicación en texto', async ({ page }) => {
    await failTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INCIDENT_ID}`);
    await expect(page.getByText('Av. Juárez 123, CDMX')).toBeVisible();
    await expect(page.getByText('19.4326077')).toBeVisible();
  });

  test('otra zona horaria del navegador mantiene la hora de México', async ({ browser }) => {
    const context = await browser.newContext({ timezoneId: 'Pacific/Kiritimati' });
    const page = await context.newPage();
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INCIDENT_ID}`);
    await expect(page.getByLabel('Detalle de la incidencia').getByText(/Recibida 2026-11-30 23:30:00/)).toBeVisible();
    await context.close();
  });
});
