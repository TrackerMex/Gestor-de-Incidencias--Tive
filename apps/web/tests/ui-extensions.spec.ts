import { expect, test, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { startWeb } from './helpers/servers.ts';
import type { IncidentSummary } from '@/lib/types.ts';

const port = 57241;
const root = `http://127.0.0.1:${port}`;
const dir = path.dirname(fileURLToPath(import.meta.url));
const fixed = new Date('2026-12-08T15:59:49.000Z');
const operator = { id: 'aaaa9999-aaaa-4999-8999-aaaaaaaa9999', email: 'guardia@example.test', role: 'monitorista' };
const criticalId = '11112222-1111-4111-8111-111122223333';

function fixture(id: string, fields: Partial<IncidentSummary> = {}): IncidentSummary {
  return {
    id,
    status: 'open',
    openedAt: '2026-12-08T15:41:07Z',
    closedAt: null,
    alertType: 'Temperatura fuera de rango',
    deviceId: 'TIVE-PRUEBA-0142',
    shipmentId: 'ENV-0142',
    alertId: 'A-7F21',
    severity: 'critica',
    protocolSteps: [
      'Verificar la lectura del sensor y el rango autorizado',
      'Contactar al responsable del envío',
      'Registrar las acciones tomadas',
    ],
    responseTargetMinutes: 5,
    catalogPending: false,
    simulation: false,
    ...fields,
  };
}

async function stub(page: Page, { auth = false, theme = 'dark' }: { auth?: boolean; theme?: 'light' | 'dark' } = {}) {
  let signedIn = auth;
  let writes = 0;
  const rows = [
    fixture(criticalId),
    fixture('22223333-2222-4222-8222-222233334444', {
      alertId: 'A-7F22',
      deviceId: 'TIVE-PRUEBA-0388',
      alertType: 'Impacto detectado',
      openedAt: '2026-12-08T15:48:00Z',
    }),
    fixture('33334444-3333-4333-8333-333344445555', {
      alertId: 'A-7F23',
      status: 'in_progress',
      deviceId: 'TIVE-PRUEBA-0217',
      alertType: 'Luz detectada',
      openedAt: '2026-12-08T15:50:00Z',
    }),
    fixture('44445555-4444-4444-8444-444455556666', {
      alertId: 'A-7F24',
      deviceId: 'TIVE-PRUEBA-0095',
      severity: 'relevante',
      alertType: 'Salida de geocerca',
      openedAt: '2026-12-08T15:52:00Z',
    }),
    fixture('55556666-5555-4555-8555-555566667777', {
      alertId: 'A-7F25',
      deviceId: 'TIVE-PRUEBA-0451',
      severity: 'ordinaria',
      alertType: 'Batería baja',
      closedAt: '2026-12-08T15:58:10Z',
    }),
    fixture('66667777-6666-4666-8666-666677778888', {
      alertId: 'A-7F26',
      status: 'resolved',
      deviceId: 'TIVE-PRUEBA-HIST',
      alertType: 'Histórico de prueba',
    }),
    fixture('77778888-7777-4777-8777-777788889999', {
      alertId: 'A-7F27',
      simulation: true,
      alertType: 'Ejemplo de datos de alerta',
      openedAt: '2026-12-08T15:59:01Z',
    }),
  ];
  await page.clock.setFixedTime(fixed);
  await page.addInitScript((selectedTheme) => {
    localStorage.setItem('tive.theme', selectedTheme);
    class TestEventSource extends EventTarget {
      static current: TestEventSource;
      constructor() {
        super();
        TestEventSource.current = this;
        queueMicrotask(() => this.dispatchEvent(new MessageEvent('ready', { data: '{}' })));
      }
      close() {}
      static signal(name: string) {
        TestEventSource.current.dispatchEvent(new MessageEvent(name, { data: '{}' }));
      }
    }
    Object.defineProperty(window, 'EventSource', { value: TestEventSource });
    Object.defineProperty(window, 'extensionSignal', { value: (name: string) => TestEventSource.signal(name) });
  }, theme);
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#dbe2d8"/><path d="M0 180L90 52l120 48 46-25M0 45l130 112 126 38M29 0l169 256" fill="none" stroke="#fff" stroke-width="5"/><path d="M0 206q112-48 256 4" fill="none" stroke="#a6c4d6" stroke-width="7"/></svg>',
    }),
  );
  const paths: string[] = [];
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    paths.push(p);
    const send = (json: unknown, status = 200) => route.fulfill({ json, status });
    if (p === '/api/auth/me') return signedIn ? send(operator) : send({ error: 'unauthorized' }, 401);
    if (p === '/api/auth/logout') {
      signedIn = false;
      return route.fulfill({ status: 204 });
    }
    if (p === '/api/alert-catalog') return send([]);
    if (p === '/api/dashboard/webhook-status')
      return send({
        status: 'online',
        ageSeconds: 5,
        lastWebhookAt: '2026-12-08T15:59:44Z',
        evaluatedAt: fixed.toISOString(),
        silenceThresholdSeconds: 300,
      });
    if (p === '/api/dashboard/incident-arrivals') return send({ items: [], nextCursor: '0', hasMore: false });
    if (p === '/api/dashboard/kpis') {
      const active = rows.filter((row) => row.status !== 'resolved' && !row.simulation);
      const unattended = active.filter((row) => row.status === 'open' && row.severity === 'critica');
      return send({
        openCount: active.length,
        criticalCount: active.filter((row) => row.severity === 'critica').length,
        criticalUnattendedCount: unattended.length,
        relevantCount: 1,
        ordinaryCount: 1,
        resolvedInShiftCount: 1,
        oldestUnattended:
          unattended.length === 0
            ? null
            : {
                id: unattended[0]?.id,
                openedAt: unattended[0]?.openedAt,
                elapsedMinutes: 18,
                targetMinutes: 5,
                overTarget: true,
              },
      });
    }
    if (p === '/api/dashboard/incidents') {
      const status = url.searchParams.get('status');
      const simulation = url.searchParams.get('view') === 'simulations';
      const q = url.searchParams.get('q');
      return send({
        items: rows.filter(
          (row) =>
            (!status || row.status === status) && row.simulation === simulation && (!q || row.deviceId.includes(q)),
        ),
        nextCursor: null,
      });
    }
    const item = rows.find((row) => p.includes(row.id));
    if (!item) return send({ error: 'not_found' }, 404);
    if (p.endsWith('/telemetry')) {
      const index = rows.indexOf(item);
      return send({
        from: '2026-12-08T12:00:00Z',
        to: fixed.toISOString(),
        points: [],
        truncated: false,
        location: {
          latitude: 19.12 + index * 0.18,
          longitude: -99.53 + index * 0.32,
          entryTime: fixed.toISOString(),
          address: ['Tepeji del Río, Hgo.', 'Orizaba, Ver.', 'Toluca, Edo. Méx.'][index] ?? 'Ubicación de prueba',
        },
      });
    }
    if (p.endsWith('/operations'))
      return send({
        incident: { id: item.id, status: item.status },
        attendedBy: null,
        sync: null,
        events: [],
        nextCursor: null,
      });
    if (p.endsWith('/attend') || p.endsWith('/resolve')) {
      if (!signedIn) return send({ error: 'unauthorized' }, 401);
      writes += 1;
      item.status = p.endsWith('/attend') ? 'in_progress' : 'resolved';
      return send(
        { operationId: 'operacion-fixture', incidentId: item.id, status: item.status, syncStatus: 'pending' },
        202,
      );
    }
    return send({
      ...item,
      alerts: [
        { alertType: item.alertType, isClosed: false, occurredAt: item.openedAt },
        ...(item.closedAt ? [{ alertType: item.alertType, isClosed: true, occurredAt: item.closedAt }] : []),
      ],
    });
  });
  return { paths, writes: () => writes };
}

async function audit(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter(({ impact }) => impact === 'serious' || impact === 'critical')
      .map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
  ).toEqual([]);
}

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  const leaf = page.locator('.leaflet-tile').first();
  if ((await leaf.count()) > 0) await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
  // Leaflet interpola la opacidad usando Date. El reloj fijo no debe dejar
  // transparentes las teselas locales que ya terminaron de cargarse.
  await page.screenshot({
    path: path.join(dir, 'screenshots', name + '.png'),
    animations: 'disabled',
    caret: 'hide',
    style: '.leaflet-tile-loaded { opacity: 1 !important; }',
  });
}

let stop: (() => Promise<void>) | undefined;
test.beforeAll(async () => {
  ({ stop } = await startWeb(path.join(dir, '..', 'dist'), port, 'http://127.0.0.1:1'));
});
test.afterAll(async () => {
  await stop?.();
});

for (const theme of ['dark', 'light'] as const) {
  const suffix = theme === 'dark' ? 'oscuro' : 'claro';
  test(`R1 R5 R6 R14 R15 R16: muro público ${suffix}`, async ({ page }) => {
    const data = await stub(page, { theme });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(root);
    await page.getByRole('navigation', { name: 'Vistas' }).first().getByRole('link', { name: 'Modo muro' }).click();
    await expect(page).toHaveURL(/\/muro$/);
    await expect(page.getByRole('heading', { name: 'Centro de monitoreo' })).toBeVisible();
    await expect(page.getByText('09:59:49')).toBeVisible();
    await expect(page.getByText('Simulación ·')).toBeVisible();
    await expect(page.getByRole('link', { name: 'OpenStreetMap contributors' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Modo muro/ })).toHaveCount(0);
    const reads = data.paths.filter((p) => p === '/api/dashboard/kpis').length;
    const audioReads = () => data.paths.filter((p) => p === '/api/dashboard/incident-arrivals').length;
    const baseline = audioReads();
    await page.evaluate(() =>
      (window as unknown as { extensionSignal: (kind: string) => void }).extensionSignal('invalidate'),
    );
    await expect.poll(() => data.paths.filter((p) => p === '/api/dashboard/kpis').length).toBeGreaterThan(reads);
    await page.keyboard.press('j');
    await page.keyboard.press('c');
    await expect(page).toHaveURL(/\/muro$/);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(1080);
    await audit(page);
    expect(audioReads()).toBe(baseline);
    await shot(page, `muro-${suffix}`);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Cola de atención' })).toBeVisible();
    await expect.poll(audioReads).toBeGreaterThan(baseline);
  });

  test(`R7 R8 R10 R14 R15 R16: cierre guiado ${suffix}`, async ({ page }) => {
    const data = await stub(page, { auth: true, theme });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${root}/incidents/${criticalId}`);
    const button = page.getByRole('button', { name: 'Resolver incidencia' });
    await button.focus();
    await page.keyboard.press('c');
    const dialog = page.getByRole('dialog', { name: 'Resolver incidencia' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading')).toBeFocused();
    for (const key of ['Tab', 'Shift+Tab']) {
      await page.keyboard.press(key);
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('j');
    await expect(page).toHaveURL(`${root}/incidents/${criticalId}`);
    await expect(dialog.getByRole('radio', { name: /Resuelta con el responsable/ })).toBeChecked();
    await dialog.getByRole('checkbox').nth(0).check();
    await dialog.getByRole('checkbox').nth(1).check();
    await expect(dialog.getByText('Queda un paso pendiente.', { exact: false })).toBeVisible();
    await dialog.getByLabel(/Notas de cierre/).fill('Lectura verificada. Se informó al responsable del envío.');
    await audit(page);
    await shot(page, `cierre-guiado-${suffix}`);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(button).toBeFocused();
    expect(data.writes()).toBe(0);
    await page.setViewportSize({ width: 360, height: 800 });
    await button.click();
    await expect(dialog).toBeVisible();
    await audit(page);
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialog).toHaveCount(0);
    await button.click();
    await dialog.getByLabel(/Notas de cierre/).fill('Cierre local de prueba.');
    await dialog.getByRole('button', { name: 'Confirmar resolución' }).click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(data.writes).toBe(1);
  });

  test(`R11 R12 R13 R14 R15 R16: Guardia ${suffix}`, async ({ page }) => {
    await stub(page, { auth: true, theme });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(root);
    await expect(page.getByRole('heading', { name: 'Guardia', exact: true })).toBeVisible();
    await expect(page.getByText('2 críticas sin atender')).toBeVisible();
    const attend = page.getByRole('button', { name: 'Atender', exact: true }).first();
    expect((await attend.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await audit(page);
    await shot(page, `guardia-${suffix}`);
    const nav = page.getByRole('navigation', { name: 'Guardia móvil' });
    await nav.getByRole('link', { name: 'Mapa' }).click();
    await expect(page.getByRole('region', { name: 'Mapa de alertas abiertas' })).toBeVisible();
    await nav.getByRole('link', { name: 'Histórico' }).click();
    await expect(page).toHaveURL(/status=resolved/);
    await expect(page.getByRole('link', { name: '66667777-6666-4666-8666-666677778888' })).toBeVisible();
    await page.getByRole('link', { name: '66667777-6666-4666-8666-666677778888' }).click();
    await page.getByRole('button', { name: 'Volver al listado' }).click();
    await expect(nav.getByRole('link', { name: 'Histórico' })).toHaveAttribute('aria-current', 'page');
    await nav.getByRole('link', { name: 'Turno' }).click();
    await expect(page.getByText('Desde las 00:00 · Hora de México')).toBeVisible();
    await page.goBack();
    await expect(nav.getByRole('link', { name: 'Histórico' })).toHaveAttribute('aria-current', 'page');
    await nav.getByRole('link', { name: 'Alertas' }).click();
    await attend.click();
    await expect(page.getByText('1 crítica sin atender')).toBeVisible();
    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page.getByRole('button', { name: 'Atender', exact: true })).toHaveCount(0);
    await page.setViewportSize({ width: 481, height: 844 });
    await expect(page.getByRole('heading', { name: 'Cola de atención' })).toBeVisible();
  });
}
