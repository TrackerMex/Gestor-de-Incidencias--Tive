import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47231;
const WEB_PORT = 57231;
const dbUrl = scratchDatabaseUrl('web-analytics15');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const hour = 3600_000;
const now = Date.now();
const iso = (t: number): string => new Date(t).toISOString();
const day = (t: number): string => iso(t).slice(0, 10);

/** R8: vista pública «Analítica» con periodos, KPIs, gráficas y estados. */
test.describe('R8: Analítica pública sin sesión', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    await queryDb(
      dbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 30)`,
    );
    await seedDashboard(dbUrl, {
      incidents: [
        { id: '11111111-1111-4111-8111-111111111111', status: 'open', deviceId: 'dev-1', openedAt: iso(now - 2 * 24 * hour), alertId: 'AL-1' },
        { id: '22222222-2222-4222-8222-222222222222', status: 'resolved', deviceId: 'dev-1', openedAt: iso(now - 2 * 24 * hour + hour), alertId: 'AL-2' },
        { id: '33333333-3333-4333-8333-333333333333', status: 'open', deviceId: 'dev-2', openedAt: iso(now - 60_000), alertId: 'AL-3' },
        { id: '44444444-4444-4444-8444-444444444444', status: 'open', deviceId: 'dev-sim', openedAt: iso(now - 30_000), alertId: 'AL-SIM' },
      ],
      alerts: [
        { alertId: 'AL-1', isClosed: false, deviceId: 'dev-1', occurredAt: iso(now - 2 * 24 * hour), alertType: 'TEMP_HIGH' },
        { alertId: 'AL-2', isClosed: true, deviceId: 'dev-1', occurredAt: iso(now - 2 * 24 * hour + hour), alertType: 'TEMP_HIGH' },
        { alertId: 'AL-3', isClosed: false, deviceId: 'dev-2', occurredAt: iso(now - 60_000), alertType: 'OTRO' },
        { alertId: 'AL-SIM', isClosed: false, deviceId: 'dev-sim', occurredAt: iso(now - 30_000), alertType: 'TEMP_HIGH' },
      ],
    });
    await queryDb(
      dbUrl,
      `INSERT INTO incident_events (incident_id, kind, occurred_at, detail) VALUES ('22222222-2222-4222-8222-222222222222', 'resolved', $1, '{}')`,
      [iso(now - 2 * 24 * hour + hour + 20 * 60_000)],
    );
    await queryDb(dbUrl, `UPDATE alerts SET raw = '{"IsSimulation":true}' WHERE alert_id = 'AL-SIM'`);
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('periodos, KPIs, gráficas en Hora de México y tablas', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/analytics`);
    await expect(page.getByRole('heading', { name: 'Analítica' })).toBeVisible();
    await expect(page.getByText('Total: 3')).toBeVisible();
    await expect(page.getByText('Tiempo medio de atención: 20 min')).toBeVisible();
    await expect(page.getByText('Tasa dentro de meta: 50 %')).toBeVisible();
    await expect(page.getByText('Dispositivos reincidentes: 0')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Evolución por hora/ })).toBeVisible();
    await expect(page.getByText('Hora de México').first()).toBeVisible();
    await expect(page.getByText('Temperatura alta')).toBeVisible();
    await expect(page.getByText('Crítica: 2')).toBeVisible();
    await expect(page.getByText('Sin reincidentes en el periodo')).toBeVisible();
    await page.getByRole('button', { name: 'Hoy' }).click();
    await expect(page.getByText('Total: 1')).toBeVisible();
  });

  test('«sin datos» con rango de frescas sin atender y error con reintento', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/analytics`);
    await expect(page.getByText('Total: 3')).toBeVisible();
    await page.getByLabel('Desde (MX)').fill(day(now - 12 * hour));
    await page.getByLabel('Hasta (MX)').fill(day(now + 12 * hour));
    await page.getByRole('button', { name: 'Aplicar rango' }).click();
    await expect(page.getByText('Total: 1')).toBeVisible();
    await expect(page.getByText('Tiempo medio de atención: sin datos')).toBeVisible();
    await expect(page.getByText('Tasa dentro de meta: sin datos')).toBeVisible();
    await page.route('**/api/analytics**', async (route) => {
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"unavailable"}' });
    });
    await page.getByRole('button', { name: '7 días' }).click();
    await expect(page.getByText('No se pudo cargar')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  });
});
