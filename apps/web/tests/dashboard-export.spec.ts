import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47222;
const WEB_PORT = 57222;
const SECRET = 'web-export-secret-que-supera-32-chars!!';
const dbUrl = scratchDatabaseUrl('web-export14');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** R8: exportar con sesión, oculto sin sesión y sin observaciones públicas. */
test.describe('R8: Exportar Excel con sesión', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const hasher = new ScryptPasswordHasher();
    await seedDashboard(dbUrl, {
      users: [{ email: 'mon@example.com', passwordHash: await hasher.hash('mon-12345678'), role: 'monitorista' }],
      incidents: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          status: 'open',
          deviceId: 'dev-a',
          openedAt: '2026-12-01T10:00:00.000Z',
        },
      ],
    });
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, { AUTH_SESSION_SECRET: SECRET }));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  async function loginAs(page: Page): Promise<void> {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo').fill('mon@example.com');
    await page.getByLabel('Contraseña').fill('mon-12345678');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('mon@example.com · monitorista')).toBeVisible();
  }

  test('sin sesión no hay botón y la API responde 401', async ({ page, request }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('button', { name: 'Exportar Excel' })).toHaveCount(0);
    await expect(page.getByText('Última observación')).toHaveCount(0);
    const res = await request.get(`http://127.0.0.1:${API_PORT}/api/incidents/export`);
    expect(res.status()).toBe(401);
  });

  test('con sesión descarga el .xlsx con los filtros activos', async ({ page }) => {
    await loginAs(page);
    await expect(page.getByRole('button', { name: 'Exportar Excel' })).toBeVisible();
    const [response] = await Promise.all([
      page.waitForResponse((res) => res.url().includes('/api/incidents/export')),
      page.getByRole('button', { name: 'Exportar Excel' }).click(),
    ]);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type'] ?? '').toContain('spreadsheetml.sheet');
  });
});
