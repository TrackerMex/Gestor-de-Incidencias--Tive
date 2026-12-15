import { expect, test, type Page } from '@playwright/test';
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { startWeb } from './helpers/servers.ts';
import { A01_ROW_NAME, fixture, id, now, rows, shots, verify as verifyState } from './helpers/visual/fixture.ts';

/**
 * Generador versionado de la parte B de la matriz de capturas (#25, R37).
 * Sustituye al script no versionado de #20: Monitoreo con detalle, Histórico,
 * Guardia móvil, cierre guiado y detalle sin ubicación, con la fixture común.
 */
const firstPort = 57307;
let root: string;
const themes = ['dark', 'light'] as const;
const matrixSizes = [
  [360, 800],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
] as const;
const phoneSizes = [
  [360, 844],
  [390, 844],
] as const;
const closeSizes = [
  [390, 844],
  [768, 900],
  [1440, 900],
] as const;
const guardTabs = ['alertas', 'mapa', 'historico', 'turno'] as const;

/** Lista completa de la matriz de [design.md](../../../specs/ui-dashboard-redesign/design.md#matriz-de-capturas). */
function matrix(): string[] {
  const names: string[] = [];
  const both = (base: string) => themes.forEach((theme) => names.push(`${base}-${theme}.png`));
  const partA = [
    'analitica',
    'admin-usuarios',
    'admin-catalogo',
    'admin-auditoria',
    'admin-conciliacion',
    'login',
    'muro',
  ];
  for (const view of partA) for (const [w, h] of matrixSizes) both(`${view}-${w}x${h}`);
  names.push('login-invalido-expirado-390x440-dark.png', 'login-dialogo-expirado-320x440-light.png');
  for (const view of ['monitoreo-detalle', 'historico']) for (const [w, h] of matrixSizes) both(`${view}-${w}x${h}`);
  for (const tab of guardTabs) for (const [w, h] of phoneSizes) both(`guardia-${tab}-${w}x${h}`);
  for (const [w] of closeSizes) both(`cierre-guiado-${w}`);
  for (const [w, h] of phoneSizes) both(`detalle-sin-ubicacion-${w}x${h}`);
  for (const [w, h] of summarySizes) both(`monitoreo-resumen-${w}x${h}`);
  both('monitoreo-detalle-1280x720');
  for (const [w, h] of viewsSizes) both(`vistas-abierto-${w}x${h}`);
  for (const [w, h] of pageSizes) both(`monitoreo-pagina-2-${w}x${h}`);
  both('historico-detalle-pagina-2-1440x900');
  for (const [w, h] of phoneSizes) both(`guardia-historico-pagina-2-${w}x${h}`);
  return names;
}

/** Monitoreo sin incidencia abierta: KPIs, «Incidencias por hora» y la cola (estados nuevos de la fase 2). */
const summarySizes = [
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
] as const;
/** Panel «Vistas» abierto por debajo de 1280 px (estados nuevos de la fase 2). */
const viewsSizes = [
  [390, 844],
  [1024, 768],
] as const;

const pageSizes = [
  [768, 1024],
  [1280, 720],
  [1440, 900],
] as const;

/** La parte B muestra la cola en casi todos sus estados: se excluye solo la regla de A-01. */
const verify = (page: Page, file: string) => verifyState(page, file, { disableRules: [A01_ROW_NAME] });

/** Espera a que la vista quede quieta: sin peticiones en curso y con las fuentes cargadas. */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

// Leaflet usa Date para fundir las teselas de ContextPanel durante 200 ms. Con el reloj fijo
// quedan cargadas, pero transparentes. Avanzar solo el fundido conserva el segundo de la captura.
async function detailMapReady(page: Page) {
  const tiles = page.locator('.leaflet-container .leaflet-tile');
  await expect(tiles.first()).toBeVisible();
  await expect(page.locator('.leaflet-tile:not(.leaflet-tile-loaded)')).toHaveCount(0);
  await page.clock.setFixedTime(new Date(Date.parse(now) + 250));
  await expect
    .poll(() =>
      tiles.evaluateAll(
        (images) => images.length > 0 && images.every((image) => getComputedStyle(image).opacity === '1'),
      ),
    )
    .toBe(true);
}

test.beforeAll(async ({}, worker) => {
  const port = firstPort + worker.parallelIndex;
  root = `http://127.0.0.1:${port}`;
  ({ stop } = await startWeb(path.join(import.meta.dirname, '..', 'dist'), port, 'http://127.0.0.1:1'));
  await mkdir(shots, { recursive: true });
});
let stop: () => Promise<void>;
test.afterAll(async () => {
  await stop?.();
});

test('R37 (#25): la carpeta de capturas coincide con la matriz', async () => {
  const expected = matrix();
  expect(expected).toHaveLength(164);
  const present = (await readdir(shots)).filter((name) => name.endsWith('.png')).sort();
  expect(present).toEqual(expected.sort());
});

for (const theme of themes) {
  test(`R37 (#25): parte B, Monitoreo sin incidencia abierta, detalle a 1280 y panel «Vistas» ${theme}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
    await fixture(page, theme);

    for (const [width, height] of summarySizes) {
      await page.setViewportSize({ width, height });
      await page.goto(`${root}/`);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.getByRole('link', { name: id })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Incidencias por hora' }).locator('canvas').first()).toBeVisible();
      await settle(page);
      await verify(page, `monitoreo-resumen-${width}x${height}-${theme}`);
    }

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${root}/incidents/${id}`);
    await expect(page.locator('#detTitle')).toHaveText('Envío detenido');
    await expect(page.locator('.uplot canvas').first()).toBeVisible();
    await settle(page);
    await detailMapReady(page);
    await verify(page, `monitoreo-detalle-1280x720-${theme}`);

    for (const [width, height] of viewsSizes) {
      await page.setViewportSize({ width, height });
      await page.goto(`${root}/`);
      await page.getByRole('button', { name: 'Vistas' }).click();
      await expect(page.getByRole('navigation', { name: 'Vistas' })).toBeVisible();
      await settle(page);
      await verify(page, `vistas-abierto-${width}x${height}-${theme}`);
    }
  });
}

for (const [width, height] of matrixSizes) {
  for (const theme of themes) {
    test(`R37 (#25): parte B, Monitoreo con detalle e Histórico a ${width} ${theme}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
      await fixture(page, theme);

      await page.goto(`${root}/incidents/${id}`);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator('#detTitle')).toHaveText('Envío detenido');
      await expect(page.locator('.uplot canvas').first()).toBeVisible();
      await settle(page);
      if (width > 480) await detailMapReady(page);
      await verify(page, `monitoreo-detalle-${width}x${height}-${theme}`);

      await page.goto(`${root}/history`);
      await expect(page.getByRole('link', { name: id })).toBeVisible();
      await settle(page);
      await verify(page, `historico-${width}x${height}-${theme}`);
    });
  }
}

for (const [width, height] of phoneSizes) {
  for (const theme of themes) {
    test(`R37 (#25): parte B, Guardia móvil y detalle sin ubicación a ${width} ${theme}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
      await fixture(page, theme);
      const guard = page.getByRole('navigation', { name: 'Guardia móvil' });

      await page.goto(`${root}/`);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.getByRole('heading', { name: 'Alertas' })).toBeVisible();
      await expect(page.getByText('1 crítica sin atender')).toBeVisible();
      await settle(page);
      await verify(page, `guardia-alertas-${width}x${height}-${theme}`);

      await guard.getByRole('link', { name: 'Mapa' }).click();
      await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
      await settle(page);
      await verify(page, `guardia-mapa-${width}x${height}-${theme}`);

      await guard.getByRole('link', { name: 'Histórico' }).click();
      await expect(page.getByRole('link', { name: id })).toBeVisible();
      await settle(page);
      await verify(page, `guardia-historico-${width}x${height}-${theme}`);

      await guard.getByRole('link', { name: 'Turno' }).click();
      await expect(page.locator('dl.shift')).toBeVisible();
      await settle(page);
      await verify(page, `guardia-turno-${width}x${height}-${theme}`);

      const located = rows.find((row) => row.alertId === null && !row.simulation);
      if (located === undefined) throw new Error('la fixture necesita una incidencia sin ubicación');
      await page.goto(`${root}/incidents/${located.id}`);
      await expect(page.getByText('Sin datos de ubicación')).toBeVisible();
      await settle(page);
      await verify(page, `detalle-sin-ubicacion-${width}x${height}-${theme}`);
    });
  }
}

for (const [width, height] of closeSizes) {
  for (const theme of themes) {
    test(`R37 (#25): parte B, cierre guiado a ${width} ${theme}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
      const data = await fixture(page, theme);
      data.identify('admin');

      await page.goto(`${root}/incidents/${id}`);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.getByRole('button', { name: /Resolver incidencia/ }).click();
      const dialog = page.getByRole('dialog', { name: 'Resolver incidencia' });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText('Verificar la última ubicación')).toBeVisible();
      await settle(page);
      await verify(page, `cierre-guiado-${width}-${theme}`);
    });
  }
}

/** Datos abreviados de la enmienda 1. La fila con mapa y lecturas solo aparece en la segunda página. */
async function pagedQueue(page: Page, theme: (typeof themes)[number], lastPage: 2 | 3) {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
  await fixture(page, theme);
  const items = rows.filter((row) => !row.simulation);
  const otherPage = (prefix: string) => items.map((row) => ({ ...row, id: prefix + row.id.slice(1) }));
  await page.route(
    (url) => url.pathname === '/api/dashboard/incidents' && url.searchParams.get('limit') === '25',
    (route) => {
      const cursor = new URL(route.request().url()).searchParams.get('cursor');
      if (cursor === null) return route.fulfill({ json: { items: otherPage('a'), nextCursor: 'segunda' } });
      if (cursor === 'segunda')
        return route.fulfill({ json: { items, nextCursor: lastPage === 3 ? 'tercera' : null } });
      if (cursor === 'tercera' && lastPage === 3)
        return route.fulfill({ json: { items: otherPage('b'), nextCursor: null } });
      return route.fulfill({ status: 400, json: { error: 'invalid_cursor' } });
    },
  );
}

async function secondPage(page: Page, route: string) {
  await page.goto(root + route);
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.locator('.q-foot [role="status"]')).toHaveText(/^Página 2 ·/);
  await expect(page.getByRole('link', { name: id })).toBeVisible();
  const pages = page.getByRole('navigation', { name: 'Páginas de la cola' });
  await expect(pages.getByRole('button', { name: 'Anterior' })).toBeEnabled();
  await settle(page);
  return pages;
}

const guardHistory = '/?guard=historico&status=';

for (const theme of themes) {
  test(`R37 (#25): parte B, página 2 de Monitoreo ${theme}`, async ({ page }) => {
    test.setTimeout(90_000);
    await pagedQueue(page, theme, 3);
    for (const [width, height] of pageSizes) {
      await page.setViewportSize({ width, height });
      const pages = await secondPage(page, '/');
      await expect(pages.getByRole('button', { name: 'Siguiente' })).toBeEnabled();
      await expect(page.locator('.q-head')).toBeVisible({ visible: width >= 1280 });
      const chart = page.getByRole('region', { name: 'Incidencias por hora' });
      await expect(chart.locator('[data-drawn-theme]')).toHaveAttribute('data-drawn-theme', theme);
      await expect(chart.locator('canvas')).toBeVisible();
      await expect(page.getByText('Cargando KPIs…')).toHaveCount(0);
      await verify(page, `monitoreo-pagina-2-${width}x${height}-${theme}`);
      // La captura de página completa puede cambiar temporalmente el viewport. Si la cola se
      // desmontó al pasar por el ancho de Guardia, la página 2 ya no está en pantalla.
      await expect(page.locator('.q-foot [role="status"]')).toHaveText(/^Página 2 ·/);
    }
  });

  test(`R37 (#25): parte B, página 2 de Histórico con detalle y Guardia ${theme}`, async ({ page }) => {
    test.setTimeout(90_000);
    await pagedQueue(page, theme, 2);
    await page.setViewportSize({ width: 1440, height: 900 });
    const pages = await secondPage(page, '/history');
    const row = page.getByRole('link', { name: id });
    await row.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Histórico' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Filtrar por estado' })).toBeVisible();
    await expect(row).toHaveAttribute('aria-current', 'page');
    await expect(pages.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    await expect(page.locator('.uplot canvas').first()).toBeVisible();
    await settle(page);
    await detailMapReady(page);
    await verify(page, `historico-detalle-pagina-2-1440x900-${theme}`);

    for (const [width, height] of phoneSizes) {
      await page.setViewportSize({ width, height });
      const nav = await secondPage(page, guardHistory);
      const status = await page.locator('.q-foot [role="status"]').boundingBox();
      expect((await nav.boundingBox())!.y).toBeGreaterThanOrEqual(status!.y + status!.height - 1);
      await verify(page, `guardia-historico-pagina-2-${width}x${height}-${theme}`);
    }
  });

  test(`R33 (#25): página 2 sin recortes a 320 px en Monitoreo e Histórico ${theme}`, async ({ page }) => {
    await pagedQueue(page, theme, 3);
    // A ≤480 px Guardia sustituye Monitoreo. En escritorio probamos la cola a 320 px de ancho
    // y en móvil el documento real de Guardia · Histórico a 320 px de ventana.
    for (const route of ['/', '/history', guardHistory]) {
      const mobile = route === guardHistory;
      await page.setViewportSize({ width: mobile ? 320 : 768, height: 640 });
      await secondPage(page, route);
      const queue = page.locator('.col-queue');
      if (!mobile) await queue.evaluate((el) => (el.style.width = '320px'));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      const clipped = await queue.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return [...el.querySelectorAll<HTMLElement>('.q-rows, .q-row, .q-foot, .q-foot *')]
          .filter((part) => {
            const rect = part.getBoundingClientRect();
            return (
              rect.width > 0 &&
              (part.scrollWidth > part.clientWidth + 1 || rect.left < box.left - 1 || rect.right > box.right + 1)
            );
          })
          .map((part) => part.outerHTML.slice(0, 100));
      });
      expect(clipped, route).toEqual([]);
    }
  });
}
