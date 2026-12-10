import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47242;
const WEB_PORT = 57242;
const SECRET = 'web-ops-readonly-secret-que-supera-32!!';
const dbUrl = scratchDatabaseUrl('web-ops-readonly');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const READONLY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/** A3 (enmienda Omnisource): con TIVE_READ_ONLY=true la API devuelve
 * `read_only` como estado de sincronización y la UI lo muestra en --muted
 * sin botón de reintento. Valor simulado vía mock de operations. */
test.describe('A3: estado read_only en el detalle', () => {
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
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_RO', 'Temperatura', 'critica', '["Revisar"]', 30)`,
    );
    await seedDashboard(dbUrl, {
      incidents: [
        {
          id: READONLY_ID,
          status: 'open',
          deviceId: 'dev-ro',
          shipmentId: 'ship-ro',
          alertId: 'al-ro',
          openedAt: '2026-12-05T12:00:00.000Z',
        },
      ],
      alerts: [
        {
          alertId: 'al-ro',
          isClosed: false,
          deviceId: 'dev-ro',
          occurredAt: '2026-12-05T11:00:00.000Z',
          alertType: 'TEMP_RO',
        },
      ],
    });
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, { AUTH_SESSION_SECRET: SECRET }));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  async function loginAs(page: Page): Promise<void> {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo').fill('mon@example.com');
    await page.getByLabel('Contraseña').fill('mon-12345678');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('mon@example.com ·')).toBeVisible();
  }

  test('read_only muestra «Solo lectura» en --muted, sin reintento, y Atender sigue activo', async ({ page }) => {
    await stubTiles(page);
    await page.route('**/api/incidents/*/operations', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          incident: { id: READONLY_ID, status: 'open' },
          attendedBy: null,
          sync: {
            operationId: null,
            targetStatus: null,
            state: 'read_only',
            nextAttemptAt: null,
            reasonCode: null,
            failedJobId: 'job-ficticio',
          },
          events: [],
          nextCursor: null,
        }),
      });
    });
    await loginAs(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${READONLY_ID}`);
    await expect(page.getByText('Lectura de la alerta')).toBeVisible();
    // Etiqueta en tarjeta y operativa (aunque failedJobId venga informado,
    // read_only nunca ofrece reintento).
    const labels = page.getByText('Solo lectura: no se envía a Tive');
    await expect(labels).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Reprogramar sincronización' })).toHaveCount(0);
    // --muted en tema oscuro por defecto (#a1a1aa, #25 R1).
    const opsLabel = page.getByLabel('Acciones operativas').getByText('Solo lectura: no se envía a Tive');
    expect(await opsLabel.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(161, 161, 170)');
    // La operativa local sigue activa.
    await expect(page.getByRole('button', { name: 'Atender', exact: true })).toBeVisible();
    await page.unrouteAll({ behavior: 'wait' });
  });
});
