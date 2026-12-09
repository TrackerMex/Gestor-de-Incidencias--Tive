import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47238;
const WEB_PORT = 57238;
const SECRET = 'web-ui-a11y-secret-que-supera-32-chars!';
const dbUrl = scratchDatabaseUrl('web-ui-a11y');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const shotsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'screenshots');

const HOUR = 3600_000;
const NOW = Date.now();
const iso = (t: number): string => new Date(t).toISOString();

/** R12: accesibilidad automatizada y capturas deterministas comparables con la maqueta. */
test.describe('R12: axe sin serious/critical y capturas de la maqueta', () => {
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
    await queryDb(dbUrl, `INSERT INTO users (email, password_hash, role) VALUES ('admin@example.com', $1, 'admin')`, [
      await hasher.hash('admin-12345678'),
    ]);
    await queryDb(
      dbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_HIGH', 'Temperatura alta', 'critica', '["Revisar la lectura"]', 30)`,
    );
    await seedDashboard(dbUrl, {
      incidents: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          status: 'open',
          deviceId: 'dev-a',
          shipmentId: 'ENV-88213',
          openedAt: iso(NOW - 3 * HOUR),
          alertId: 'AL-1',
        },
        {
          id: '22222222-2222-4222-8222-222222222222',
          status: 'resolved',
          deviceId: 'dev-b',
          shipmentId: 'ENV-88214',
          openedAt: iso(NOW - 26 * HOUR),
          alertId: 'AL-2',
        },
        {
          id: '33333333-3333-4333-8333-333333333333',
          status: 'in_progress',
          deviceId: 'dev-c',
          shipmentId: 'ENV-88215',
          openedAt: iso(NOW - 5 * HOUR),
          alertId: 'AL-3',
        },
      ],
      alerts: [
        {
          alertId: 'AL-1',
          isClosed: false,
          deviceId: 'dev-a',
          occurredAt: iso(NOW - 3 * HOUR),
          alertType: 'TEMP_HIGH',
        },
        { alertId: 'AL-2', isClosed: true, deviceId: 'dev-b', occurredAt: iso(NOW - 26 * HOUR), alertType: 'otro' },
        {
          alertId: 'AL-3',
          isClosed: false,
          deviceId: 'dev-c',
          occurredAt: iso(NOW - 5 * HOUR),
          alertType: 'TEMP_HIGH',
        },
      ],
      readings: [
        {
          deviceId: 'dev-a',
          entryTime: iso(NOW - 2 * HOUR),
          temperatureCelsius: 12.4,
          latitude: '19.43',
          longitude: '-99.13',
          address: 'Tepeji del Río, Hgo.',
        },
        {
          deviceId: 'dev-a',
          entryTime: iso(NOW - 1 * HOUR),
          temperatureCelsius: 13.1,
          latitude: '19.43',
          longitude: '-99.13',
          address: 'Tepeji del Río, Hgo.',
        },
      ],
    });
    await queryDb(
      dbUrl,
      `INSERT INTO incident_events (incident_id, kind, occurred_at, detail) VALUES ('22222222-2222-4222-8222-222222222222', 'resolved', $1, '{"outcome":"false_alarm","closingNotes":"nada que hacer"}')`,
      [iso(NOW - 26 * HOUR + 20 * 60_000)],
    );
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, { AUTH_SESSION_SECRET: SECRET }));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  async function stable(page: import('@playwright/test').Page): Promise<void> {
    await stubTiles(page);
    await page.route('**/api/dashboard/events', (route) => route.abort());
    await page.addStyleTag({
      content:
        '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}',
    });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(150);
  }

  async function axeSerious(page: import('@playwright/test').Page): Promise<string[]> {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    return results.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}:${v.impact}:${v.nodes.length}`);
  }

  test('Main oscuro: axe sin serious/critical y foco visible', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stable(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await expect(page.getByRole('link', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
    await page.keyboard.press('Tab');
    let visible = 0;
    for (let i = 0; i < 15; i += 1) {
      const outline = await page.evaluate(() => {
        const el = document.activeElement;
        if (el === null || el === document.body) return 'none';
        return getComputedStyle(el).outlineStyle;
      });
      if (outline !== 'none') visible += 1;
      await page.keyboard.press('Tab');
    }
    expect(visible).toBeGreaterThan(0);
  });

  test('Main claro: axe sin serious/critical', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem('tive.theme', 'light');
      } catch {
        // Sin almacenamiento.
      }
    });
    await stable(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await axeSerious(page)).toEqual([]);
  });

  test('Analítica: axe en oscuro y claro', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stable(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/analytics`);
    await expect(page.getByRole('heading', { name: 'Analítica de incidencias' })).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      try {
        window.localStorage.setItem('tive.theme', 'light');
      } catch {
        // Sin almacenamiento.
      }
    });
    await page.waitForTimeout(120);
    expect(await axeSerious(page)).toEqual([]);
  });

  test('Admin: axe con sesión de admin', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stable(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login`);
    await page.getByLabel('Correo').fill('admin@example.com');
    await page.getByLabel('Contraseña').fill('admin-12345678');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('admin@example.com · admin')).toBeVisible();
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: 'Catálogo de severidad' })
      .click();
    await expect(page.getByRole('heading', { name: 'Catálogo de severidad' })).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
  });

  test('Login: axe en normal, error, expirada y enviando', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await stable(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login`);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
    await page.getByLabel('Correo').fill('mon@example.com');
    await page.getByLabel('Contraseña').fill('otra-clave-123');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('Correo o contraseña incorrectos.')).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login?expired=1`);
    await expect(page.locator('main').getByRole('status')).toContainText('Tu sesión expiró');
    expect(await axeSerious(page)).toEqual([]);
  });

  test('capturas deterministas: Main, Analítica, Admin y Login', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Main oscuro con selección (cola + detalle + contexto visibles).
    // fullPage para que el pie quede visible y legible en la captura.
    await stable(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await expect(page.getByRole('link', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
    await expect(page.getByText('Lectura de la alerta')).toBeVisible();
    await expect(page.locator('.uplot canvas')).toBeVisible({ timeout: 10_000 });
    await page.screenshot({
      path: path.join(shotsDir, 'main-oscuro.png'),
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });

    // Main claro.
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      try {
        window.localStorage.setItem('tive.theme', 'light');
      } catch {
        // Sin almacenamiento.
      }
    });
    await page.waitForTimeout(150);
    await page.screenshot({
      path: path.join(shotsDir, 'main-claro.png'),
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
      try {
        window.localStorage.setItem('tive.theme', 'dark');
      } catch {
        // Sin almacenamiento.
      }
    });

    // Analítica oscuro y claro.
    await page.goto(`http://127.0.0.1:${WEB_PORT}/analytics`);
    await expect(page.getByRole('heading', { name: 'Analítica de incidencias' })).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(shotsDir, 'analitica-oscuro.png'), animations: 'disabled', caret: 'hide' });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      try {
        window.localStorage.setItem('tive.theme', 'light');
      } catch {
        // Sin almacenamiento.
      }
    });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(shotsDir, 'analitica-claro.png'), animations: 'disabled', caret: 'hide' });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
      try {
        window.localStorage.setItem('tive.theme', 'dark');
      } catch {
        // Sin almacenamiento.
      }
    });

    // Login: normal, error, expirada y enviando (a 1280 para la tarjeta centrada, sin sesión).
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
      try {
        window.localStorage.setItem('tive.theme', 'dark');
      } catch {
        // Sin almacenamiento.
      }
    });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login`);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByText('Vista pública · solo lectura')).toBeVisible();
    await page.screenshot({ path: path.join(shotsDir, 'login-normal.png'), animations: 'disabled', caret: 'hide' });
    await page.getByLabel('Correo').fill('mon@example.com');
    await page.getByLabel('Contraseña').fill('otra-clave-123');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('Correo o contraseña incorrectos.')).toBeVisible();
    await page.screenshot({ path: path.join(shotsDir, 'login-error.png'), animations: 'disabled', caret: 'hide' });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login?expired=1`);
    await expect(page.locator('main').getByRole('status')).toContainText('Tu sesión expiró');
    await page.screenshot({ path: path.join(shotsDir, 'login-expirada.png'), animations: 'disabled', caret: 'hide' });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login`);
    await page.route('**/api/auth/login', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });
    await page.getByLabel('Correo').fill('mon@example.com');
    await page.getByLabel('Contraseña').fill('mon-12345678');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('button', { name: 'Verificando…' })).toBeDisabled();
    await page.screenshot({ path: path.join(shotsDir, 'login-enviando.png'), animations: 'disabled', caret: 'hide' });
    await page.unrouteAll({ behavior: 'wait' });
    await page.setViewportSize({ width: 1440, height: 900 });

    // Admin oscuro y claro (requiere sesión; se hace al final para no manchar Login).
    await page.goto(`http://127.0.0.1:${WEB_PORT}/login`);
    await page.getByLabel('Correo').fill('admin@example.com');
    await page.getByLabel('Contraseña').fill('admin-12345678');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('admin@example.com · admin')).toBeVisible();
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: 'Catálogo de severidad' })
      .click();
    await expect(page.getByRole('heading', { name: 'Catálogo de severidad' })).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(shotsDir, 'admin-oscuro.png'), animations: 'disabled', caret: 'hide' });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      try {
        window.localStorage.setItem('tive.theme', 'light');
      } catch {
        // Sin almacenamiento.
      }
    });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(shotsDir, 'admin-claro.png'), animations: 'disabled', caret: 'hide' });
  });
});
