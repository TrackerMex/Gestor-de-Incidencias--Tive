import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { startWeb } from './helpers/servers.ts';
import { fixture, id, rows } from './helpers/visual/fixture.ts';

const port = 27244;
const root = 'http://127.0.0.1:' + port;
const detail = '/incidents/' + id;
let stop: () => Promise<void>;

test.beforeAll(async () => {
  ({ stop } = await startWeb(path.join(import.meta.dirname, '..', 'dist'), port, 'http://127.0.0.1:1'));
});
test.afterAll(async () => {
  await stop?.();
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixture(page, 'light');
});

async function assertDetail(page: Page, query: string) {
  await expect(page).toHaveURL(root + detail + query);
  await expect(page.getByRole('region', { name: 'Detalle', exact: true })).toContainText(id);
}

test('R44 (#25): abrir una incidencia conserva la consulta y la sección', async ({ page }) => {
  await page.goto(root + '/history?status=resolved&view=critical');
  const row = page.getByRole('link', { name: id });
  const historyQuery = '?status=resolved&view=critical&section=history';
  await expect(row).toHaveAttribute('href', detail + historyQuery);
  await row.click();
  await assertDetail(page, historyQuery);
  for (const search of ['?view=critical', '']) {
    await page.goto(root + '/' + search);
    await expect(row).toHaveAttribute('href', detail + search);
    await page.keyboard.press('j');
    await assertDetail(page, search);
  }
  await page.goto(root);
  await row.click();
  await assertDetail(page, '');
});

test('R45 (#25): el detalle abierto desde Histórico sigue en Histórico', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/') && url.searchParams.has('section')) requests.push(url.pathname);
  });
  await page.goto(root + '/history');
  await page.getByRole('link', { name: id }).press('Enter');
  await assertDetail(page, '?section=history');
  const nav = page.getByRole('navigation', { name: 'Vistas' });
  const monitor = nav.getByRole('link', { name: 'Monitoreo' });
  const history = nav.getByRole('link', { name: 'Histórico' });
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('Histórico');
  await expect(history).toHaveAttribute('aria-current', 'page');
  await expect(monitor).not.toHaveAttribute('aria-current');
  await expect(page.getByRole('group', { name: 'Filtrar por estado' })).toBeVisible();
  await expect(page.getByText('Filtros avanzados')).toBeVisible();
  for (const query of ['', '?section=otra']) {
    await page.goto(root + detail + query);
    await expect(title).toHaveText('Monitoreo');
    await expect(monitor).toHaveAttribute('aria-current', 'page');
    await expect(history).not.toHaveAttribute('aria-current');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(root + detail + '?section=history');
  await assertDetail(page, '?section=history');
  await expect(title).toHaveText('Monitoreo');
  await expect(page.getByRole('group', { name: 'Filtrar por estado' })).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('R46 (#25): los filtros con el detalle abierto no cambian de ruta ni cierran el detalle', async ({ page }) => {
  await page.goto(root + detail + '?view=critical');
  const views = page.getByRole('group', { name: 'Vistas guardadas' });
  await views.getByRole('button', { name: 'Todas' }).click();
  await assertDetail(page, '');
  await page.goBack();
  await assertDetail(page, '?view=critical');
  await views.getByRole('button', { name: 'Simulaciones' }).click();
  await assertDetail(page, '?view=simulations');
  const simulation = rows.find((item) => item.simulation)!;
  await expect(page.getByRole('link', { name: simulation.id })).toBeVisible();
  await expect(page.locator('a.q-row[aria-current]')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Incidencia seleccionada' })).toHaveCount(0);
  await page.keyboard.press('k');
  await assertDetail(page, '?view=simulations');
  await page.keyboard.press('j');
  await expect(page).toHaveURL(root + '/incidents/' + simulation.id + '?view=simulations');

  await page.goto(root + detail + '?section=history');
  await page.getByRole('button', { name: 'Resueltas', exact: true }).click();
  await assertDetail(page, '?status=resolved&section=history');
  const search = page.getByRole('searchbox', { name: 'Buscar incidencias' });
  await search.fill('GPS');
  await search.press('Enter');
  await assertDetail(page, '?status=resolved&q=GPS&section=history');
  await page.getByText('Filtros avanzados').click();
  await page.getByLabel('Dispositivo', { exact: true }).fill('dev-1');
  await page.getByRole('button', { name: 'Aplicar filtros' }).click();
  const advanced = '?status=resolved&deviceId=dev-1&q=GPS&section=history';
  await assertDetail(page, advanced);
  await page.getByRole('button', { name: 'Limpiar', exact: true }).click();
  await assertDetail(page, '?section=history');
  await page.goBack();
  await assertDetail(page, advanced);
});

test('R47 (#25): «Volver al listado» vuelve a la sección, la consulta y la página', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.route('**/api/dashboard/incidents?**', async (route) => {
    const second = new URL(route.request().url()).searchParams.has('cursor');
    await route.fulfill({ json: { items: [second ? rows[0] : rows[1]], nextCursor: second ? null : 'cursor-2' } });
  });
  const back = page.getByRole('button', { name: 'Volver al listado' });
  await page.goto(root + '/history?status=resolved');
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByRole('link', { name: id }).click();
  await assertDetail(page, '?status=resolved&section=history');
  await back.click();
  await expect(page).toHaveURL(root + '/history?status=resolved');
  await expect(page.getByRole('region', { name: 'Lista de incidencias' }).getByRole('status')).toContainText(
    'Página 2',
  );
  await page.goto(root + '/?view=critical');
  await page.locator('a.q-row').first().click();
  await back.click();
  await expect(page).toHaveURL(root + '/?view=critical');
  await page.goto(root + detail);
  await back.click();
  await expect(page).toHaveURL(root + '/');
});
