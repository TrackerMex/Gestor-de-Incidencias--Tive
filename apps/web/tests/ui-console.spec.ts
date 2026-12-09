import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47234;
const WEB_PORT = 57234;
const SECRET = 'web-ui-console-secret-que-supera-32-chars!!';
const dbUrl = scratchDatabaseUrl('web-ui-console');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

/** Consola de operación (R1–R4). */
const HOUR = 3600_000;
const NOW = Date.now();
const iso = (t: number): string => new Date(t).toISOString();

test.describe('ui-console: consola de operación', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const hasher = new ScryptPasswordHasher();
    await queryDb(
      dbUrl,
      `INSERT INTO users (email, password_hash, role) VALUES ('mon@example.com', $1, 'monitorista')`,
      [await hasher.hash('mon-12345678')],
    );
    await queryDb(
      dbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_HIGH', 'Temperatura alta', 'critica', '["Revisar la lectura"]', 30)`,
    );
    await seedDashboard(dbUrl, {
      incidents: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          status: 'open',
          deviceId: 'dev-a',
          openedAt: iso(NOW - 3 * HOUR),
          alertId: 'AL-1',
        },
        {
          id: '22222222-2222-4222-8222-222222222222',
          status: 'resolved',
          deviceId: 'dev-b',
          openedAt: iso(NOW - 26 * HOUR),
          alertId: 'AL-2',
        },
        {
          id: '33333333-3333-4333-8333-333333333333',
          status: 'in_progress',
          deviceId: 'dev-c',
          openedAt: iso(NOW - 26 * HOUR),
          alertId: 'AL-3',
        },
        {
          id: '44444444-4444-4444-8444-444444444444',
          status: 'open',
          deviceId: 'dev-sim',
          openedAt: iso(NOW - 5 * HOUR),
          alertId: 'AL-SIM',
        },
        {
          id: '55555555-5555-4555-8555-555555555555',
          status: 'open',
          deviceId: 'dev-cc',
          openedAt: iso(NOW - 30 * HOUR),
          closedAt: iso(NOW - 29 * HOUR),
          alertId: 'AL-4',
        },
      ],
      alerts: [
        {
          alertId: 'AL-1',
          isClosed: false,
          deviceId: 'dev-a',
          occurredAt: iso(NOW - 3 * HOUR),
          alertType: 'TEMP_HIGH',
        },
        { alertId: 'AL-2', isClosed: true, deviceId: 'dev-b', occurredAt: iso(NOW - 26 * HOUR), alertType: 'otro' },
        {
          alertId: 'AL-3',
          isClosed: false,
          deviceId: 'dev-c',
          occurredAt: iso(NOW - 26 * HOUR),
          alertType: 'TEMP_HIGH',
        },
        {
          alertId: 'AL-SIM',
          isClosed: false,
          deviceId: 'dev-sim',
          occurredAt: iso(NOW - 5 * HOUR),
          alertType: 'TEMP_HIGH',
        },
        {
          alertId: 'AL-4',
          isClosed: false,
          deviceId: 'dev-cc',
          occurredAt: iso(NOW - 30 * HOUR),
          alertType: 'TEMP_HIGH',
        },
      ],
      readings: [
        {
          deviceId: 'dev-a',
          entryTime: iso(NOW - 2 * HOUR),
          temperatureCelsius: 21.5,
          latitude: '19.43',
          longitude: '-99.13',
          address: 'Tepeji del Río, Hgo.',
        },
      ],
    });
    await queryDb(dbUrl, `UPDATE alerts SET raw = '{"IsSimulation":true}' WHERE alert_id = 'AL-SIM'`);
    await queryDb(
      dbUrl,
      `INSERT INTO incident_events (incident_id, kind, occurred_at, detail) VALUES ('22222222-2222-4222-8222-222222222222', 'resolved', $1, '{"outcome":"false_alarm","closingNotes":"nada que hacer"}')`,
      [iso(NOW - 26 * HOUR + 20 * 60_000)],
    );
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, { AUTH_SESSION_SECRET: SECRET }));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('R1: cabecera de la maqueta con navegación y pie con atajos', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByText('TRACKER MÉXICO GPS')).toBeVisible();
    const nav = page.getByRole('banner').getByRole('navigation', { name: 'Vistas' });
    await expect(nav.getByRole('link', { name: 'Monitoreo' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Histórico' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Analítica' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Modo muro' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Monitoreo' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('button', { name: 'Actualizar ahora' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Cambiar a tema/ })).toBeVisible();
    await expect(page.getByText('Vista pública · solo lectura')).toBeVisible();
    const footer = page.locator('footer');
    await expect(footer.getByText(/En vivo \(SSE\)/)).toBeVisible();
    await expect(footer.getByText(/J\/K/)).toBeVisible();
  });

  test('R1: franja de 6 KPIs y 3 columnas en escritorio', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    const strip = page.getByLabel('Resumen del turno');
    await expect(strip.getByText('Abiertas: 3')).toBeVisible();
    const valor = strip.getByTestId('kpi-valor').first();
    await expect(valor).toBeVisible();
    expect(await valor.evaluate((el) => getComputedStyle(el).fontSize)).toBe('26px');
    await expect(page.getByRole('region', { name: 'Cola de incidencias' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Detalle' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Contexto' })).toBeVisible();
    await expect(page.getByText('Selecciona una incidencia de la cola para ver el detalle.')).toBeVisible();
  });

  test('R1: el enlace de Modo muro abre la vista y se puede volver por historial', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('navigation', { name: 'Vistas' }).first().getByRole('link', { name: 'Modo muro' }).click();
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/muro`);
    await expect(page.getByRole('heading', { name: 'Centro de monitoreo' })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/`);
  });

  test('R1: /history muestra la misma consola con filtros', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/history?status=open`);
    await expect(page.getByRole('region', { name: 'Cola de incidencias' })).toBeVisible();
    await expect(page.getByRole('link', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Abiertas' })).toBeVisible();
  });

  /** R2: filas de la cola con severidad, antigüedad, dueño y etiquetas. */
  test('R2: filas con badge de severidad, antigüedad, dueño y etiquetas', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/?status=open`);
    const queue = page.getByRole('region', { name: 'Cola de incidencias' });
    await expect(queue.getByRole('link', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
    const firstRow = page.locator('li', {
      has: page.getByRole('link', { name: '55555555-5555-4555-8555-555555555555' }),
    });
    await expect(firstRow.getByText('Crítica', { exact: true })).toBeVisible();
    await expect(firstRow.getByText('Sin atender')).toBeVisible();
    await expect(firstRow.getByText(/hace \d+ (min|h|d)/)).toBeVisible();
    await expect(firstRow.getByText('Condición cerrada', { exact: true })).toBeVisible();
    await page.goto(`http://127.0.0.1:${WEB_PORT}/?view=simulations`);
    const simRow = page.locator('li', {
      has: page.getByRole('link', { name: '44444444-4444-4444-8444-444444444444' }),
    });
    await expect(simRow.getByText('Simulación')).toBeVisible();
  });

  test('R2: la seleccionada se marca con aria-current', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    const selected = page.getByRole('link', { name: '11111111-1111-4111-8111-111111111111', exact: false });
    await expect(selected.first()).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
  });

  /** R3: detalle y contexto con tarjetas, mapa y bitácora. */
  test('R3: tarjetas, protocolo con progreso y mapa en contexto', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await expect(page.getByText('Lectura de la alerta')).toBeVisible();
    await expect(page.getByText('Tiempo sin cerrar')).toBeVisible();
    await expect(page.getByText('Estado en Tive')).toBeVisible();
    await expect(page.getByText('de 1 pasos')).toBeVisible();
    const context = page.getByRole('region', { name: 'Contexto' });
    await expect(context.getByRole('img', { name: 'Mapa de la ubicación' })).toBeVisible();
    await expect(context.getByText('Ubicación: 19.43')).toBeVisible();
  });

  test('R3: bitácora en línea de tiempo y aviso sin sesión', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/22222222-2222-4222-8222-222222222222`);
    await expect(page.getByText('Inicia sesión para atender o resolver.')).toBeVisible();
    await expect(page.getByText('Las observaciones requieren iniciar sesión.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Atender', exact: true })).toHaveCount(0);
  });

  /** R4: deep link abre la consola con la incidencia seleccionada. */
  test('R4: carga directa muestra cola, detalle, mapa y bitácora sin pasar por la lista', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await expect(page.getByRole('region', { name: 'Cola de incidencias' })).toBeVisible();
    await expect(page.getByRole('link', { name: '22222222-2222-4222-8222-222222222222' })).toBeVisible();
    await expect(page.getByText('Lectura de la alerta')).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Contexto' }).getByRole('img', { name: 'Mapa de la ubicación' }),
    ).toBeVisible();
    // En escritorio (≥1280 px) no hay botón Volver (maqueta): se vuelve por la cabecera.
    await page.getByRole('banner').getByRole('link', { name: 'Monitoreo' }).click();
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/`);
  });

  test('R4: id inexistente no rompe la consola', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/99999999-9999-4999-8999-999999999999`);
    await expect(page.getByText('Incidencia no encontrada')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Cola de incidencias' })).toBeVisible();
  });

  /** R7: atajos de teclado J/K/A/C//. */
  test('R7: J/K navegan y / enfoca el buscador', async ({ page }) => {
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByRole('link', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
    await page.keyboard.press('j');
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await expect(page.getByRole('link', { name: '33333333-3333-4333-8333-333333333333' })).toBeVisible();
    await page.keyboard.press('j');
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/incidents/33333333-3333-4333-8333-333333333333`);
    await page.keyboard.press('k');
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await page.keyboard.press('/');
    await expect(page.locator('#cola-buscar')).toBeFocused();
  });

  test('R7: A atiende con sesión y C enfoca el cierre', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo').fill('mon@example.com');
    await page.getByLabel('Contraseña').fill('mon-12345678');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('mon@example.com · monitorista')).toBeVisible();
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/11111111-1111-4111-8111-111111111111`);
    await expect(page.getByRole('button', { name: 'Atender' })).toBeVisible();
    await expect(page.getByRole('link', { name: '11111111-1111-4111-8111-111111111111' })).toBeVisible();
    await page.keyboard.press('a');
    await expect(page.getByText('En progreso · mon@example.com')).toBeVisible();
    await page.keyboard.press('c');
    await expect(page.getByRole('dialog', { name: 'Resolver incidencia' }).getByRole('heading')).toBeFocused();
  });
});
