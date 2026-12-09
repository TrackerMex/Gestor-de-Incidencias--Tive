import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47216;
const WEB_PORT = 57216;
const dbUrl = scratchDatabaseUrl('web-r10');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const FIRST_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SECOND_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

/** R10: la lista y el detalle se actualizan por SSE sin recargar el documento. */
test.describe('R10: actualización y recuperación sin recargar', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    await seedDashboard(dbUrl, {
      incidents: [
        {
          id: FIRST_ID,
          status: 'open',
          deviceId: 'dev-live',
          openedAt: '2026-12-01T12:00:00.000Z',
          closedAt: '2026-12-01T13:00:00.000Z',
        },
      ],
      readings: [{ deviceId: 'dev-live', entryTime: '2026-12-01T12:30:00.000Z', temperatureCelsius: 20 }],
    });
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('una incidencia nueva aparece en la lista sin navegar', async ({ page }) => {
    await stubTiles(page);
    let navigations = 0;
    page.on('framenavigated', () => {
      navigations += 1;
    });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('link', { name: FIRST_ID })).toBeVisible();
    const before = navigations;
    await queryDb(
      dbUrl,
      `INSERT INTO incidents (id, status, device_id, opened_at) VALUES ('${SECOND_ID}', 'open', 'dev-live-2', '2026-12-02T12:00:00.000Z')`,
    );
    await expect(page.getByRole('link', { name: SECOND_ID })).toBeVisible({ timeout: 15_000 });
    expect(navigations).toBe(before);
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/`);
  });

  test('una lectura nueva actualiza el detalle y sobrevive a una desconexión', async ({ page }) => {
    await stubTiles(page);
    let navigations = 0;
    page.on('framenavigated', () => {
      navigations += 1;
    });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${FIRST_ID}`);
    await expect(page.getByText('Última lectura: 20 °C')).toBeVisible();
    const before = navigations;
    await queryDb(
      dbUrl,
      `INSERT INTO readings (device_id, entry_time, temperature_celsius) VALUES ('dev-live', '2026-12-01T12:45:00.000Z', 22)`,
    );
    await expect(page.getByText('Última lectura: 22 °C')).toBeVisible({ timeout: 15_000 });
    // Desconexión real con un cambio perdido: se para la API y la SPA avisa.
    await stopApi?.();
    await queryDb(
      dbUrl,
      `INSERT INTO readings (device_id, entry_time, temperature_celsius) VALUES ('dev-live', '2026-12-01T12:50:00.000Z', 23)`,
    );
    await expect(page.getByText('Reconectando')).toBeVisible({ timeout: 15_000 });
    // Al recuperar, el snapshot trae el cambio perdido sin navegar.
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT));
    await expect(page.getByText('Última lectura: 23 °C')).toBeVisible({ timeout: 30_000 });
    expect(navigations).toBe(before);
  });
});
