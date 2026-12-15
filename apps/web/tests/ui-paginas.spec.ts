import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47236;
const WEB_PORT = 57236;
const SECRET = 'web-ui-paginas-secret-que-supera-32-chars';
const dbUrl = scratchDatabaseUrl('web-ui-paginas');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** R9: Analítica y Administración con la cabecera, tema y estilo de la maqueta. */
test.describe('R9: vistas hermanas con el mismo lenguaje visual', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const hasher = new ScryptPasswordHasher();
    await queryDb(dbUrl, `INSERT INTO users (email, password_hash, role) VALUES ('admin@example.com', $1, 'admin')`, [
      await hasher.hash('admin-12345678'),
    ]);
    await seedDashboard(dbUrl, {
      incidents: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          status: 'open',
          deviceId: 'dev-a',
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

  test('Analítica comparte cabecera, nav activa y pie público', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/analytics`);
    await expect(page.getByRole('heading', { name: 'Analítica de incidencias' })).toBeVisible();
    const nav = page.getByRole('banner').getByRole('navigation', { name: 'Vistas' });
    await expect(nav.getByRole('link', { name: 'Analítica' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByText('Visible sin sesión')).toBeVisible();
    // #25 R8 y R14: la navegación vive solo en el banner; el pie no tiene enlaces.
    await expect(nav.getByRole('link', { name: 'Monitoreo' })).toBeVisible();
    await expect(page.locator('footer').getByRole('link')).toHaveCount(0);
  });

  test('Administración muestra nav lateral y conserva sus secciones', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo').fill('admin@example.com');
    await page.getByLabel('Contraseña').fill('admin-12345678');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('admin@example.com · admin')).toBeVisible();
    await page
      .getByRole('banner')
      .getByRole('navigation', { name: 'Vistas' })
      .getByRole('button', { name: 'Administración' })
      .click();
    const side = page.getByRole('navigation', { name: 'Secciones de administración' });
    await expect(side.getByRole('link', { name: 'Usuarios y roles' })).toBeVisible();
    await expect(side.getByRole('link', { name: 'Conciliación con Tive' })).toBeVisible();
    await side.getByRole('link', { name: 'Catálogo de severidad' }).click();
    await expect(page.getByRole('heading', { name: 'Catálogo de severidad' })).toBeVisible();
    await side.getByRole('link', { name: 'Conciliación con Tive' }).click();
    await expect(page.getByRole('heading', { name: /Conciliación/ })).toBeVisible();
  });
});
