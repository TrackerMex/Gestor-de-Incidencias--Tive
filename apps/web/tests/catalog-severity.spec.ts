import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47218;
const WEB_PORT = 57218;
const dbUrl = scratchDatabaseUrl('web-cat-r8');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const KNOWN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PENDING_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

/** R8: severidad y protocolo del catálogo en la cola y el detalle. */
test.describe('R8: severidad y protocolo en el tablero', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    await seedDashboard(dbUrl, {
      incidents: [
        { id: KNOWN_ID, status: 'open', deviceId: 'dev-sev', alertId: 'al-temp', openedAt: '2026-12-01T12:00:00.000Z' },
        {
          id: PENDING_ID,
          status: 'open',
          deviceId: 'dev-pend',
          alertId: 'al-nuevo',
          openedAt: '2026-12-02T12:00:00.000Z',
        },
      ],
      alerts: [
        {
          alertId: 'al-temp',
          isClosed: false,
          deviceId: 'dev-sev',
          occurredAt: '2026-12-01T11:00:00.000Z',
          alertType: 'temperature',
        },
        {
          alertId: 'al-nuevo',
          isClosed: false,
          deviceId: 'dev-pend',
          occurredAt: '2026-12-02T11:00:00.000Z',
          alertType: 'tipo-nuevo-r8',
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

  test('la cola muestra el distintivo de severidad y la marca de pendiente', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    const known = page.locator('li', { has: page.getByRole('link', { name: KNOWN_ID }) });
    await expect(known.getByText('Crítica')).toBeVisible();
    await expect(known.getByText('pendiente', { exact: false })).toHaveCount(0);
    const pending = page.locator('li', { has: page.getByRole('link', { name: PENDING_ID }) });
    await expect(pending.getByText('Relevante')).toBeVisible();
    await expect(pending.getByText(/pendiente/i)).toBeVisible();
  });

  test('el detalle muestra protocolo, meta y hora de México', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${KNOWN_ID}`);
    await expect(
      page.getByLabel('Detalle de la incidencia').getByText('Crítica', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText(/Revisar la evolución de la gráfica/)).toBeVisible();
    await expect(page.getByText(/Meta de atención.*5 min/)).toBeVisible();
    await expect(page.getByText('Hora de México').first()).toBeVisible();
    const stored = await queryDb(dbUrl, `SELECT severity FROM alert_catalog WHERE alert_type = 'temperature'`);
    expect((stored[0] as Record<string, unknown>)['severity']).toBe('critica');
  });

  test('el checklist es visual: marcar no persiste al recargar', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${KNOWN_ID}`);
    const boxes = page.getByRole('checkbox');
    await expect(boxes.first()).toBeVisible();
    await boxes.first().check();
    await expect(boxes.first()).toBeChecked();
    await page.reload();
    await expect(page.getByRole('checkbox').first()).not.toBeChecked();
  });
});
