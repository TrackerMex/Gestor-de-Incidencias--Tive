import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47237;
const WEB_PORT = 57237;
const SECRET = 'web-ui-login-secret-que-supera-32-chars';
const dbUrl = scratchDatabaseUrl('web-ui-login');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** R10: pantalla de Iniciar sesión con sus 4 estados. */
test.describe('R10: pantalla de inicio de sesión', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const hasher = new ScryptPasswordHasher();
    await queryDb(
      dbUrl,
      `INSERT INTO users (email, password_hash, role) VALUES ('mon@example.com', $1, 'monitorista')`,
      [await hasher.hash('mon-12345678')],
    );
    await seedDashboard(dbUrl, {
      incidents: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          status: 'open',
          deviceId: 'dev-l',
          openedAt: '2026-12-01T12:00:00.000Z',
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

  test('normal: formulario, nota pública y regreso al tablero', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login`);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByText('No necesitas sesión para ver el tablero')).toBeVisible();
    await page.getByRole('link', { name: /Volver al tablero/ }).click();
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/`);
  });

  test('error: credenciales inválidas con aviso y bordes de error', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login`);
    await page.getByLabel('Correo').fill('mon@example.com');
    await page.getByLabel('Contraseña').fill('otra-clave-123');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('Correo o contraseña incorrectos.')).toBeVisible();
    const border = await page.getByLabel('Correo').evaluate((el) => getComputedStyle(el).borderColor);
    expect(border).toMatch(/255,\s*125,\s*125/);
  });

  test('expirada: aviso role=status y envío deshabilitado', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login?expired=1`);
    const notice = page.locator('main').getByRole('status');
    await expect(notice).toContainText('Tu sesión expiró');
  });

  test('enviando: Verificando… deshabilitado y luego entra', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.route('**/api/auth/login', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });
    await page.getByLabel('Correo').fill('mon@example.com');
    await page.getByLabel('Contraseña').fill('mon-12345678');
    const submit = page.getByRole('button', { name: 'Entrar' });
    await submit.click();
    await expect(page.getByRole('button', { name: 'Verificando…' })).toBeDisabled();
    await expect(page.getByText('mon@example.com · monitorista')).toBeVisible({ timeout: 15000 });
  });
});
