import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47219;
const WEB_PORT = 57219;
const SECRET = 'catalog-admin-secret-que-supera-32-chars!!';
const dbUrl = scratchDatabaseUrl('web-cat-r9');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** R9: vista «Administración → Catálogo de severidad» solo para admin. */
test.describe('R9: administración del catálogo', () => {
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
      incidents: [
        {
          id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          status: 'open',
          deviceId: 'dev-pend',
          alertId: 'al-pend',
          openedAt: '2026-12-01T12:00:00.000Z',
        },
      ],
      alerts: [
        {
          alertId: 'al-pend',
          isClosed: false,
          deviceId: 'dev-pend',
          occurredAt: '2026-12-01T11:00:00.000Z',
          alertType: 'tipo-nuevo-r9',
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

  async function loginAs(page: Page, email: string, password: string): Promise<void> {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo').fill(email);
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
  }

  test('admin edita y guarda severidad, pasos y meta con confirmación', async ({ page }) => {
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.getByRole('button', { name: 'Administración' }).click();
    await expect(page.getByText('Usuarios: 2')).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: 'Catálogo de severidad' })
      .click();
    await expect(page.getByRole('heading', { name: 'Catálogo de severidad' })).toBeVisible();
    await expect(page.getByText(/pendiente/i).first()).toBeVisible();
    const row = page.locator('tr', { hasText: 'Temperatura' });
    await row.getByRole('button', { name: 'Editar' }).click();
    await row.getByLabel('Severidad').selectOption('ordinaria');
    await row.getByLabel('Pasos del protocolo (uno por línea)').fill('Paso nuevo 1\nPaso nuevo 2');
    await row.getByLabel('Meta de atención (minutos)').fill('45');
    await row.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Catálogo actualizado')).toBeVisible();
    await page.reload();
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: 'Catálogo de severidad' })
      .click();
    await expect(page.locator('tr', { hasText: 'Temperatura' }).getByText('Ordinaria')).toBeVisible();
    const stored = await queryDb(
      dbUrl,
      `SELECT severity, response_target_minutes, is_default_pending FROM alert_catalog WHERE alert_type = 'temperature'`,
    );
    const persisted = stored[0] as Record<string, unknown>;
    assertPersisted(persisted);
  });

  test('monitorista y anónimo no ven ni acceden a la vista', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('button', { name: 'Administración' })).toHaveCount(0);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await expect(page.getByText('Permisos insuficientes')).toBeVisible();
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await expect(page.getByRole('button', { name: 'Administración' })).toHaveCount(0);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await expect(page.getByText('Permisos insuficientes')).toBeVisible();
  });

  test('401 al guardar reabre el login', async ({ page }) => {
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.getByRole('button', { name: 'Administración' }).click();
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: 'Catálogo de severidad' })
      .click();
    const row = page.locator('tr', { hasText: 'Temperatura' });
    await row.getByRole('button', { name: 'Editar' }).click();
    await page.route('**/api/alert-catalog/**', async (route) => {
      if (route.request().method() === 'PUT') {
        await route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"invalid_credentials"}' });
      } else {
        await route.continue();
      }
    });
    await row.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('dialog', { name: 'Iniciar sesión' })).toBeVisible();
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('403 al guardar muestra el aviso sin abrir el login', async ({ page }) => {
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.getByRole('button', { name: 'Administración' }).click();
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: 'Catálogo de severidad' })
      .click();
    const row = page.locator('tr', { hasText: 'Temperatura' });
    await row.getByRole('button', { name: 'Editar' }).click();
    await page.route('**/api/alert-catalog/**', async (route) => {
      if (route.request().method() === 'PUT') {
        await route.fulfill({ status: 403, contentType: 'application/json', body: '{"error":"forbidden"}' });
      } else {
        await route.continue();
      }
    });
    await row.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Permisos insuficientes')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Iniciar sesión' })).toHaveCount(0);
    await page.unrouteAll({ behavior: 'wait' });
  });
});

const assertPersisted = (persisted: Record<string, unknown>): void => {
  if (persisted['severity'] !== 'ordinaria')
    throw new Error(`severity no persistida: ${String(persisted['severity'])}`);
  if (Number(persisted['response_target_minutes']) !== 45) throw new Error('meta no persistida');
  if (persisted['is_default_pending'] !== false) throw new Error('la edición debe limpiar el pendiente');
};
