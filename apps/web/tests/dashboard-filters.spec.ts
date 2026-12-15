import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47221;
const WEB_PORT = 57221;
const dbUrl = scratchDatabaseUrl('web-filters14');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** R3: chips, filtros combinables, búsqueda, URL compartible y KPIs coherentes. */
test.describe('R3: filtros, vistas y KPIs en el Histórico', () => {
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
        {
          id: '11111111-1111-4111-8111-111111111111',
          status: 'open',
          deviceId: 'dev-a',
          openedAt: '2026-12-01T10:00:00.000Z',
          alertId: 'AL-1',
        },
        {
          id: '22222222-2222-4222-8222-222222222222',
          status: 'resolved',
          deviceId: 'dev-b',
          openedAt: '2026-12-02T10:00:00.000Z',
          alertId: 'AL-2',
        },
      ],
      alerts: [
        {
          alertId: 'AL-1',
          isClosed: false,
          deviceId: 'dev-a',
          occurredAt: '2026-12-01T10:00:00.000Z',
          alertType: 'TEMP_HIGH',
        },
        {
          alertId: 'AL-2',
          isClosed: true,
          deviceId: 'dev-b',
          occurredAt: '2026-12-02T10:00:00.000Z',
          alertType: 'otro',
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

  test('chips sincronizan la URL y los KPIs siguen al filtro', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/history`);
    await expect(page.getByRole('heading', { name: 'Cola de atención' })).toBeVisible();
    await expect(page.getByText('Abiertas: 1')).toBeVisible();
    await page.getByRole('group', { name: 'Vistas guardadas' }).getByRole('button', { name: 'Críticas' }).click();
    await expect(page).toHaveURL(/view=critical/);
    await expect(page.getByText('dev-a')).toBeVisible();
    await expect(page.getByText('dev-b')).toHaveCount(0);
    await page.goBack();
    await expect(page.getByText('dev-b')).toBeVisible();
  });

  test('búsqueda y filtros combinables se comparten por URL', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/history?q=dev-b`);
    await expect(page.getByText('dev-b')).toBeVisible();
    await expect(page.getByText('dev-a')).toHaveCount(0);
    await page.getByText('Filtros avanzados').click();
    await page.getByLabel('Dispositivo').fill('dev-a');
    await page.getByLabel('Tipo de alerta').fill('Temperatura alta');
    await page.getByLabel('Buscar').fill('');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page).toHaveURL(/deviceId=dev-a/);
    await expect(page).toHaveURL(/alertType=TEMP_HIGH/);
    await expect(page.getByLabel('Tipo de alerta')).toHaveValue('Temperatura alta');
    await expect(page.getByText('dev-a')).toBeVisible();
  });
});
