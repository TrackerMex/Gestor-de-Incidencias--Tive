import { AxeBuilder } from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { startWeb } from './helpers/servers.ts';
import { fixture } from './helpers/visual/fixture.ts';
import type { Report, Run } from '@/lib/supervision-types.ts';

const root = 'http://127.0.0.1:57429';
let stop: () => Promise<void>;
test.beforeAll(async () => {
  ({ stop } = await startWeb(path.join(import.meta.dirname, '..', 'dist'), 57429, 'http://127.0.0.1:1'));
});
test.afterAll(async () => stop?.());

const accounts = ['Costa', 'Norte', 'Pacífico', 'Centro', 'Sur'].map((name, i) => ({ name, key: 'k' + i }));
function snapshot(): Run {
  const finding = { status: 'missing' as const, rules: [], reason: 'Sin asignación' };
  const stage = { battery: finding, light: finding };
  const evidence = { origin: stage, transit: stage, destination: stage };
  const report: Report = {
    presets: [
      {
        alias: 'P1',
        name: 'Control',
        detail: null,
        list: {
          assignees: 1,
          notifyWhenActive: true,
          notifyAllCollaborators: false,
          triggers: ['ShipmentStopped', 'LocationPerimeter'].map((type) => ({
            type,
            triggerUnit: 'Miles',
            triggerValue: 2,
            intervalDelay: 1,
            intervalDelayUnit: 'Minutes',
            isActiveAtOrigin: true,
            isActiveInTransit: true,
            isActiveAtDestination: true,
            enabled: true,
          })),
        },
      },
    ],
    devices: [{ device: 'Unidad 221', evidence }],
    legs: [
      {
        shipment: 'Viaje 001',
        leg: 'Tramo 1',
        device: 'Unidad 221',
        state: 'active',
        stage: 'transit',
        direct: evidence,
        segment: evidence,
        combined: evidence,
        priority: true,
      },
    ],
    duplicates: [
      {
        shipment: 'Viaje 001',
        device: 'Unidad 221',
        type: 'LightChanges',
        created: new Date().toISOString(),
        presets: ['Alfa', 'Beta'],
        count: 2,
      },
    ],
    alerts: { devices: 0, shipments: 2, insufficient: 0, unique: 2 },
  };
  return {
    id: 'r1',
    endMs: Date.now(),
    running: false,
    results: accounts.map(({ key }, i) => ({
      key,
      status: i === 1 ? 'denied' : 'complete',
      phase: 'finished',
      done: 1,
      total: 1,
      lastSuccess: i === 1 ? null : Date.now(),
      attempt: Date.now(),
      durationMs: 3030,
      errors: i === 1 ? ['Acceso denegado'] : [],
      more: false,
      retryAt: null,
      report: i === 1 ? null : report,
    })),
  };
}
async function open(page: Page, theme: 'light' | 'dark', admin = true) {
  const data = await fixture(page, theme);
  data.identify(admin ? 'admin' : 'monitorista');
  const requests: string[][] = [];
  await page.route('**/api/admin/tive-supervision/**', async (route) => {
    const req = route.request();
    if (req.url().endsWith('/accounts')) return route.fulfill({ json: { accounts, current: null } });
    if (req.method() === 'POST') requests.push(req.postDataJSON().keys);
    return route.fulfill({ json: snapshot() });
  });
  await page.goto(root + '/admin/supervision');
  return requests;
}
test('R1 monitorista no ve supervisión por enlace directo', async ({ page }) => {
  await open(page, 'dark', false);
  await expect(page.getByRole('link', { name: /Supervisión de alertas Tive/ })).toHaveCount(0);
  await expect(page.locator('#sec-supervision')).toHaveCount(0);
});
for (const theme of ['light', 'dark'] as const)
  for (const width of [360, 768, 1440]) {
    test('R2 R5 R10 R12 selección por teclado, búsqueda y aislamiento ' + width + ' ' + theme, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const requests = await open(page, theme);
      const section = page.locator('#sec-supervision');
      const all = section.getByRole('checkbox', { name: 'Seleccionar todas' });
      const start = section.getByRole('button', { name: 'Auditar selección' });
      await expect(all).not.toBeChecked();
      await expect(start).toBeDisabled();
      await all.focus();
      await page.keyboard.press('Space');
      await expect(all).toBeChecked();
      await start.focus();
      await expect(start).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(section.getByText('Sin acceso', { exact: true }).first()).toBeVisible();
      const scan = await new AxeBuilder({ page }).include('#sec-supervision').analyze();
      expect(scan.violations.map((item) => item.id)).toEqual([]);
      await section.getByRole('button', { name: /^Posibles duplicados/ }).click();
      await expect(section.getByText(/Viaje 001/).first()).toBeVisible();
      const search = section.getByRole('searchbox', { name: 'Buscar' });
      await search.fill('cambios de luz');
      await expect(section.getByText('Cambios de luz')).toBeVisible();
      await search.fill('LightChanges');
      await expect(section.getByText('Cambios de luz')).toBeVisible();
      await search.clear();
      await section.getByRole('button', { name: /^Presets/ }).click();
      await search.fill('perimetro');
      await section.getByText('P1 · Control').click();
      await expect(section.getByText('Perímetro de ubicación')).toBeVisible();
      await expect(section.getByText('Envío detenido')).toBeVisible();
      await expect(section.getByText('Demora · 1 minuto', { exact: true })).toHaveCount(2);
      await expect(section).not.toContainText(/ShipmentStopped|LocationPerimeter|LightChanges/);
      await search.fill('imposible');
      await expect(section.getByText(/Sin coincidencias/).first()).toBeVisible();
      await section.getByRole('button', { name: /^Norte Sin acceso/ }).click();
      await expect(section.getByText(/Viaje 001/)).toHaveCount(0);
      await section.getByRole('button', { name: /^Costa Completa/ }).click();
      await expect(search).toHaveValue('');
      expect(requests).toEqual([accounts.map((a) => a.key)]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await section.getByRole('status').count()).toBeGreaterThan(0);
    });
  }

test('R4 R11 la vista descarta una respuesta tardía después de salir de la sección', async ({ page }) => {
  await open(page, 'light');
  const region = page.locator('#sec-supervision');
  await region.getByRole('checkbox', { name: 'Seleccionar todas' }).check();
  let release: () => void = () => {};
  const pending = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/admin/tive-supervision/runs', async (route) => {
    await pending;
    await route.fulfill({ json: snapshot() });
  });
  const start = region.getByRole('button', { name: 'Auditar selección' });
  const request = page.waitForRequest((req) => req.url().endsWith('/tive-supervision/runs'));
  await start.click();
  await request;
  await expect(start).toBeDisabled();
  await page.getByRole('link', { name: /Usuarios y roles/ }).click();
  await expect(region).toHaveCount(0);
  release();
  await page.getByRole('link', { name: /Supervisión de alertas Tive/ }).click();
  await expect(region.getByRole('checkbox', { name: 'Seleccionar todas' })).not.toBeChecked();
  await expect(region.getByText(/Viaje 001/)).toHaveCount(0);
});
