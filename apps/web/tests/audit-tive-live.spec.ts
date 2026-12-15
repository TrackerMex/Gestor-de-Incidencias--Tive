import { test, expect, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47241;
const WEB_PORT = 57241;
const SECRET = 'audit-tive-live-secret-que-supera-32-chars!!';
const dbUrl = scratchDatabaseUrl('web-audit-tive-live');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const shotsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'screenshots');

const ADMIN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const MON_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const INC_LIVE = '11111111-1111-4111-8111-111111111111';
const INC_BARE = '22222222-2222-4222-8222-222222222222';
const HOUR = 3600_000;
const NOW = Date.now();
const iso = (t: number): string => new Date(t).toISOString();
const MX_FIXED_UTC = '2026-12-08T12:00:00.000Z';
const MX_FIXED_MX = '2026-12-08 06:00:00';

const LIVE_OK = {
  incidentId: INC_LIVE,
  checkedAt: '2026-12-08T12:05:00.000Z',
  shipment: {
    lastUpdatedAt: '2026-12-08T11:55:00.000Z',
    temperatureCelsius: 7.4,
    humidityPercent: 55,
    pressurePsi: null,
    lightLux: 120,
    location: null,
  },
  alert: { condition: 'active', observedAt: '2026-12-08T11:50:00.000Z', resolutionStatus: null },
  issues: [],
};

/** R5/R12: integración en pantalla de Auditoría y consulta en vivo. */
test.describe('R5 R12: auditoría y Tive en vivo en pantalla', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const hasher = new ScryptPasswordHasher();
    await queryDb(
      dbUrl,
      `INSERT INTO users (id, email, password_hash, role) VALUES ($1, 'admin@example.com', $2, 'admin')`,
      [ADMIN_ID, await hasher.hash('admin-12345678')],
    );
    await queryDb(
      dbUrl,
      `INSERT INTO users (id, email, password_hash, role) VALUES ($1, 'mon@example.com', $2, 'monitorista')`,
      [MON_ID, await hasher.hash('mon-12345678')],
    );
    await queryDb(
      dbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_HIGH', 'Temperatura alta', 'critica', '["Revisar la lectura"]', 30)`,
    );
    await seedDashboard(dbUrl, {
      incidents: [
        {
          id: INC_LIVE,
          status: 'open',
          deviceId: 'dev-a',
          shipmentId: 'ENV-88213',
          alertId: 'AL-LIVE',
          openedAt: iso(NOW - 3 * HOUR),
        },
        { id: INC_BARE, status: 'open', deviceId: 'dev-b', openedAt: iso(NOW - 5 * HOUR) },
      ],
      alerts: [
        {
          alertId: 'AL-LIVE',
          isClosed: false,
          deviceId: 'dev-a',
          shipmentId: 'ENV-88213',
          occurredAt: iso(NOW - 3 * HOUR),
          alertType: 'TEMP_HIGH',
        },
      ],
      readings: [
        {
          deviceId: 'dev-a',
          entryTime: iso(NOW - 2 * HOUR),
          temperatureCelsius: 7.4,
          latitude: '19.43',
          longitude: '-99.13',
          address: 'Tepeji del Río, Hgo.',
        },
      ],
    });
    // Fila fija para el cruce UTC/México + 29 filas para paginar (25 + 5).
    await queryDb(
      dbUrl,
      `INSERT INTO audit_log (actor_user_id, action, target_id, detail, occurred_at) VALUES ($1, 'incidents:resolve', $2, '{"outcome":"false_alarm"}', $3)`,
      [ADMIN_ID, INC_LIVE, MX_FIXED_UTC],
    );
    for (let i = 1; i < 30; i += 1) {
      const at = new Date(Date.parse(MX_FIXED_UTC) - i * 60_000).toISOString();
      const action = i % 3 === 0 ? 'incidents:observe' : i % 3 === 1 ? 'incidents:export' : 'users:change-role';
      await queryDb(
        dbUrl,
        `INSERT INTO audit_log (actor_user_id, action, target_id, detail, occurred_at) VALUES ($1, $2, $3, '{}', $4)`,
        [i % 2 === 0 ? ADMIN_ID : MON_ID, action, i % 4 === 0 ? INC_LIVE : null, at],
      );
    }
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, { AUTH_SESSION_SECRET: SECRET }));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  async function stable(page: Page): Promise<void> {
    await stubTiles(page);
    await page.route('**/api/dashboard/events', (route) => route.abort());
    await page.addStyleTag({
      content:
        '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}',
    });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(150);
  }

  async function loginAs(page: Page, email: string, password: string): Promise<void> {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo').fill(email);
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText(`${email} ·`)).toBeVisible();
  }

  async function openAuditoria(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Administración' }).click();
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: /Auditoría/ })
      .click();
    await expect(page.getByRole('heading', { name: 'Auditoría' })).toBeVisible();
  }

  async function axeSerious(page: Page): Promise<string[]> {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    return results.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}:${v.impact}:${v.nodes.length}`);
  }

  test('R5: admin ve Auditoría y las cinco secciones con tabla en hora de México', async ({ page }) => {
    await stable(page);
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    const nav = page.getByRole('navigation', { name: 'Secciones de administración' });
    await expect(nav.getByRole('link')).toHaveCount(5);
    const links = await nav.getByRole('link').allTextContents();
    expect(links.findIndex((t) => t.includes('Usuarios y roles'))).toBe(0);
    expect(links.findIndex((t) => t.includes('Catálogo de severidad'))).toBe(1);
    expect(links.findIndex((t) => t.includes('Auditoría'))).toBe(2);
    expect(links.findIndex((t) => t.includes('Conciliación'))).toBe(3);
    expect(links.findIndex((t) => t.includes('Supervisión de alertas Tive'))).toBe(4);
    await openAuditoria(page);
    await expect(page.getByLabel('Usuario, acción o incidencia')).toBeVisible();
    const head = page.getByRole('table').getByRole('columnheader');
    await expect(head.filter({ hasText: 'Fecha y hora (México)' })).toBeVisible();
    await expect(head.filter({ hasText: 'Quién' })).toBeVisible();
    await expect(head.filter({ hasText: 'Acción' })).toBeVisible();
    await expect(head.filter({ hasText: 'Detalle' })).toBeVisible();
    // Fila fija: 12:00 UTC = 06:00 en México (diciembre, UTC-6).
    await expect(page.getByText(MX_FIXED_MX).first()).toBeVisible();
    await expect(page.getByText('admin@example.com').first()).toBeVisible();
    // Admin.dc.html: «Quién hizo qué y cuándo».
    await expect(nav.getByRole('link', { name: /Quién hizo qué y cuándo/ })).toBeVisible();
  });

  test('R5: buscar vuelve a la primera página y Siguiente sigue el cursor', async ({ page }) => {
    await stable(page);
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await openAuditoria(page);
    const search = page.getByLabel('Usuario, acción o incidencia');
    await search.fill(INC_LIVE);
    await page.getByRole('search').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.getByText(`Incidencia: ${INC_LIVE}`).first()).toBeVisible();
    // Primera página llena (25) → hay siguiente; avanzar y volver no duplica.
    const next = page.getByRole('button', { name: 'Siguiente' });
    const prev = page.getByRole('button', { name: 'Anterior' });
    await search.fill('');
    await page.getByRole('search').getByRole('button', { name: 'Buscar' }).click();
    await expect(next).toBeEnabled();
    await next.click();
    await expect(prev).toBeEnabled();
    await expect(page.getByText('Sin resultados')).toHaveCount(0);
    await prev.click();
    await expect(page.getByText(MX_FIXED_MX).first()).toBeVisible();
  });

  test('R5: vacío, error con reintento y acceso directo con guardias', async ({ page }) => {
    await stable(page);
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await openAuditoria(page);
    await page.getByLabel('Usuario, acción o incidencia').fill('zzz-sin-coincidencia-123');
    await page.getByRole('search').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.getByText('Sin resultados')).toBeVisible();
    await page.route('**/api/admin/audit-log**', (route) =>
      route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"audit_unavailable"}' }),
    );
    await page.getByLabel('Usuario, acción o incidencia').fill('');
    await page.getByRole('search').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'No se pudo cargar la auditoría' })).toBeVisible();
    await page.unrouteAll({ behavior: 'wait' });
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.getByText(MX_FIXED_MX).first()).toBeVisible();
    // Acceso directo con sesión admin abre la sección.
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin/auditoria`);
    await expect(page.getByRole('heading', { name: 'Auditoría' })).toBeVisible();
    // Sin permiso: anónimo no ve Administración y el directo exige login.
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page.getByRole('button', { name: 'Administración' })).toHaveCount(0);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin/auditoria`);
    await expect(page.getByText('Permisos insuficientes')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Auditoría' })).toHaveCount(0);
  });

  test('R5: ignora respuestas tardías de otra búsqueda', async ({ page }) => {
    await stable(page);
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await openAuditoria(page);
    let first = true;
    await page.route('**/api/admin/audit-log**', async (route) => {
      if (first) {
        first = false;
        await new Promise((r) => setTimeout(r, 700));
      }
      await route.continue();
    });
    await page.getByLabel('Usuario, acción o incidencia').fill(INC_LIVE);
    const slow = page.getByRole('search').getByRole('button', { name: 'Buscar' }).click();
    await page.getByLabel('Usuario, acción o incidencia').fill('zzz-sin-coincidencia-123');
    await page.getByRole('search').getByRole('button', { name: 'Buscar' }).click();
    await slow;
    await expect(page.getByText('Sin resultados')).toBeVisible();
    await expect(page.getByText(`Incidencia: ${INC_LIVE}`)).toHaveCount(0);
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('R12: sin sesión oculta el botón y muestra el aviso', async ({ page }) => {
    await stable(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INC_LIVE}`);
    await expect(page.getByText('Lectura de la alerta')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Consultar en Tive' })).toHaveCount(0);
    await expect(page.getByText('Inicia sesión para consultar Tive.')).toBeVisible();
  });

  test('R12: consulta explícita sin auto-fetch, con hora de México y sin doble clic', async ({ page }) => {
    await stable(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    const seen: string[] = [];
    await page.route('**/api/incidents/*/tive-live', async (route) => {
      seen.push(route.request().url());
      await new Promise((r) => setTimeout(r, 400));
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(LIVE_OK) });
    });
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INC_LIVE}`);
    await expect(page.getByText('Lectura de la alerta')).toBeVisible();
    // Main.dc.html: botón junto a Resolver; no hay consulta al montar ni por SSE.
    expect(seen.length).toBe(0);
    const button = page.getByRole('button', { name: 'Consultar en Tive' });
    await expect(button).toBeVisible();
    await button.click();
    await expect(page.getByRole('status').filter({ hasText: 'Consultando Tive' })).toBeVisible();
    await expect(button).toBeDisabled();
    await button.click({ force: true }).catch(() => undefined);
    await expect(page.getByText('Consulta en vivo').first()).toBeVisible();
    expect(seen.length).toBe(1);
    await expect(page.getByText('Condición activa')).toBeVisible();
    await expect(page.getByText('Resolución en Tive no disponible')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Consulta en vivo a Tive' }).getByText('7.4 °C')).toBeVisible();
    // Hora de México del sello (12:05 UTC → 06:05 MX).
    await expect(page.getByText('2026-12-08 06:05:00')).toBeVisible();
    // Estado local de #10 sigue separado.
    await expect(page.getByText('Estado en Tive')).toBeVisible();
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('R20 (#24): fila «Ubicación» del panel con dirección, solo con coordenadas y sin ubicación', async ({
    page,
  }) => {
    await stable(page);
    const variants: Array<{ location: unknown; row: string | null }> = [
      {
        location: { latitude: 19.4326077, longitude: -99.1332079, address: 'Calle Ficticia 24, Ciudad Prueba' },
        row: 'Calle Ficticia 24, Ciudad Prueba',
      },
      { location: { latitude: 0, longitude: -99.1332079, address: null }, row: '0, -99.1332079' },
      { location: null, row: null },
    ];
    let current: unknown = null;
    await page.route('**/api/incidents/*/tive-live', async (route) => {
      const body = { ...LIVE_OK, shipment: { ...LIVE_OK.shipment, location: current } };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    for (const variant of variants) {
      current = variant.location;
      await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INC_LIVE}`);
      await page.getByRole('button', { name: 'Consultar en Tive' }).click();
      const panel = page.getByRole('region', { name: 'Consulta en vivo a Tive' });
      await expect(panel.getByText('7.4 °C')).toBeVisible();
      const terms = panel.locator('dt');
      if (variant.row === null) {
        await expect(terms.filter({ hasText: /^Ubicación$/ })).toHaveCount(0);
      } else {
        // Después de las medidas y con la dirección o «latitud, longitud».
        await expect(terms.last()).toHaveText('Ubicación');
        await expect(panel.locator('dd').last()).toHaveText(variant.row);
      }
    }
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('R12: 429 respeta la espera sin reintentar y el cambio de selección retira el resultado', async ({ page }) => {
    await stable(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    let calls = 0;
    await page.route('**/api/incidents/*/tive-live', async (route) => {
      calls += 1;
      await route.fulfill({
        status: 429,
        headers: { 'Retry-After': '7' },
        contentType: 'application/json',
        body: '{"error":"tive_rate_limited"}',
      });
    });
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INC_LIVE}`);
    await page.getByRole('button', { name: 'Consultar en Tive' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Límite de consultas alcanzado. Intenta en 7 s' }),
    ).toBeVisible();
    await page.waitForTimeout(1200);
    expect(calls).toBe(1);
    await page.unrouteAll({ behavior: 'wait' });
    await stubTiles(page);
    // Cambio de selección: el resultado de la anterior no contamina el detalle nuevo.
    await page.route('**/api/incidents/*/tive-live', async (route) => {
      if (route.request().url().includes(INC_LIVE)) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(LIVE_OK) });
      } else {
        await route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"incident_not_found"}' });
      }
    });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INC_LIVE}`);
    await page.getByRole('button', { name: 'Consultar en Tive' }).click();
    await expect(page.getByText('Consulta en vivo').first()).toBeVisible();
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INC_BARE}`);
    await expect(
      page.getByRole('region', { name: 'Consulta en vivo a Tive' }).getByText('Resolución en Tive no disponible'),
    ).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Consultar en Tive' })).toBeVisible();
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('R13: axe en auditoría y detalle, capturas admin-auditoria y detalle-tive-live', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stable(page);
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin/auditoria`);
    await expect(page.getByRole('heading', { name: 'Auditoría' })).toBeVisible();
    await expect(page.getByText(MX_FIXED_MX).first()).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
    await page.screenshot({
      path: path.join(shotsDir, 'admin-auditoria-oscuro.png'),
      animations: 'disabled',
      caret: 'hide',
    });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      try {
        window.localStorage.setItem('tive.theme', 'light');
      } catch {
        // Sin almacenamiento.
      }
    });
    await page.waitForTimeout(150);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await axeSerious(page)).toEqual([]);
    await page.screenshot({
      path: path.join(shotsDir, 'admin-auditoria-claro.png'),
      animations: 'disabled',
      caret: 'hide',
    });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
      try {
        window.localStorage.setItem('tive.theme', 'dark');
      } catch {
        // Sin almacenamiento.
      }
    });
    // Detalle con consulta en vivo (contraste con Main.dc.html).
    await page.unrouteAll({ behavior: 'wait' });
    // Teselas locales otra vez: `unrouteAll` también quitó las de `stable` (#25, H13 de la revisión de la fase 2).
    await stubTiles(page);
    await page.route('**/api/incidents/*/tive-live', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(LIVE_OK) });
    });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INC_LIVE}`);
    await expect(page.getByText('Lectura de la alerta')).toBeVisible();
    await page.getByRole('button', { name: 'Consultar en Tive' }).click();
    await expect(page.getByText('Resolución en Tive no disponible')).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
    // Captura determinista: cada mapa con sus teselas locales pintadas, no «Cargando mapa…».
    await expect(page.getByText('Cargando mapa…')).toHaveCount(0);
    for (const map of await page.locator('.leaflet-container').all()) {
      await expect(map.locator('.leaflet-tile-loaded').first()).toHaveCSS('opacity', '1');
    }
    await expect(page.locator('.leaflet-tile:not(.leaflet-tile-loaded)')).toHaveCount(0);
    await page.screenshot({
      path: path.join(shotsDir, 'detalle-tive-live.png'),
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
    // Comparación textual con la maqueta: Admin.dc.html y Main.dc.html.
    await expect(page.getByRole('button', { name: 'Consultar en Tive' })).toHaveAttribute('title', /Consulta en vivo/);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await expect(
      page
        .getByRole('navigation', { name: 'Secciones de administración' })
        .getByRole('link', { name: /Auditoría.*Quién hizo qué y cuándo/ }),
    ).toBeVisible();
  });

  test('R13: capturas con sesión de la consola comparables con Main.dc.html', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stable(page);
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    // Consola con selección y sesión: Atender/Resolver/Consultar, usuario y
    // aviso ausentes, como Main.dc.html conSesion.
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${INC_LIVE}`);
    await expect(page.getByText('Lectura de la alerta')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Atender', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Consultar en Tive' })).toBeVisible();
    await expect(page.getByText('mon@example.com · monitorista')).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
    await expect(page.locator('.uplot canvas')).toBeVisible({ timeout: 10_000 });
    await page.screenshot({
      path: path.join(shotsDir, 'main-sesion-oscuro.png'),
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      try {
        window.localStorage.setItem('tive.theme', 'light');
      } catch {
        // Sin almacenamiento.
      }
    });
    await page.waitForTimeout(150);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await axeSerious(page)).toEqual([]);
    await page.screenshot({
      path: path.join(shotsDir, 'main-sesion-claro.png'),
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
  });
});
