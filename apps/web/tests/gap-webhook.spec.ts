import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47226;
const WEB_PORT = 57226;
const dbUrl = scratchDatabaseUrl('web-gap');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

async function seedReception(iso: string | null): Promise<void> {
  await queryDb(dbUrl, `DELETE FROM tive_events_raw`);
  if (iso !== null) {
    await queryDb(
      dbUrl,
      `INSERT INTO tive_events_raw (receipt_id, received_at, source, status, payload) VALUES ($1, $2, 'webhook', 'done', '{"a":1}')`,
      [randomUUID(), iso],
    );
  }
}

async function seedContext(observedAt: string | null, shipmentIds: string[]): Promise<void> {
  await queryDb(dbUrl, `DELETE FROM reconciliation_active_shipment_context`);
  if (observedAt === null) return;
  const snapshot = {
    v: 1,
    accountId: '7',
    observedAt,
    shipments: shipmentIds.map((shipmentId) => ({
      shipmentId,
      publicShipmentId: null,
      startedAt: null,
      devicesUnknown: true,
      devices: [],
    })),
  };
  await queryDb(
    dbUrl,
    `INSERT INTO reconciliation_active_shipment_context (account_id, observed_at, snapshot) VALUES ('7', $1, $2)`,
    [observedAt, JSON.stringify(snapshot)],
  );
}

async function gotoBoard(page: Page): Promise<void> {
  await stubTiles(page);
  await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
  await expect(page.getByLabel('Avisos audibles')).toBeVisible();
}

const indicator = (page: Page): ReturnType<Page['getByRole']> =>
  page.getByRole('status', { name: 'Estado del webhook' });

/** R10: indicador público de recepción en la cabecera. */
test.describe('R10: indicador del webhook en la cabecera', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, {}));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test('en línea con segundos que avanzan sin recargar', async ({ page }) => {
    await seedReception(new Date(Date.now() - 10_000).toISOString());
    await seedContext(new Date().toISOString(), []);
    await gotoBoard(page);
    await expect(indicator(page)).toContainText(/último evento hace \d+ s/);
    const first = await indicator(page).innerText();
    await page.waitForTimeout(2200);
    const second = await indicator(page).innerText();
    expect(first).not.toBe(second);
  });

  test('silencio con minutos, tono ámbar y hora de México', async ({ page }) => {
    await seedReception('2026-12-07T00:00:00.000Z');
    await seedContext(new Date().toISOString(), ['S-SILENCIO']);
    await gotoBoard(page);
    await expect(indicator(page)).toContainText('Sin eventos del webhook hace');
    await expect(indicator(page)).toHaveClass(/warn/);
    await expect(indicator(page)).toHaveAttribute('title', '2026-12-06 18:00:00');
  });

  test('sin envíos muestra inactivo aunque la recepción sea vieja', async ({ page }) => {
    await seedReception('2026-12-07T00:00:00.000Z');
    await seedContext(new Date().toISOString(), []);
    await gotoBoard(page);
    await expect(indicator(page)).toContainText('sin envíos activos');
  });

  test('sin recepción pero con activos muestra espera', async ({ page }) => {
    await seedReception(null);
    await seedContext(new Date().toISOString(), ['S-ESPERA']);
    await gotoBoard(page);
    await expect(indicator(page)).toContainText('esperando eventos');
  });

  test('sin datos muestra estado desconocido', async ({ page }) => {
    await seedReception(null);
    await seedContext(null, []);
    await gotoBoard(page);
    await expect(indicator(page)).toContainText('no disponible');
  });

  test('otra zona horaria del navegador mantiene la hora de México', async ({ browser }) => {
    const context = await browser.newContext({ timezoneId: 'Pacific/Kiritimati' });
    const page = await context.newPage();
    await seedReception('2026-12-07T00:00:00.000Z');
    await seedContext(new Date().toISOString(), ['S-SILENCIO']);
    await gotoBoard(page);
    await expect(indicator(page)).toContainText('Sin eventos del webhook hace');
    await expect(indicator(page)).toHaveAttribute('title', '2026-12-06 18:00:00');
    await context.close();
  });

  test('corte de la API marca desactualizado y al volver se actualiza', async ({ page }) => {
    await seedReception(new Date(Date.now() - 10_000).toISOString());
    await seedContext(new Date().toISOString(), []);
    await gotoBoard(page);
    await expect(indicator(page)).toContainText('en línea');
    await stopApi?.();
    await expect(page.getByText('Reconectando').first()).toBeVisible({ timeout: 15_000 });
    await expect(indicator(page)).toContainText('desactualizado');
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, {}));
    await expect(page.getByText('Reconectando').first()).toHaveCount(0, { timeout: 30_000 });
    await expect(indicator(page)).toContainText('en línea');
  });
});
