import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47217;
const WEB_PORT = 57217;
const SECRET = 'web-auth-secret-que-supera-32-chars!!';
const dbUrl = scratchDatabaseUrl('web-auth');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** Deuda R11 de #9: login, indicador de sesión, logout y guardias 401/403 en apps/web. */
test.describe('R11 de #9: sesión y guardias en la SPA', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const hasher = new ScryptPasswordHasher();
    await seedDashboard(dbUrl, {
      users: [
        { email: 'admin@example.com', passwordHash: await hasher.hash('admin-12345678'), role: 'admin' },
        { email: 'mon@example.com', passwordHash: await hasher.hash('mon-12345678'), role: 'monitorista' },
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

  async function loginAs(page: Page, email: string, password: string): Promise<void> {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo').fill(email);
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
  }

  test('login válido muestra el indicador y logout vuelve a vista pública', async ({ page }) => {
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await expect(page.getByText('admin@example.com · admin')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page.getByText('Vista pública · solo lectura')).toBeVisible();
  });

  test('credenciales inválidas muestran error sin indicador', async ({ page }) => {
    await loginAs(page, 'admin@example.com', 'otra-contraseña-1');
    await expect(page.getByText('Correo o contraseña incorrectos')).toBeVisible();
    await expect(page.getByText('Vista pública · solo lectura')).toBeVisible();
  });

  test('administración visible para admin y guardias 401/403', async ({ page }) => {
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await expect(page.getByText('mon@example.com · monitorista')).toBeVisible();
    // 403: monitorista sin permiso → aviso sin ejecutar ni abrir login.
    // La cabecera solo muestra Administración con rol admin (maqueta): se ejerce por URL.
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await expect(page.getByText('Permisos insuficientes')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Iniciar sesión' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Salir' }).click();
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.getByRole('button', { name: 'Administración' }).click();
    await expect(page.getByText('Usuarios: 2')).toBeVisible();
    // 401: sesión expirada → se abre el login sin ejecutar la acción.
    await page.route('**/api/auth/users**', async (route) => {
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"invalid_credentials"}' });
    });
    await page.getByRole('button', { name: 'Administración' }).click();
    await expect(page.getByRole('dialog', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByText('Vista pública · solo lectura')).toBeVisible();
  });
});
