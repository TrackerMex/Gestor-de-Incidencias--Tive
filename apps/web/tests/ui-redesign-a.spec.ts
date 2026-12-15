import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { startWeb } from './helpers/servers.ts';
import { deviceId, fixture, shots, verify } from './helpers/visual/fixture.ts';

const firstPort = 57306;
let root: string;

let stop: () => Promise<void>;
test.beforeAll(async ({}, worker) => {
  const port = firstPort + worker.parallelIndex;
  root = `http://127.0.0.1:${port}`;
  ({ stop } = await startWeb(
    process.env.UI_REDESIGN_A_DIST ?? path.join(import.meta.dirname, '..', 'dist'),
    port,
    'http://127.0.0.1:1',
  ));
  await mkdir(shots, { recursive: true });
});
test.afterAll(async () => {
  await stop?.();
});

for (const [width, height] of [
  [360, 800],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
] as const) {
  for (const theme of ['dark', 'light'] as const) {
    test(`R1 R2 R5–R8 R10 R11 R13: matriz ${width} ${theme}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
      const data = await fixture(page, theme);
      const evidence = (view: string) => verify(page, `${view}-${width}x${height}-${theme}`);

      await page.goto(`${root}/analytics`);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.getByRole('list', { name: 'KPIs' }).getByRole('listitem')).toHaveCount(7);
      await expect(page.getByText('Sin incidencias: 23', { exact: true })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Top 10' }).getByRole('cell', { name: deviceId })).toBeVisible();
      await expect(page.locator('.uplot canvas')).toBeVisible();
      if (width < 768) {
        const menu = page.getByText('Vistas', { exact: true });
        await menu.focus();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('link', { name: 'Modo muro' }).first()).toBeVisible();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('button', { name: '7 días' })).toHaveCSS('min-height', '44px');
      }
      await evidence('analitica');

      data.identify('admin');
      await page.goto(`${root}/admin`);
      await expect(page.getByText('Usuarios: 2')).toBeVisible();
      await evidence('admin-usuarios');
      const sections = page.getByRole('navigation', { name: 'Secciones de administración' });
      await sections.getByRole('link', { name: /Catálogo de severidad/ }).click();
      await expect(page.getByRole('cell', { name: /Llegada o salida del envío/ })).toBeVisible();
      await evidence('admin-catalogo');
      await sections.getByRole('link', { name: /Auditoría/ }).click();
      await expect(page.getByRole('cell', { name: 'Resolución de incidencia' })).toBeVisible();
      await evidence('admin-auditoria');
      await sections.getByRole('link', { name: /Conciliación con Tive/ }).click();
      await expect(page.getByText('42 lecturas · 3 alertas · 2 incidencias')).toBeVisible();
      await evidence('admin-conciliacion');

      data.identify(null);
      await page.goto(`${root}/login`);
      await expect(page.getByRole('form', { name: 'Iniciar sesión' })).toBeVisible();
      await evidence('login');

      await page.goto(`${root}/muro`);
      await expect(page.locator('.wall .kpi')).toHaveCount(5);
      await expect(page.getByText('09:59:49')).toBeVisible();
      await expect(page.getByRole('link', { name: 'OpenStreetMap contributors' })).toBeVisible();
      await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'Críticas abiertas' }).getByText(deviceId, { exact: false }),
      ).toBeVisible();
      await expect(page.getByRole('region', { name: 'Últimos eventos' }).getByText('Simulación ·')).toBeVisible();
      const reads = data.summaryReads();
      await page.evaluate(() =>
        (window as unknown as { redesignEvent: (kind: string) => void }).redesignEvent('invalidate'),
      );
      await expect.poll(data.summaryReads).toBeGreaterThan(reads);
      await expect(page.getByText('Actualizando datos', { exact: true })).toHaveCount(0);
      await expect(page.locator('.leaflet-tile-loaded').first()).toHaveCSS('opacity', '1');
      if (width === 1920)
        expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
      await evidence('muro');
    });
  }
}

test('R6 R7 R10 R11: guardias, login inválido y sesión expirada con poco alto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 440 });
  const data = await fixture(page, 'dark');
  data.identify('monitorista');
  await page.goto(`${root}/admin`);
  await expect(page.getByRole('navigation', { name: 'Secciones de administración' })).toHaveCount(0);
  data.identify(null);
  await page.goto(`${root}/login?expired=1`);
  await expect(page.getByRole('status').filter({ hasText: 'Tu sesión expiró' })).toBeVisible();
  await page.getByLabel('Correo').fill('guardia@example.test');
  await page.getByLabel('Contraseña').fill('ejemplo-invalido');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.');
  await expect(page.getByLabel('Contraseña')).toHaveAccessibleDescription('Correo o contraseña incorrectos.');
  await verify(page, 'login-invalido-expirado-390x440-dark');
});

test('R7 R10 R11: diálogo de sesión a 320 px, foco inicial y retorno con Escape', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 440 });
  const data = await fixture(page, 'light');
  data.identify('admin');
  await page.goto(`${root}/admin`);
  await expect(page.getByText('Usuarios: 2')).toBeVisible();
  await page.route('**/api/reconciliation/run', (route) =>
    route.fulfill({ json: { error: 'unauthorized' }, status: 401 }),
  );
  await page.getByRole('link', { name: /Conciliación con Tive/ }).click();
  const reconcile = page.getByRole('button', { name: 'Conciliar ahora' });
  await reconcile.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Iniciar sesión' });
  await expect(dialog.getByLabel('Correo')).toBeFocused();
  await expect(dialog.getByRole('status')).toContainText('Tu sesión expiró');
  await page.keyboard.press('Tab');
  await expect(dialog.getByLabel('Contraseña')).toBeFocused();
  await verify(page, 'login-dialogo-expirado-320x440-light');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(reconcile).toBeFocused();
});

for (const width of [390, 1440]) {
  test(`R12: estabilidad del muro con SSE y movimiento reducido a ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const data = await fixture(page, 'dark');
    await page.addInitScript(() => {
      let shift = 0;
      const sources: string[] = [];
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) {
          const item = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
          if (!item.hadRecentInput) {
            shift += item.value;
            const details = item as typeof item & {
              sources: Array<{ node: Element | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }>;
            };
            sources.push(
              `${item.value.toFixed(3)} ${details.sources
                .map(
                  ({ node, previousRect, currentRect }) =>
                    `${node?.nodeName}.${node?.getAttribute?.('class') ?? ''} ${previousRect.y}→${currentRect.y}`,
                )
                .join(' / ')}`,
            );
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
      Object.defineProperty(window, 'readRedesignShift', { value: () => ({ shift, sources }) });
    });
    const measurements: { shift: number; sources: string[] }[] = [];
    for (let repeat = 0; repeat < 3; repeat += 1) {
      await page.goto(`${root}/muro`);
      await expect(page.locator('.leaflet-tile-loaded').first()).toHaveCSS('opacity', '1');
      const marker = data.summaryReads();
      await page.evaluate(() =>
        (window as unknown as { redesignEvent: (kind: string) => void }).redesignEvent('invalidate'),
      );
      await expect.poll(data.summaryReads).toBeGreaterThan(marker);
      await expect(page.getByText('Actualizando datos', { exact: true })).toHaveCount(0);
      await expect(page.getByText('09:59:49')).toBeVisible();
      measurements.push(
        await page.evaluate(() =>
          (window as unknown as { readRedesignShift: () => { shift: number; sources: string[] } }).readRedesignShift(),
        ),
      );
    }
    expect(
      Math.max(...measurements.map(({ shift }) => shift)),
      `CLS de tres repeticiones: ${JSON.stringify(measurements)}`,
    ).toBeLessThanOrEqual(0.1);
  });
}
