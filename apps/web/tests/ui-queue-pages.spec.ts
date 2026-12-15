import { test, expect, type Page, type Request } from '@playwright/test';
import path from 'node:path';
import { startWeb } from './helpers/servers.ts';
import { fixture, rows, id } from './helpers/visual/fixture.ts';

const port = 27532;
const root = 'http://127.0.0.1:' + port;
let stop: () => Promise<void>;
test.beforeAll(async () => {
  ({ stop } = await startWeb(path.join(import.meta.dirname, '..', 'dist'), port, 'http://127.0.0.1:1'));
});
test.afterAll(async () => {
  await stop?.();
});

function rowId(n: number) {
  return n === 1 ? id : '11112222-1111-4111-8111-' + String(n).padStart(12, '0');
}
async function setup(page: Page, theme: 'light' | 'dark' = 'dark') {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixture(page, theme);
  const requests: URLSearchParams[] = [];
  const extra: string[] = [];
  const control: {
    hold?: Promise<void>;
    intercepted?: (request: Request) => void;
    status?: number;
    empty?: boolean;
    one?: boolean;
  } = {};
  page.on('request', (r) => {
    const { pathname } = new URL(r.url());
    if (['/api/dashboard/kpis', '/api/analytics'].includes(pathname)) extra.push(pathname);
  });
  await page.route(
    (url) => url.pathname === '/api/dashboard/incidents',
    async (route) => {
      const params = new URL(route.request().url()).searchParams;
      requests.push(params);
      // El evento de red puede adelantarse al interceptor. Confirmar la captura
      // de la barrera aquí antes de permitir que el test la retire.
      const hold = control.hold;
      control.intercepted?.(route.request());
      await hold;
      const cursor = params.get('cursor');
      if (cursor && control.status) return route.fulfill({ status: control.status, json: { code: 'http' } });
      const first = cursor === 'c2' ? 51 : cursor === 'c1' ? 26 : 1;
      const count = control.one ? 2 : cursor && control.empty ? 0 : first === 51 ? 10 : 25;
      const items = Array.from({ length: count }, (_, index) => ({ ...rows[0]!, id: rowId(first + index) }));
      await route.fulfill({
        json: { items, nextCursor: control.one || first === 51 ? null : first === 1 ? 'c1' : 'c2' },
      });
    },
  );
  const list = page.getByRole('region', { name: 'Lista de incidencias' });
  const nav = list.getByRole('navigation', { name: 'Páginas de la cola' });
  const status = list.getByRole('status');
  const links = list.getByRole('link');
  const prev = list.getByRole('button', { name: 'Anterior' });
  const next = list.getByRole('button', { name: 'Siguiente' });
  // La señal ready de la fixture recarga la página inicial al arrancar. Medir desde el primer avance.
  const cursors = () => {
    const first = requests.findIndex((p) => p.has('cursor'));
    return first < 0 ? [] : requests.slice(first).map((p) => p.get('cursor'));
  };
  return { requests, extra, control, list, nav, status, links, prev, next, cursors };
}

test('R38 (#25): «Anterior» y «Siguiente» muestran una página cada vez y solo piden la lista', async ({ page }) => {
  const { requests, extra, control, nav, links, prev, next, cursors } = await setup(page);
  await page.goto(root + '/?view=critical&q=GPS');
  await expect(links).toHaveCount(25);
  await expect(prev).toBeDisabled();
  await expect(next).toBeEnabled();
  await page.waitForLoadState('networkidle');
  extra.length = 0;
  const gate = Promise.withResolvers<void>();
  control.hold = gate.promise;
  await next.click();
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  await expect(prev).toHaveAttribute('aria-disabled', 'true');
  await next.dispatchEvent('click');
  await expect(links.first()).toHaveAccessibleName(rowId(1));
  gate.resolve();
  await expect(links.first()).toHaveAccessibleName(rowId(26));
  await expect(links).toHaveCount(25);
  await expect(prev).toBeEnabled();
  await next.click();
  await expect(links).toHaveCount(10);
  await expect(next).toBeDisabled();
  await prev.click();
  await expect(links.first()).toHaveAccessibleName(rowId(26));
  await prev.click();
  await expect(links.first()).toHaveAccessibleName(rowId(1));
  expect(cursors()).toEqual(['c1', 'c2', 'c1', null]);
  for (const p of requests) {
    expect(Object.fromEntries(p)).toMatchObject({ view: 'critical', q: 'GPS', limit: '25' });
  }
  expect(extra).toEqual([]);
  control.one = true;
  await page.goto(root + '/history');
  await expect(links).toHaveCount(2);
  await expect(nav).toHaveCount(0);
});

test('R39 (#25): «Página N» en la línea de criterio y foco en la primera fila de la página nueva', async ({ page }) => {
  const { control, nav, links, prev, next, status } = await setup(page);
  await page.goto(root + '/?view=critical');
  await expect(status).toHaveText('Página 1 · 25 en lista · vista Críticas');
  await expect(nav).toBeVisible();
  await expect(nav.locator('[aria-current]')).toHaveCount(0);
  for (const [n, button] of [
    [2, next],
    [3, next],
    [2, prev],
    [1, prev],
  ] as const) {
    await button.click();
    await expect(status).toHaveText('Página ' + n + ' · ' + (n === 3 ? 10 : 25) + ' en lista · vista Críticas');
    await expect(links.first()).toBeFocused();
    await expect(links.first()).toBeInViewport({ ratio: 1 });
  }
  control.one = true;
  await page.goto(root + '/');
  await expect(status).toHaveText('2 en lista');
});

for (const theme of ['light', 'dark'] as const) {
  test('R40 (#25): pie de la cola a 360, 768, 1280 y 1440 px, con y sin detalle, ' + theme, async ({ page }) => {
    const { nav, prev, next, status } = await setup(page, theme);
    for (const [width, url] of [
      [320, '/?guard=historico'],
      [360, '/?guard=historico'],
      [768, '/'],
      [1280, '/'],
      [1440, '/'],
      [1440, '/incidents/' + id],
    ] as const) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(root + url);
      await expect(nav).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(prev).toHaveCSS('opacity', '0.5');
      for (const button of [prev, next]) {
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        const border = await button.evaluate((el) => {
          const css = getComputedStyle(el);
          const probe = document.createElement('span');
          probe.style.color = 'var(--outline)';
          el.append(probe);
          const matches = css.borderTopColor === getComputedStyle(probe).color;
          probe.remove();
          return matches;
        });
        expect(border).toBe(true);
        await expect(button.locator('svg[aria-hidden=true]')).toHaveCSS('width', '16px');
      }
      const card = (await page.locator('.col-queue').boundingBox())!;
      const box = (await next.boundingBox())!;
      const label = (await status.boundingBox())!;
      const group = (await nav.boundingBox())!;
      expect(card.x + card.width - box.x - box.width).toBeLessThanOrEqual(32);
      expect(group.x >= label.x + label.width || group.y >= label.y + label.height).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}
test('R41 (#25): la página se conserva al abrir y cerrar el detalle, y vuelve a la 1 al cambiar de consulta', async ({
  page,
}) => {
  const { next, status, links, cursors, requests } = await setup(page);
  await page.goto(root + '/');
  await next.click();
  await expect(status).toContainText('Página 2');
  await links.first().click();
  await expect(page).toHaveURL(root + '/incidents/' + rowId(26));
  await page.keyboard.press('j');
  await expect(page).toHaveURL(root + '/incidents/' + rowId(27));
  await expect(status).toContainText('Página 2');
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(root + '/');
  await expect(status).toContainText('Página 2');
  expect(cursors()).toEqual(['c1']);
  await page
    .getByRole('group', { name: 'Vistas guardadas' })
    .getByRole('button', { name: /Críticas/ })
    .click();
  await expect(status).toContainText('Página 1 · 25 en lista · vista Críticas');
  expect(requests.at(-1)?.has('cursor')).toBe(false);
  await next.click();
  await expect(status).toContainText('Página 2');
  await page.reload();
  await expect(status).toContainText('Página 1');
  expect(requests.at(-1)?.has('cursor')).toBe(false);
  await page.goto(root + '/');
  await next.click();
  await expect(status).toContainText('Página 2');
  await page.getByRole('link', { name: 'Monitoreo', exact: true }).click();
  await expect(status).toContainText('Página 1');
  expect(requests.at(-1)?.has('cursor')).toBe(false);
  await page.setViewportSize({ width: 1024, height: 800 });
  await next.click();
  await expect(status).toContainText('Página 2');
  await links.first().click();
  await page.getByRole('button', { name: 'Volver al listado' }).click();
  await expect(status).toContainText('Página 2');
});

test('R42 (#25): las señales SSE, «Actualizar ahora» y «Reintentar» recargan la página actual', async ({ page }) => {
  const { next, status, cursors, control } = await setup(page);
  await page.route(
    (url) => url.pathname === '/api/dashboard/incident-arrivals',
    (route) => {
      const after = new URL(route.request().url()).searchParams.has('after');
      const items = after
        ? [{ ...rows[0]!, incidentId: rowId(1), seq: '1', origin: 'webhook', alertTypeLabel: 'Envío detenido' }]
        : [];
      return route.fulfill({ json: { items, nextCursor: after ? '1' : '0', hasMore: false } });
    },
  );
  const refresh = page.getByRole('button', { name: 'Actualizar ahora' });
  await page.goto(root + '/');
  await next.click();
  await expect(status).toContainText('Página 2');
  await page.evaluate(() =>
    (window as unknown as { redesignEvent: (kind: string) => void }).redesignEvent('invalidate'),
  );
  await expect(page.getByRole('button', { name: 'Nueva incidencia' })).toBeVisible({ timeout: 7000 });
  await expect(status).toContainText('Página 2');
  expect(cursors()).toEqual(['c1', 'c1']);
  await refresh.click();
  await expect.poll(cursors).toEqual(['c1', 'c1', 'c1']);
  await expect(status).toContainText('Página 2');
  control.status = 500;
  await refresh.click();
  const retry = page.getByRole('region', { name: 'Lista de incidencias' }).getByRole('button', { name: 'Reintentar' });
  await expect(retry).toBeVisible();
  delete control.status;
  await retry.click();
  await expect(status).toContainText('Página 2');
  expect(cursors().slice(-2)).toEqual(['c1', 'c1']);
  control.empty = true;
  await refresh.click();
  await expect(status).toContainText('Página 1');
  expect(cursors().slice(-2)).toEqual(['c1', null]);
  control.empty = false;
  await next.click();
  await expect(status).toContainText('Página 2');
  control.status = 400;
  await refresh.click();
  await expect(status).toContainText('Página 1');
  expect(cursors().slice(-2)).toEqual(['c1', null]);
});

test('R43 (#25): J y K cruzan el borde de la página', async ({ page }) => {
  const { links, next, status, cursors, control } = await setup(page);
  const selected = links.and(page.locator('[aria-current=page]'));
  await page.goto(root + '/');
  await links.first().click();
  await page.keyboard.press('k');
  await expect(page).toHaveURL(root + '/incidents/' + rowId(1));
  await links.last().click();
  const gate = Promise.withResolvers<void>();
  control.hold = gate.promise;
  for (let i = 0; i < 3; i++) await page.keyboard.press('j');
  gate.resolve();
  await expect(page).toHaveURL(root + '/incidents/' + rowId(26));
  await expect(selected).toHaveAccessibleName(rowId(26));
  await expect(selected).toBeInViewport();
  await expect(status).toContainText('Página 2');
  expect(cursors()).toEqual(['c1']);
  await page.keyboard.press('k');
  await expect(page).toHaveURL(root + '/incidents/' + rowId(25));
  await expect(status).toContainText('Página 1');
  await next.click();
  await expect(status).toContainText('Página 2');
  await next.click();
  await expect(status).toContainText('Página 3');
  await links.last().click();
  await page.keyboard.press('j');
  await expect(page).toHaveURL(root + '/incidents/' + rowId(60));
  expect(cursors()).toEqual(['c1', null, 'c1', 'c2']);
});

for (const [action, destination] of [
  ['j', 'history'],
  ['j', 'analytics'],
  ['j', 'back'],
  ['j', 'row'],
  ['k', 'row'],
  ['next', 'row'],
] as const) {
  test(`R25 R41 R43 (#25): ${action} en vuelo respeta la navegación posterior a ${destination}`, async ({ page }) => {
    const { links, next, status, control } = await setup(page);
    await page.goto(root + '/');
    const backwards = action === 'k';
    if (backwards) {
      await next.click();
      await expect(status).toContainText('Página 2');
    }
    if (action !== 'next') await (backwards ? links.first() : links.last()).click();

    // Retener una única petición de paginación. La nueva sección puede cargar su propia lista.
    const gate = Promise.withResolvers<void>();
    control.hold = gate.promise;
    const requested = Promise.withResolvers<Request>();
    control.intercepted = requested.resolve;
    if (action === 'next') await next.click();
    else await page.keyboard.press(action);
    const request = await requested.promise;
    delete control.intercepted;
    delete control.hold;
    expect(new URL(request.url()).searchParams.get('cursor')).toBe(backwards ? null : 'c1');

    if (destination === 'row') await links.nth(1).click();
    else if (destination === 'back') await page.goBack();
    else await page.locator(`.vistas-nav a[href="/${destination}"]`).click();
    const expected =
      destination === 'row'
        ? '/incidents/' + rowId(backwards ? 27 : 2)
        : destination === 'back'
          ? '/'
          : '/' + destination;
    await expect(page).toHaveURL(root + expected);
    if (action === 'next') await links.nth(1).focus();
    gate.resolve();
    const response = await request.response();
    await response?.finished();
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    expect(page.url()).toBe(root + expected);
    if (destination === 'row' || destination === 'back') {
      await expect(status).toContainText(backwards ? 'Página 2' : 'Página 1');
      await expect(next).toBeEnabled();
    }
    if (action === 'next') await expect(links.nth(1)).toBeFocused();
  });
}
