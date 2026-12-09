import { test, expect, type Page, type Request } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

// #21 console-triage-fixes (TIV-21): KPI de la más antigua, refresco del detalle
// sin perder el protocolo y marca de la fila seleccionada, con API y Postgres reales.
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MINUTE = 60_000;
const iso = (t: number): string => new Date(t).toISOString();
const pathOf = (url: string): string => new URL(url).pathname;

// ─── R3: «Más antigua sin atender» en Monitoreo, Guardia y Modo muro ──────────

const KPI_API_PORT = 47261;
const KPI_WEB_PORT = 57261;
const kpiDbUrl = scratchDatabaseUrl('web-triage21-kpis');
const OLD_CRITICAL = '0a210000-0000-4000-8000-000000000001';
const NEW_CRITICAL = '0b210000-0000-4000-8000-000000000002';

test.describe('R3 (#21): las vistas muestran la antigüedad de la open más antigua', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    const now = Date.now();
    await createScratchDb(kpiDbUrl);
    if (runDbMigrate(kpiDbUrl) !== 0) throw new Error('migración fallida');
    await queryDb(
      kpiDbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
       ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 600),
       ('SHOCK', 'Golpe', 'critica', '[]', 5)`,
    );
    await seedDashboard(kpiDbUrl, {
      incidents: [
        { id: OLD_CRITICAL, status: 'open', deviceId: 'dev-old', alertId: 'AL-OLD', openedAt: iso(now - 180 * MINUTE) },
        { id: NEW_CRITICAL, status: 'open', deviceId: 'dev-new', alertId: 'AL-NEW', openedAt: iso(now - 10 * MINUTE) },
      ],
      alerts: [
        { alertId: 'AL-OLD', isClosed: false, deviceId: 'dev-old', occurredAt: iso(now - 180 * MINUTE), alertType: 'TEMP_HIGH' },
        { alertId: 'AL-NEW', isClosed: false, deviceId: 'dev-new', occurredAt: iso(now - 10 * MINUTE), alertType: 'SHOCK' },
      ],
    });
    ({ stop: stopApi } = await startApi(kpiDbUrl, KPI_API_PORT));
    ({ stop: stopWeb } = await startWeb(distDir, KPI_WEB_PORT, `http://127.0.0.1:${KPI_API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(kpiDbUrl);
  });

  test('R3 (#21): franja de Monitoreo, Modo muro y Guardia muestran unas 3 h y la meta de esa incidencia', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${KPI_WEB_PORT}/`);
    const kpi = page.locator('.kpi-card', { hasText: 'Más antigua sin atender' });
    // Tolerancia de un minuto de deriva entre la siembra y la lectura.
    await expect(kpi.locator('.kpi-valor')).toHaveText(/^3 h 0[01] m$/);
    await expect(kpi.locator('.kpi-meta')).toHaveText('meta [600 min]');

    await page.goto(`http://127.0.0.1:${KPI_WEB_PORT}/muro`);
    const wall = page.locator('.kpi', { has: page.locator('dt', { hasText: 'Más antigua sin atender' }) });
    await expect(wall.locator('dd.mono')).toHaveText(/^(179|18[01]):\d\d$/);
    await expect(wall.locator('dd.hint')).toHaveText('Meta: 600 min');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:${KPI_WEB_PORT}/`);
    await expect(page.getByRole('heading', { name: 'Guardia', exact: true })).toBeVisible();
    await expect(page.getByText('2 críticas sin atender')).toBeVisible();
    await expect(page.locator('.shift-age')).toHaveText(/^Más antigua sin atender: (179|18[01]):\d\d$/);
  });
});

// ─── R4–R8: refresco del detalle sin perder el protocolo ─────────────────────────

const API_PORT = 47262;
const WEB_PORT = 57262;
const SECRET = 'web-triage21-secret-que-supera-32-chars!!';
const dbUrl = scratchDatabaseUrl('web-triage21');
const ROOT = `http://127.0.0.1:${WEB_PORT}`;

const STEPS = ['Llamar al responsable', 'Verificar el sello', 'Avisar al cliente'];
const R5_STEPS = ['Paso uno', 'Paso dos', 'Paso tres'];

const ID = {
  r4: '1a210000-0000-4000-8000-000000000004',
  r5catalog: '1b210000-0000-4000-8000-000000000005',
  r5held: '1c210000-0000-4000-8000-000000000005',
  r6a: '1d210000-0000-4000-8000-00000000006a',
  r6b: '1e210000-0000-4000-8000-00000000006b',
  r7: '1f210000-0000-4000-8000-000000000007',
  r7telemetry: '2a210000-0000-4000-8000-000000000007',
  r7missing: '2b210000-0000-4000-8000-000000000007',
  r8: '2c210000-0000-4000-8000-000000000008',
  r9: '2d210000-0000-4000-8000-000000000009',
  r10: '2e210000-0000-4000-8000-000000000010',
} as const;
const DEVICE: Record<keyof typeof ID, string> = {
  r4: 'dev-r4',
  r5catalog: 'dev-r5c',
  r5held: 'dev-r5h',
  r6a: 'dev-r6a',
  r6b: 'dev-r6b',
  r7: 'dev-r7',
  r7telemetry: 'dev-r7t',
  r7missing: 'dev-r7m',
  r8: 'dev-r8',
  r9: 'dev-r9',
  r10: 'dev-r10',
};

/** Inserta una lectura: el `NOTIFY` de `0006_dashboard-notify.sql` emite una señal SSE. */
async function signalWithReading(device: string, temperature: number): Promise<void> {
  await queryDb(dbUrl, `INSERT INTO readings (device_id, entry_time, temperature_celsius) VALUES ($1, now(), $2)`, [device, temperature]);
}

const detailSection = (page: Page) => page.getByLabel('Detalle de la incidencia');
const protocol = (page: Page) => page.getByLabel('Protocolo', { exact: true });
const steps = (page: Page) => protocol(page).getByRole('checkbox');
const queueRow = (page: Page, id: string) => page.getByLabel('Cola de incidencias').getByRole('link', { name: id, exact: true });

async function expectMarks(page: Page, expected: boolean[]): Promise<void> {
  await expect(steps(page)).toHaveCount(expected.length);
  for (const [i, checked] of expected.entries()) {
    if (checked) await expect(steps(page).nth(i)).toBeChecked();
    else await expect(steps(page).nth(i)).not.toBeChecked();
  }
  await expect(protocol(page).locator('.duo-count')).toHaveText(`${expected.filter(Boolean).length} de ${expected.length} pasos`);
}

/**
 * Abre el detalle y espera a que terminen sus lecturas de arranque: el detalle
 * y el panel de contexto leen la incidencia al montarse y otra vez con el
 * `ready` del SSE (cuatro lecturas del detalle). Así ninguna señal de arranque
 * se confunde con la que provoca cada test.
 */
async function openDetail(page: Page, id: string, width = 1440): Promise<void> {
  const detailPath = `/api/dashboard/incidents/${id}`;
  const telemetryPath = `${detailPath}/telemetry`;
  const state = { detailReads: 0, inflight: 0, changedAt: Date.now() };
  const isDetailRead = (request: Request): boolean => [detailPath, telemetryPath].includes(pathOf(request.url()));
  page.on('request', (request) => {
    if (!isDetailRead(request)) return;
    state.inflight += 1;
    state.changedAt = Date.now();
    if (pathOf(request.url()) === detailPath) state.detailReads += 1;
  });
  const done = (request: Request): void => {
    if (!isDetailRead(request)) return;
    state.inflight -= 1;
    state.changedAt = Date.now();
  };
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  await stubTiles(page);
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${ROOT}/incidents/${id}`);
  await expect(protocol(page)).toBeVisible();
  await expect
    .poll(() => state.detailReads >= 4 && state.inflight === 0 && Date.now() - state.changedAt > 300, { timeout: 15_000 })
    .toBe(true);
}

/** Primera respuesta de la telemetría tras una señal (la del detalle o la del panel de contexto). */
const telemetryResponse = (page: Page, id: string) =>
  page.waitForResponse((response) => pathOf(response.url()) === `/api/dashboard/incidents/${id}/telemetry`, { timeout: 15_000 });

async function loginAsMonitor(page: Page): Promise<void> {
  await stubTiles(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${ROOT}/`);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByLabel('Correo').fill('mon@example.com');
  await page.getByLabel('Contraseña').fill('mon-12345678');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('mon@example.com ·')).toBeVisible();
}

test.describe('R4–R8 (#21): refresco del detalle sin perder el protocolo', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    const now = Date.now();
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const hasher = new ScryptPasswordHasher();
    await queryDb(
      dbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
       ('PROTO_A', 'Temperatura alta', 'critica', $1::jsonb, 600),
       ('PROTO_R5', 'Puerta abierta', 'relevante', $2::jsonb, 600)`,
      [JSON.stringify(STEPS), JSON.stringify(R5_STEPS)],
    );
    const keys = Object.keys(ID) as Array<keyof typeof ID>;
    await seedDashboard(dbUrl, {
      users: [{ email: 'mon@example.com', passwordHash: await hasher.hash('mon-12345678'), role: 'monitorista' }],
      incidents: keys.map((key, i) => ({
        id: ID[key],
        status: 'open' as const,
        deviceId: DEVICE[key],
        alertId: `AL-${key}`,
        openedAt: iso(now - (60 + i) * MINUTE),
      })),
      alerts: keys.map((key, i) => ({
        alertId: `AL-${key}`,
        isClosed: false,
        deviceId: DEVICE[key],
        occurredAt: iso(now - (60 + i) * MINUTE),
        alertType: key === 'r5catalog' ? 'PROTO_R5' : 'PROTO_A',
      })),
      readings: keys.map((key) => ({ deviceId: DEVICE[key], entryTime: iso(now - 30 * MINUTE), temperatureCelsius: 20 })),
    });
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, { AUTH_SESSION_SECRET: SECRET }));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('R4 (#21): una señal SSE actualiza el detalle en su sitio, sin «Cargando…» y sin mover el foco', async ({ page }) => {
    await openDetail(page, ID.r4);
    await expect(detailSection(page).getByText('Última lectura: 20 °C')).toBeVisible();
    await steps(page).nth(1).focus();
    await page.evaluate(() => {
      const detail = document.querySelector('section[aria-label="Detalle de la incidencia"]');
      const protocolSection = document.querySelector('section[aria-label="Protocolo"]');
      if (detail === null || protocolSection === null || document.activeElement === null) throw new Error('sin detalle');
      protocolSection.setAttribute('data-r4-protocol', 'same-node');
      document.activeElement.setAttribute('data-r4-focus', 'same-node');
      const w = window as unknown as { __sawLoading: boolean };
      w.__sawLoading = false;
      new MutationObserver(() => {
        if (detail.textContent?.includes('Cargando…')) w.__sawLoading = true;
      }).observe(detail, { childList: true, subtree: true, characterData: true });
    });
    await signalWithReading(DEVICE.r4, 21.5);
    await expect(detailSection(page).getByText('Última lectura: 21.5 °C')).toBeVisible({ timeout: 15_000 });
    expect(await page.evaluate(() => (window as unknown as { __sawLoading: boolean }).__sawLoading)).toBe(false);
    await expect(page.locator('section[aria-label="Protocolo"][data-r4-protocol="same-node"]')).toHaveCount(1);
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-r4-focus') ?? null)).toBe('same-node');
    await expect(steps(page).nth(1)).toBeFocused();
    // La gráfica se redibuja sin duplicar instancias de uPlot.
    await expect(page.locator('section[aria-label="Lecturas"] .uplot')).toHaveCount(1);
  });

  test('R5 (#21): si el catálogo cambia los pasos, una señal concilia las marcas por texto', async ({ page }) => {
    await openDetail(page, ID.r5catalog);
    await steps(page).nth(0).check();
    await steps(page).nth(2).check();
    await expectMarks(page, [true, false, true]);
    // El UPDATE del catálogo no emite señal; la lectura sí.
    await queryDb(dbUrl, `UPDATE alert_catalog SET protocol_steps = $1::jsonb WHERE alert_type = 'PROTO_R5'`, [
      JSON.stringify(['Paso tres', 'Paso nuevo', 'Paso uno']),
    ]);
    await signalWithReading(DEVICE.r5catalog, 22);
    await expect(protocol(page).getByText('Paso nuevo')).toBeVisible({ timeout: 15_000 });
    // «Paso tres» y «Paso uno» siguen marcados; «Paso nuevo» empieza sin marcar; «Paso dos» se retiró.
    await expectMarks(page, [true, false, true]);
    await expect(protocol(page).getByText('Paso dos')).toHaveCount(0);
    await expect(protocol(page).locator('li').nth(0)).toContainText('Paso tres');
  });

  test('R5 (#21): una marca hecha mientras la respuesta del detalle está retenida sobrevive', async ({ page }) => {
    await openDetail(page, ID.r5held);
    await steps(page).nth(0).check();
    let release: () => void = () => {};
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    // El detalle y el panel de contexto leen la incidencia con cada señal: se
    // retienen ambas lecturas para que la del detalle quede seguro en curso.
    let heldReads = 0;
    const detailRoute = (url: URL): boolean => url.pathname === `/api/dashboard/incidents/${ID.r5held}`;
    await page.route(detailRoute, async (route) => {
      heldReads += 1;
      await released;
      await route.continue();
    });
    const refreshed = telemetryResponse(page, ID.r5held);
    await signalWithReading(DEVICE.r5held, 23);
    await expect.poll(() => heldReads, { timeout: 15_000 }).toBe(2);
    await steps(page).nth(2).check();
    release();
    await page.unroute(detailRoute);
    await refreshed;
    await expect(detailSection(page).getByText('Última lectura: 23 °C')).toBeVisible();
    await expectMarks(page, [true, false, true]);
  });

  test('R6 (#21): otra incidencia empieza sin marcas y al volver a la anterior tampoco las hay', async ({ page }) => {
    await openDetail(page, ID.r6a);
    await steps(page).nth(0).check();
    await steps(page).nth(1).check();
    await expectMarks(page, [true, true, false]);
    await queueRow(page, ID.r6b).click();
    await expect(page).toHaveURL(`${ROOT}/incidents/${ID.r6b}`);
    await expect(detailSection(page).getByText(`ID ${ID.r6b}`)).toBeVisible();
    await expectMarks(page, [false, false, false]);
    await steps(page).nth(2).check();
    await queueRow(page, ID.r6a).click();
    await expect(detailSection(page).getByText(`ID ${ID.r6a}`)).toBeVisible();
    await expectMarks(page, [false, false, false]);
  });

  test('R7 (#21): si el refresco del detalle falla se conservan datos y marcas, con aviso que se retira al recuperar', async ({ page }) => {
    await openDetail(page, ID.r7);
    await steps(page).nth(1).check();
    const notice = page.getByRole('status').filter({ hasText: 'No se pudo actualizar el detalle. Se muestran los últimos datos recibidos.' });
    let failed = 0;
    const detailRoute = (url: URL): boolean => url.pathname === `/api/dashboard/incidents/${ID.r7}`;
    await page.route(detailRoute, async (route) => {
      failed += 1;
      await route.fulfill({ status: 503, json: { code: 'unavailable' } });
    });
    await signalWithReading(DEVICE.r7, 24);
    await expect(notice).toBeVisible({ timeout: 15_000 });
    expect(failed).toBeGreaterThanOrEqual(1);
    await expect(notice.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    await expect(detailSection(page).getByText(`ID ${ID.r7}`)).toBeVisible();
    await expect(detailSection(page).getByText('Última lectura: 20 °C')).toBeVisible();
    await expectMarks(page, [false, true, false]);
    // Liberada la interceptación, la siguiente señal correcta retira el aviso.
    await page.unroute(detailRoute);
    await signalWithReading(DEVICE.r7, 25);
    await expect(detailSection(page).getByText('Última lectura: 25 °C')).toBeVisible({ timeout: 15_000 });
    await expect(notice).toHaveCount(0);
    await expectMarks(page, [false, true, false]);
  });

  test('R7 (#21): un error de la telemetría también conserva lo anterior y «Reintentar» lo recupera', async ({ page }) => {
    await openDetail(page, ID.r7telemetry);
    await steps(page).nth(0).check();
    const notice = page.getByRole('status').filter({ hasText: 'No se pudo actualizar el detalle. Se muestran los últimos datos recibidos.' });
    const telemetryRoute = (url: URL): boolean => url.pathname === `/api/dashboard/incidents/${ID.r7telemetry}/telemetry`;
    await page.route(telemetryRoute, (route) => route.abort('failed'));
    await signalWithReading(DEVICE.r7telemetry, 26);
    await expect(notice).toBeVisible({ timeout: 15_000 });
    await expect(detailSection(page).getByText('Última lectura: 20 °C')).toBeVisible();
    await expectMarks(page, [true, false, false]);
    await page.unroute(telemetryRoute);
    await notice.getByRole('button', { name: 'Reintentar' }).click();
    await expect(detailSection(page).getByText('Última lectura: 26 °C')).toBeVisible({ timeout: 15_000 });
    await expect(notice).toHaveCount(0);
    await expectMarks(page, [true, false, false]);
  });

  test('R7 (#21): un 404 del detalle durante el refresco muestra «Incidencia no encontrada»', async ({ page }) => {
    await openDetail(page, ID.r7missing);
    await page.route(
      (url) => url.pathname === `/api/dashboard/incidents/${ID.r7missing}`,
      (route) => route.fulfill({ status: 404, json: { code: 'not_found' } }),
    );
    await signalWithReading(DEVICE.r7missing, 27);
    await expect(detailSection(page).getByText('Incidencia no encontrada')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('status').filter({ hasText: 'No se pudo actualizar el detalle.' })).toHaveCount(0);
  });

  test('R8 (#21): el cierre guiado recibe y envía las marcas conservadas tras una señal', async ({ page }) => {
    await loginAsMonitor(page);
    await openDetail(page, ID.r8);
    await steps(page).nth(0).check();
    await steps(page).nth(2).check();
    const refreshed = telemetryResponse(page, ID.r8);
    await signalWithReading(DEVICE.r8, 28);
    await refreshed;
    await expect(detailSection(page).getByText('Última lectura: 28 °C')).toBeVisible();
    await expectMarks(page, [true, false, true]);
    await page.getByRole('button', { name: 'Resolver incidencia' }).click();
    const dialog = page.getByRole('dialog', { name: 'Resolver incidencia' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('2 de 3 pasos')).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: STEPS[0] })).toBeChecked();
    await expect(dialog.getByRole('checkbox', { name: STEPS[1] })).not.toBeChecked();
    await expect(dialog.getByRole('checkbox', { name: STEPS[2] })).toBeChecked();
    await dialog.getByLabel(/Notas de cierre/).fill('Cierre con marcas conservadas tras una señal SSE.');
    const resolveRequest = page.waitForRequest(
      (request) => request.method() === 'POST' && pathOf(request.url()) === `/api/incidents/${ID.r8}/resolve`,
    );
    await dialog.getByRole('button', { name: 'Confirmar resolución' }).click();
    const body = (await resolveRequest).postDataJSON() as { protocol: { steps: Array<{ id: string; checked: boolean }> } };
    expect(body.protocol.steps).toEqual([
      { id: 'step-0', checked: true },
      { id: 'step-1', checked: false },
      { id: 'step-2', checked: true },
    ]);
  });
});
