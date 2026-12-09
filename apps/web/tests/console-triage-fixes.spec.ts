import { test, expect, type Page, type Request } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Client } from 'pg';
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
        {
          alertId: 'AL-OLD',
          isClosed: false,
          deviceId: 'dev-old',
          occurredAt: iso(now - 180 * MINUTE),
          alertType: 'TEMP_HIGH',
        },
        {
          alertId: 'AL-NEW',
          isClosed: false,
          deviceId: 'dev-new',
          occurredAt: iso(now - 10 * MINUTE),
          alertType: 'SHOCK',
        },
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

  test('R3 (#21): franja de Monitoreo, Modo muro y Guardia muestran unas 3 h y la meta de esa incidencia', async ({
    page,
  }) => {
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

// ─── R4–R10: refresco del detalle y fila seleccionada ─────────────────────────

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
  await queryDb(dbUrl, `INSERT INTO readings (device_id, entry_time, temperature_celsius) VALUES ($1, now(), $2)`, [
    device,
    temperature,
  ]);
}

const detailSection = (page: Page) => page.getByLabel('Detalle de la incidencia');
const protocol = (page: Page) => page.getByLabel('Protocolo', { exact: true });
const steps = (page: Page) => protocol(page).getByRole('checkbox');
const queueRow = (page: Page, id: string) =>
  page.getByLabel('Cola de incidencias').getByRole('link', { name: id, exact: true });

async function expectMarks(page: Page, expected: boolean[]): Promise<void> {
  await expect(steps(page)).toHaveCount(expected.length);
  for (const [i, checked] of expected.entries()) {
    if (checked) await expect(steps(page).nth(i)).toBeChecked();
    else await expect(steps(page).nth(i)).not.toBeChecked();
  }
  await expect(protocol(page).locator('.duo-count')).toHaveText(
    `${expected.filter(Boolean).length} de ${expected.length} pasos`,
  );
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
    .poll(() => state.detailReads >= 4 && state.inflight === 0 && Date.now() - state.changedAt > 300, {
      timeout: 15_000,
    })
    .toBe(true);
}

/** Primera respuesta de la telemetría tras una señal (la del detalle o la del panel de contexto). */
const telemetryResponse = (page: Page, id: string) =>
  page.waitForResponse((response) => pathOf(response.url()) === `/api/dashboard/incidents/${id}/telemetry`, {
    timeout: 15_000,
  });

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

test.describe('R4–R10 (#21): refresco del detalle y fila seleccionada', () => {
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
      readings: keys.map((key) => ({
        deviceId: DEVICE[key],
        entryTime: iso(now - 30 * MINUTE),
        temperatureCelsius: 20,
      })),
    });
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, { AUTH_SESSION_SECRET: SECRET }));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('R4 (#21): una señal SSE actualiza el detalle en su sitio, sin «Cargando…» y sin mover el foco', async ({
    page,
  }) => {
    await openDetail(page, ID.r4);
    await expect(detailSection(page).getByText('Última lectura: 20 °C')).toBeVisible();
    await steps(page).nth(1).focus();
    await page.evaluate(() => {
      const detail = document.querySelector('section[aria-label="Detalle de la incidencia"]');
      const protocolSection = document.querySelector('section[aria-label="Protocolo"]');
      if (detail === null || protocolSection === null || document.activeElement === null)
        throw new Error('sin detalle');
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

  test('R7 (#21): si el refresco del detalle falla se conservan datos y marcas, con aviso que se retira al recuperar', async ({
    page,
  }) => {
    await openDetail(page, ID.r7);
    await steps(page).nth(1).check();
    const notice = page
      .getByRole('status')
      .filter({ hasText: 'No se pudo actualizar el detalle. Se muestran los últimos datos recibidos.' });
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

  test('R7 (#21): un error de la telemetría también conserva lo anterior y «Reintentar» lo recupera', async ({
    page,
  }) => {
    await openDetail(page, ID.r7telemetry);
    await steps(page).nth(0).check();
    const notice = page
      .getByRole('status')
      .filter({ hasText: 'No se pudo actualizar el detalle. Se muestran los últimos datos recibidos.' });
    const telemetryRoute = (url: URL): boolean =>
      url.pathname === `/api/dashboard/incidents/${ID.r7telemetry}/telemetry`;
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
    const body = (await resolveRequest).postDataJSON() as {
      protocol: { steps: Array<{ id: string; checked: boolean }> };
    };
    expect(body.protocol.steps).toEqual([
      { id: 'step-0', checked: true },
      { id: 'step-1', checked: false },
      { id: 'step-2', checked: true },
    ]);
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`R9 (#21): solo la fila abierta lleva aria-current, fondo --selected y barra de 4 px de --accent (${theme})`, async ({
      page,
    }) => {
      await page.addInitScript((name) => localStorage.setItem('tive.theme', name), theme);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openDetail(page, ID.r9);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const tokens = await resolvedTokens(page);
      // Contraste de la barra (≥3:1) frente a --selected y frente a --panel.
      expect(contrast(tokens.accent, tokens.selected)).toBeGreaterThanOrEqual(3);
      expect(contrast(tokens.accent, tokens.panel)).toBeGreaterThanOrEqual(3);
      await page.mouse.move(0, 0);
      await expectOnlySelected(page, ID.r9, tokens);
      // Tras una señal SSE la cola se relee y la marca sigue en la misma fila.
      const listReload = page.waitForResponse((r) => pathOf(r.url()) === '/api/dashboard/incidents', {
        timeout: 15_000,
      });
      await signalWithReading(DEVICE.r9, 29);
      await listReload;
      await expectOnlySelected(page, ID.r9, tokens);
    });

    test(`R10 (#21): la selección se distingue del puntero, el foco y el resaltado de alta (${theme})`, async ({
      page,
    }) => {
      await page.addInitScript((name) => localStorage.setItem('tive.theme', name), theme);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openDetail(page, ID.r10);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const tokens = await resolvedTokens(page);
      const selected = queueRow(page, ID.r10);
      const other = queueRow(page, ID.r9);

      // :hover se aplica en el siguiente fotograma: se reintenta la lectura.
      const hovered = async (row: RowLocator) => {
        const style = await rowStyle(row);
        return {
          hover: await row.evaluate((el) => el.matches(':hover')),
          background: style.background,
          boxShadow: style.boxShadow,
        };
      };
      // Puntero sobre la seleccionada: conserva --selected y la barra.
      await selected.hover();
      await expect
        .poll(() => hovered(selected))
        .toEqual({ hover: true, background: tokens.selected, boxShadow: tokens.bar });
      // Puntero sobre otra fila: --hover y sin barra.
      await other.hover();
      await expect.poll(() => hovered(other)).toEqual({ hover: true, background: tokens.hover, boxShadow: 'none' });
      await page.mouse.move(0, 0);

      // Foco: contorno de 2 px de --focus separado 2 px; en la no seleccionada no añade barra ni --selected.
      await page.keyboard.press('Shift');
      await other.focus();
      const focusedOther = await rowStyle(other);
      expect(focusedOther).toMatchObject({
        outline: `${tokens.focus} solid 2px`,
        outlineOffset: '2px',
        boxShadow: 'none',
      });
      expect(focusedOther.background).not.toBe(tokens.selected);
      await selected.focus();
      expect(await rowStyle(selected)).toMatchObject({
        outline: `${tokens.focus} solid 2px`,
        outlineOffset: '2px',
        background: tokens.selected,
        boxShadow: tokens.bar,
      });
      await page.locator('body').focus();

      // Resaltado de alta (#19) en una fila no seleccionada: anillo de 2 px, sin --selected ni barra.
      // Con un detalle abierto, una alta real se selecciona (#19 R4), así que el resaltado
      // se aplica con la clase que pone la consola para comprobar sus reglas.
      await other.evaluate((el) => el.classList.add('new-arrival'));
      const arrival = await rowStyle(other);
      expect(arrival.boxShadow).toBe(tokens.ring);
      expect(arrival.background).not.toBe(tokens.selected);
      // Alta y selección a la vez: se ven las dos marcas.
      await selected.evaluate((el) => el.classList.add('new-arrival'));
      expect(await rowStyle(selected)).toMatchObject({ background: tokens.selected, boxShadow: tokens.barAndRing });
    });
  }

  test('R10 (#21): una alta real sin detalle abierto solo se resalta con el anillo, sin marca de selección', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    const baseline = page.waitForResponse(
      (r) => r.url().includes('/api/dashboard/incident-arrivals') && !r.url().includes('after=') && r.ok(),
      { timeout: 15_000 },
    );
    await page.goto(`${ROOT}/`);
    await baseline;
    const arrivalId = '3a210000-0000-4000-8000-0000000000a1';
    const seen = page.waitForResponse(
      async (r) => {
        if (!r.url().includes('/api/dashboard/incident-arrivals?after=')) return false;
        try {
          const body = (await r.json()) as { items?: Array<{ incidentId?: string }> };
          return body.items?.some((item) => item.incidentId === arrivalId) ?? false;
        } catch {
          return false;
        }
      },
      { timeout: 15_000 },
    );
    await insertArrival(arrivalId, 'dev-arrival');
    await seen;
    const row = page.locator('.q-row.new-arrival');
    await expect(row).toHaveAttribute('aria-label', arrivalId);
    await page.mouse.move(0, 0);
    const tokens = await resolvedTokens(page);
    const style = await rowStyle(row);
    expect(style.boxShadow).toBe(tokens.ring);
    expect(style.background).not.toBe(tokens.selected);
    await expect(page.locator('.q-row[aria-current]')).toHaveCount(0);
  });
});

/** Alta con su evento `opened` de origen webhook, como la registra el worker (#19). */
async function insertArrival(incidentId: string, deviceId: string): Promise<void> {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES ($1, false, $2, now(), 'PROTO_A', '{"n":1}')`,
      [`AL-${incidentId.slice(0, 8)}`, deviceId],
    );
    await client.query(
      `INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES ($1, 'open', $2, $3, now())`,
      [incidentId, deviceId, `AL-${incidentId.slice(0, 8)}`],
    );
    await client.query(
      `INSERT INTO incident_events (incident_id, kind, occurred_at, detail) VALUES ($1, 'opened', now(), $2)`,
      [incidentId, JSON.stringify({ source: 'webhook' })],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

interface Tokens {
  selected: string;
  hover: string;
  panel: string;
  accent: string;
  focus: string;
  /** `box-shadow` calculado de la barra de 4 px de `--accent`. */
  bar: string;
  /** `box-shadow` calculado del anillo de 2 px de `--accent` del resaltado de alta. */
  ring: string;
  barAndRing: string;
}

/** Resuelve los tokens del tema activo con una sonda, en el mismo formato que `getComputedStyle`. */
async function resolvedTokens(page: Page): Promise<Tokens> {
  return page.evaluate(() => {
    const probe = document.createElement('div');
    document.body.append(probe);
    const color = (name: string): string => {
      probe.style.backgroundColor = `var(${name})`;
      return getComputedStyle(probe).backgroundColor;
    };
    const shadow = (value: string): string => {
      probe.style.boxShadow = value;
      return getComputedStyle(probe).boxShadow;
    };
    const tokens = {
      selected: color('--selected'),
      hover: color('--hover'),
      panel: color('--panel'),
      accent: color('--accent'),
      focus: color('--focus'),
      bar: shadow('inset 4px 0 0 var(--accent)'),
      ring: shadow('inset 0 0 0 2px var(--accent)'),
      barAndRing: shadow('inset 4px 0 0 var(--accent), inset 0 0 0 2px var(--accent)'),
    };
    probe.remove();
    return tokens;
  });
}

type RowLocator = ReturnType<Page['locator']>;

async function rowStyle(row: RowLocator) {
  return row.evaluate((el) => {
    const style = getComputedStyle(el);
    const top = el.querySelector('.row-top')?.getBoundingClientRect().left ?? 0;
    return {
      background: style.backgroundColor,
      boxShadow: style.boxShadow,
      outline: `${style.outlineColor} ${style.outlineStyle} ${style.outlineWidth}`,
      outlineOffset: style.outlineOffset,
      paddingLeft: style.paddingLeft,
      borderLeft: style.borderLeftWidth,
      contentInset: Math.round(top - el.getBoundingClientRect().left),
      current: el.getAttribute('aria-current'),
    };
  });
}

async function expectOnlySelected(page: Page, id: string, tokens: Tokens): Promise<void> {
  const rows = page.getByLabel('Cola de incidencias').locator('.q-row');
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  expect(count).toBeGreaterThan(1);
  const selected = await rowStyle(queueRow(page, id));
  expect(selected).toMatchObject({ current: 'page', background: tokens.selected, boxShadow: tokens.bar });
  for (let i = 0; i < count; i += 1) {
    const row = rows.nth(i);
    if ((await row.getAttribute('aria-label')) === id) continue;
    const style = await rowStyle(row);
    expect(style.current).toBeNull();
    expect(style.background).not.toBe(tokens.selected);
    expect(style.boxShadow).toBe('none');
    // La barra es una sombra interior: no desplaza el contenido de la fila seleccionada.
    expect(style.contentInset).toBe(selected.contentInset);
    expect(style.paddingLeft).toBe(selected.paddingLeft);
    expect(style.borderLeft).toBe(selected.borderLeft);
  }
}

/** Contraste WCAG entre dos colores `rgb(r, g, b)`. */
function contrast(a: string, b: string): number {
  const luminance = (rgb: string): number => {
    const [r, g, bl] = (rgb.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map((v) => {
      const c = Number(v) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (bl ?? 0);
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}
