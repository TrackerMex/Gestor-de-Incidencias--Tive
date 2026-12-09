import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { startWeb } from './helpers/servers.ts';
import type { AnalyticsSummary } from '@/lib/api.ts';
import type { IncidentSummary } from '@/lib/types.ts';

const firstPort = 57306;
let root: string;
const shots = path.join(import.meta.dirname, 'screenshots/ui-redesign');
const now = '2026-12-08T15:59:49Z';
const opened = '2026-12-08T15:41:07Z';
const id = '11112222-1111-4111-8111-111122223333';
const deviceId = 'TIVE-PRUEBA-OMNISOURCE-0142';
const admin = { id: '11112222-1111-4111-8111-111122229999', email: 'guardia-admin@example.test', role: 'admin' };
const rows: IncidentSummary[] = [
  {
    id,
    status: 'open',
    openedAt: opened,
    closedAt: null,
    alertType: 'ShipmentStopped',
    deviceId,
    shipmentId: 'ENV-DE-PRUEBA-0142',
    alertId: 'AL-DE-PRUEBA-0142',
    severity: 'critica',
    protocolSteps: [],
    responseTargetMinutes: 5,
    catalogPending: false,
    simulation: false,
  },
  {
    id: '22223333-2222-4222-8222-222233334444',
    status: 'in_progress',
    openedAt: '2026-12-08T15:48:00Z',
    closedAt: null,
    alertType: 'ShipmentArriveDepart',
    deviceId: 'GPS-DE-PRUEBA-02',
    shipmentId: null,
    alertId: null,
    severity: 'relevante',
    protocolSteps: [],
    responseTargetMinutes: 10,
    catalogPending: false,
    simulation: false,
  },
  {
    id: '33334444-3333-4333-8333-333344445555',
    status: 'open',
    openedAt: '2026-12-08T15:52:00Z',
    closedAt: null,
    alertType: 'Light',
    deviceId: 'GPS-DE-PRUEBA-03',
    shipmentId: null,
    alertId: null,
    severity: 'ordinaria',
    protocolSteps: [],
    responseTargetMinutes: 15,
    catalogPending: false,
    simulation: true,
  },
];
const repeated = { deviceId, alertType: 'ShipmentStopped', count: 6, lastOpenedAt: opened };
const analytics: AnalyticsSummary = {
  period: '7d',
  from: '2026-12-02T06:00:00Z',
  to: now,
  totalIncidents: 12,
  monitoredDeviceCount: 31,
  devicesWithIncidentsCount: 8,
  devicesWithoutIncidentsCount: 23,
  meanAttentionMinutes: 4,
  attentionRateWithinTarget: 75,
  repeatDeviceCount: 1,
  byType: [
    { alertType: 'ShipmentStopped', label: 'Envío detenido', count: 6 },
    { alertType: 'ShipmentArriveDepart', label: 'Llegada o salida del envío', count: 4 },
    { alertType: 'Light', label: 'Exposición a luz', count: 2 },
  ],
  bySeverity: { critica: 6, relevante: 4, ordinaria: 2 },
  hourly: [0, 0, 1, 3, 1, 2, 4, 1, 0].map((count, i) => ({
    hour: `2026-12-08T${10 + i}:00:00Z`,
    label: `${String(4 + i).padStart(2, '0')}:00`,
    count,
  })),
  topDevices: [repeated, { deviceId: 'GPS-DE-PRUEBA-02', alertType: null, count: 2, lastOpenedAt: opened }],
  repeatDevices: [repeated],
};

async function fixture(page: Page, theme: 'dark' | 'light') {
  let user: 'admin' | 'monitorista' | null = null;
  let summaryReads = 0;
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript((initialTheme) => {
    localStorage.setItem('tive.theme', initialTheme);
    // Congelar los segunderos visibles sin detener los frames de Leaflet y uPlot.
    const browser: Window = window;
    const liveInterval = browser.setInterval.bind(browser);
    browser.setInterval = (handler, delay, ...args) => (delay === 1000 ? 0 : liveInterval(handler, delay, ...args));
    class FixtureStream extends EventTarget {
      constructor() {
        super();
        queueMicrotask(() => this.dispatchEvent(new MessageEvent('ready', { data: '{}' })));
        Object.defineProperty(window, 'redesignEvent', {
          configurable: true,
          value: (kind: string) => this.dispatchEvent(new MessageEvent(kind, { data: '{}' })),
        });
      }
      close() {}
    }
    Object.defineProperty(window, 'EventSource', { value: FixtureStream });
  }, theme);
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#dce5d8"/><path d="M0 186L65 102 155 122 256 32M20 0l55 85 92 148 89 23M0 67l91 92 165 53" fill="none" stroke="white" stroke-width="5"/><path d="M0 212q114-52 256 6" fill="none" stroke="#a5c2cc" stroke-width="7"/></svg>',
    }),
  );
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const send = (json: unknown, status = 200) => route.fulfill({ json, status });
    switch (url.pathname) {
      case '/api/auth/me':
        return user === null ? send({ error: 'unauthorized' }, 401) : send({ ...admin, role: user });
      case '/api/auth/login':
        return send({ error: 'invalid_credentials' }, 401);
      case '/api/auth/users':
        return user === 'admin' ? send([admin, { email: 'guardia@example.test', role: 'monitorista' }]) : send({}, 403);
      case '/api/dashboard/webhook-status':
        return send({
          status: 'online',
          ageSeconds: 5,
          lastWebhookAt: '2026-12-08T15:59:44Z',
          evaluatedAt: now,
          silenceThresholdSeconds: 300,
        });
      case '/api/dashboard/incident-arrivals':
        return send({ items: [], nextCursor: '0', hasMore: false });
      case '/api/dashboard/kpis':
        summaryReads += 1;
        return send({
          openCount: 2,
          criticalCount: 1,
          criticalUnattendedCount: 1,
          relevantCount: 1,
          ordinaryCount: 0,
          resolvedInShiftCount: 2,
          oldestUnattended: { id, openedAt: opened, elapsedMinutes: 18, targetMinutes: 5, overTarget: true },
        });
      case '/api/dashboard/incidents':
        return send({
          items: rows.filter((row) => (url.searchParams.get('view') === 'simulations') === row.simulation),
          nextCursor: null,
        });
      case '/api/analytics':
        return send(analytics);
      case '/api/admin/audit-log':
        return send({
          items: [
            {
              id: 'evento-de-prueba-1',
              occurredAt: opened,
              actor: admin,
              incidentId: id,
              action: { code: 'resolved', label: 'Resolución de incidencia' },
              detail: { outcome: 'resolved_with_contact' },
            },
            {
              id: 'evento-de-prueba-2',
              occurredAt: now,
              actor: admin,
              incidentId: null,
              action: { code: 'export', label: 'Exportación a Excel' },
              detail: { rowCount: 12 },
            },
          ],
          nextCursor: 'pagina-de-prueba',
        });
      case '/api/alert-catalog':
        return send([
          {
            alertType: 'ShipmentStopped',
            label: 'Envío detenido',
            severity: 'critica',
            protocolSteps: ['Verificar la última ubicación', 'Contactar al responsable'],
            responseTargetMinutes: 5,
            isDefaultPending: false,
          },
          {
            alertType: 'ShipmentArriveDepart',
            label: 'Llegada o salida del envío',
            severity: 'relevante',
            protocolSteps: ['Revisar el destino del envío'],
            responseTargetMinutes: 10,
            isDefaultPending: true,
          },
          {
            alertType: 'Light',
            label: 'Exposición a luz',
            severity: 'ordinaria',
            protocolSteps: [],
            responseTargetMinutes: 15,
            isDefaultPending: false,
          },
        ]);
      case '/api/reconciliation/status':
        return send({
          running: false,
          lastRun: {
            runId: 'ronda-de-prueba',
            reason: 'manual',
            status: 'partial',
            startedAt: opened,
            finishedAt: now,
            shipmentsProcessed: 7,
            shipmentsFailed: 1,
            readingsRecovered: 42,
            alertsRecovered: 3,
            incidentsAffected: 2,
            parkedShipments: ['ENV-DE-PRUEBA-09'],
            errors: [{ shipmentId: 'ENV-DE-PRUEBA-09', code: 'tive_unavailable' }],
            discrepancies: [],
          },
        });
    }
    const item = rows.find((row) => url.pathname.includes(row.id));
    if (item === undefined) return send({ error: 'not_found' }, 404);
    if (url.pathname.endsWith('/telemetry'))
      return send({
        from: opened,
        to: now,
        points: [],
        truncated: false,
        location: item.alertId === null ? null : { latitude: 19.5, longitude: -99.1, address: null, entryTime: opened },
      });
    return send({ ...item, alerts: [{ alertType: item.alertType, isClosed: false, occurredAt: item.openedAt }] });
  });
  return {
    identify: (role: 'admin' | 'monitorista' | null) => {
      user = role;
    },
    summaryReads: () => summaryReads,
  };
}

async function verify(page: Page, file: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    file,
  ).toBeLessThanOrEqual(1);
  const violations = (await new AxeBuilder({ page }).analyze()).violations.filter(
    ({ impact }) => impact === 'serious' || impact === 'critical',
  );
  expect(
    violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
    file,
  ).toEqual([]);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: path.join(shots, `${file}.png`),
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
  });
}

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
      await expect(page.getByRole('cell', { name: /ShipmentArriveDepart/ })).toBeVisible();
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
