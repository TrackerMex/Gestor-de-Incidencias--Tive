import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

// #21 console-triage-fixes (TIV-21): KPI de la más antigua, refresco del detalle
// sin perder el protocolo y marca de la fila seleccionada, con API y Postgres reales.
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MINUTE = 60_000;
const iso = (t: number): string => new Date(t).toISOString();

// ─── R3: «Más antigua sin atender» en Monitoreo, Guardia y Modo muro ──────────

const KPI_API_PORT = 47261;
const KPI_WEB_PORT = 57261;
const kpiDbUrl = scratchDatabaseUrl('web-triage21-kpis');
const OLD_CRITICAL = '0a210000-0000-4000-8000-000000000001';
const NEW_CRITICAL = '0b210000-0000-4000-8000-000000000002';

test.describe('R3 (#21): las vistas muestran la antigüedad de la open más antigua', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    const now = Date.now();
    await createScratchDb(kpiDbUrl);
    if (runDbMigrate(kpiDbUrl) !== 0) throw new Error('migración fallida');
    await queryDb(
      kpiDbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
       ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 600),
       ('SHOCK', 'Golpe', 'critica', '[]', 5)`,
    );
    await seedDashboard(kpiDbUrl, {
      incidents: [
        { id: OLD_CRITICAL, status: 'open', deviceId: 'dev-old', alertId: 'AL-OLD', openedAt: iso(now - 180 * MINUTE) },
        { id: NEW_CRITICAL, status: 'open', deviceId: 'dev-new', alertId: 'AL-NEW', openedAt: iso(now - 10 * MINUTE) },
      ],
      alerts: [
        { alertId: 'AL-OLD', isClosed: false, deviceId: 'dev-old', occurredAt: iso(now - 180 * MINUTE), alertType: 'TEMP_HIGH' },
        { alertId: 'AL-NEW', isClosed: false, deviceId: 'dev-new', occurredAt: iso(now - 10 * MINUTE), alertType: 'SHOCK' },
      ],
    });
    ({ stop: stopApi } = await startApi(kpiDbUrl, KPI_API_PORT));
    ({ stop: stopWeb } = await startWeb(distDir, KPI_WEB_PORT, `http://127.0.0.1:${KPI_API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(kpiDbUrl);
  });

  test('R3 (#21): franja de Monitoreo, Modo muro y Guardia muestran unas 3 h y la meta de esa incidencia', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${KPI_WEB_PORT}/`);
    const kpi = page.locator('.kpi-card', { hasText: 'Más antigua sin atender' });
    // Tolerancia de un minuto de deriva entre la siembra y la lectura.
    await expect(kpi.locator('.kpi-valor')).toHaveText(/^3 h 0[01] m$/);
    await expect(kpi.locator('.kpi-meta')).toHaveText('meta [600 min]');

    await page.goto(`http://127.0.0.1:${KPI_WEB_PORT}/muro`);
    const wall = page.locator('.kpi', { has: page.locator('dt', { hasText: 'Más antigua sin atender' }) });
    await expect(wall.locator('dd.mono')).toHaveText(/^(179|18[01]):\d\d$/);
    await expect(wall.locator('dd.hint')).toHaveText('Meta: 600 min');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:${KPI_WEB_PORT}/`);
    await expect(page.getByRole('heading', { name: 'Guardia', exact: true })).toBeVisible();
    await expect(page.getByText('2 críticas sin atender')).toBeVisible();
    await expect(page.locator('.shift-age')).toHaveText(/^Más antigua sin atender: (179|18[01]):\d\d$/);
  });
});
