import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47221;
const WEB_PORT = 57221;
const SECRET = 'web-ops-secret-que-supera-32-chars!!!';
const dbUrl = scratchDatabaseUrl('web-ops');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const ATTEND_ID = '88888888-8888-4888-8888-888888888888';
const RESOLVE_ID = '99999999-9999-4999-8999-999999999999';
const VALIDATE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CONFLICT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const NOLINK_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const FAILED_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const opsSection = (page: Page): ReturnType<Page['getByLabel']> => page.getByLabel('Acciones operativas');
// El botón Atender vive en la cabecera del detalle (junto a Resolver),
// y el estado con persona en la línea del ID; la sección operativa conserva
// sincronización y bitácora.
const detailSection = (page: Page): ReturnType<Page['getByLabel']> => page.getByLabel('Detalle de la incidencia');
// El formulario de observaciones vive en la tarjeta «Observaciones del
// operador» (dúo Protocolo/Observaciones de la maqueta), fuera de la
// sección operativa.
const obsCard = (page: Page): ReturnType<Page['getByLabel']> => page.getByLabel('Observaciones del operador');

/** R12–R14 y R16 de #10: controles operativos del detalle con sesión. */
test.describe('operativa del detalle: atender, resolver, observar y reprogramar', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const hasher = new ScryptPasswordHasher();
    await seedDashboard(dbUrl, {
      users: [
        { email: 'admin@example.com', passwordHash: await hasher.hash('admin-12345678'), role: 'admin' },
        { email: 'mon@example.com', passwordHash: await hasher.hash('mon-12345678'), role: 'monitorista' },
      ],
      incidents: [
        {
          id: ATTEND_ID,
          status: 'open',
          deviceId: 'dev-ops',
          shipmentId: 'ship-ops',
          alertId: 'al-ops',
          openedAt: '2026-12-05T12:00:00.000Z',
        },
        {
          id: RESOLVE_ID,
          status: 'open',
          deviceId: 'dev-res',
          shipmentId: 'ship-res',
          alertId: 'al-res',
          openedAt: '2026-12-05T12:00:00.000Z',
        },
        {
          id: VALIDATE_ID,
          status: 'open',
          deviceId: 'dev-val',
          shipmentId: 'ship-val',
          alertId: 'al-val',
          openedAt: '2026-12-05T12:00:00.000Z',
        },
        {
          id: CONFLICT_ID,
          status: 'open',
          deviceId: 'dev-con',
          shipmentId: 'ship-con',
          alertId: 'al-con',
          openedAt: '2026-12-05T12:00:00.000Z',
        },
        { id: NOLINK_ID, status: 'open', deviceId: 'dev-nolink', openedAt: '2026-12-05T12:00:00.000Z' },
        {
          id: FAILED_ID,
          status: 'resolved',
          deviceId: 'dev-failed',
          shipmentId: 'ship-failed',
          alertId: 'al-failed',
          openedAt: '2026-12-05T12:00:00.000Z',
        },
      ],
      alerts: [
        {
          alertId: 'al-ops',
          isClosed: false,
          deviceId: 'dev-ops',
          occurredAt: '2026-12-05T11:00:00.000Z',
          alertType: 'TEMP_OPS',
        },
        {
          alertId: 'al-res',
          isClosed: false,
          deviceId: 'dev-res',
          occurredAt: '2026-12-05T11:00:00.000Z',
          alertType: 'TEMP_OPS',
        },
        {
          alertId: 'al-val',
          isClosed: false,
          deviceId: 'dev-val',
          occurredAt: '2026-12-05T11:00:00.000Z',
          alertType: 'TEMP_OPS',
        },
        {
          alertId: 'al-con',
          isClosed: false,
          deviceId: 'dev-con',
          occurredAt: '2026-12-05T11:00:00.000Z',
          alertType: 'TEMP_OPS',
        },
        {
          alertId: 'al-failed',
          isClosed: false,
          deviceId: 'dev-failed',
          occurredAt: '2026-12-05T11:00:00.000Z',
          alertType: 'TEMP_OPS',
        },
      ],
    });
    await queryDb(
      dbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_OPS', 'Temperatura', 'critica', $1::jsonb, 30)`,
      [JSON.stringify(['Llamar al responsable', 'Verificar temperatura'])],
    );
    // Trabajo fallido del objetivo vigente para R16 (recibo de resolve + job failed).
    const admins = await queryDb(dbUrl, `SELECT id FROM users WHERE email = 'admin@example.com'`);
    const adminId = (admins[0] as Record<string, unknown>)['id'] as string;
    const receiptId = randomUUID();
    const jobId = randomUUID();
    await queryDb(
      dbUrl,
      `INSERT INTO incident_action_receipts (id, incident_id, actor_user_id, idempotency_key, action, content_hash, expected_status, result_status, result_body, sync_status, sync_reason, occurred_at)
       VALUES ($1, $2, $3, $4, 'resolve', 'semilla-e2e', 'in_progress', 202, '{"syncStatus":"failed"}', 'failed', 'http_500', now())`,
      [receiptId, FAILED_ID, adminId, randomUUID()],
    );
    await queryDb(
      dbUrl,
      `INSERT INTO incident_tive_outbox (id, receipt_id, incident_id, shipment_id, alert_id, target_status, attempts, next_attempt_at, state, last_error_code)
       VALUES ($1, $2, $3, 'ship-failed', 'al-failed', 2, 5, now(), 'failed', 'http_500')`,
      [jobId, receiptId, FAILED_ID],
    );
    // Sin TIVE_*: el consumidor queda deshabilitado y los trabajos quedan pendientes (R9).
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, { AUTH_SESSION_SECRET: SECRET }));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  async function loginAs(page: Page, email: string, password: string): Promise<void> {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo').fill(email);
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText(`${email} ·`)).toBeVisible();
  }

  test('R12: sin sesión la operativa no aparece pero el detalle público sí', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${ATTEND_ID}`);
    await expect(page.getByText('dev-ops').first()).toBeVisible();
    await expect(page.getByLabel('Acciones operativas')).toHaveCount(0);
    await expect(opsSection(page).getByRole('button', { name: 'Atender', exact: true })).toHaveCount(0);
  });

  test('R12/R14: atender muestra En progreso · persona, sync pendiente y bitácora', async ({ page }) => {
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${ATTEND_ID}`);
    const ops = opsSection(page);
    await expect(ops).toBeVisible();
    await detailSection(page).getByRole('button', { name: 'Atender', exact: true }).click();
    await expect(detailSection(page).getByText('En progreso · mon@example.com')).toBeVisible();
    await expect(ops.getByText('Pendiente de sincronizar')).toBeVisible();
    await expect(ops.getByText(/Atendida.*mon@example\.com/)).toBeVisible();
    await expect(ops.getByText(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/).first()).toBeVisible();
    const rows = await queryDb(dbUrl, `SELECT status FROM incidents WHERE id = '${ATTEND_ID}'`);
    expect((rows[0] as Record<string, unknown>)['status']).toBe('in_progress');
    // Observación con autor y hora en hora de México.
    await obsCard(page).getByLabel('Observación').fill('nota operativa E2E-1');
    await obsCard(page).getByRole('button', { name: 'Añadir observación' }).click();
    await expect(ops.getByText(/Observación.*mon@example\.com/)).toBeVisible();
    await expect(ops.getByText('nota operativa E2E-1')).toBeVisible();
  });

  test('R13/R14: resolver con checklist muestra Resuelta y persiste el protocolo', async ({ page }) => {
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${RESOLVE_ID}`);
    const ops = opsSection(page);
    await expect(ops).toBeVisible();
    await page.getByRole('button', { name: 'Resolver incidencia' }).click();
    const dialog = page.getByRole('dialog', { name: 'Resolver incidencia' });
    await dialog.getByRole('checkbox', { name: 'Llamar al responsable' }).check();
    await dialog.getByRole('radio', { name: /Falsa alarma/ }).check();
    await dialog.getByLabel(/Notas de cierre/).fill('Cierre de prueba E2E');
    await dialog.getByRole('button', { name: 'Confirmar resolución' }).click();
    await expect(ops.getByText('Resuelta').first()).toBeVisible();
    await expect(ops.getByText('Cierre de prueba E2E')).toBeVisible();
    const rows = await queryDb(
      dbUrl,
      `SELECT detail FROM incident_events WHERE incident_id = '${RESOLVE_ID}' AND kind = 'resolved'`,
    );
    const detail = (rows[0] as Record<string, unknown>)['detail'] as {
      protocol: { steps: Array<{ id: string; checked: boolean }> };
    };
    expect(detail.protocol.steps.find((s) => s.id === 'step-0')?.checked).toBe(true);
    expect(detail.protocol.steps.find((s) => s.id === 'step-1')?.checked).toBe(false);
  });

  test('R3/R14: notas vacías rechazan sin mutar', async ({ page }) => {
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${VALIDATE_ID}`);
    const ops = opsSection(page);
    await expect(ops).toBeVisible();
    await page.getByRole('button', { name: 'Resolver incidencia' }).click();
    const dialog = page.getByRole('dialog', { name: 'Resolver incidencia' });
    await dialog.getByRole('radio', { name: /Escalada/ }).check();
    await dialog.getByRole('button', { name: 'Confirmar resolución' }).click();
    await expect(dialog.getByText('Escribe las notas de cierre.')).toBeVisible();
    const rows = await queryDb(dbUrl, `SELECT status FROM incidents WHERE id = '${VALIDATE_ID}'`);
    expect((rows[0] as Record<string, unknown>)['status']).toBe('open');
  });

  test('R6/R14: ante un conflicto refresca y conserva los campos editados', async ({ page }) => {
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    // Se congela el SSE para que la vista quede obsoleta a propósito.
    await page.route('**/api/dashboard/events', (route) => route.abort());
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${CONFLICT_ID}`);
    const ops = opsSection(page);
    await expect(ops).toBeVisible();
    await page.getByRole('button', { name: 'Resolver incidencia' }).click();
    const dialog = page.getByRole('dialog', { name: 'Resolver incidencia' });
    await dialog.getByRole('radio', { name: /Escalada/ }).check();
    await dialog.getByLabel(/Notas de cierre/).fill('borrador que se conserva');
    // Otro actor atiende por API con la misma sesión: la vista queda obsoleta.
    const direct = await page.request.post(`http://127.0.0.1:${WEB_PORT}/api/incidents/${CONFLICT_ID}/attend`, {
      data: { expectedStatus: 'open', idempotencyKey: randomUUID() },
    });
    expect(direct.status()).toBe(202);
    await dialog.getByRole('button', { name: 'Confirmar resolución' }).click();
    await expect(dialog.getByText(/La incidencia cambió/)).toBeVisible();
    await expect(dialog.getByLabel(/Notas de cierre/)).toHaveValue('borrador que se conserva');
    await expect(detailSection(page).getByText(/En progreso ·/)).toBeVisible();
  });

  test('R8/R12: sin vínculo muestra No aplicable y permite observar', async ({ page }) => {
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${NOLINK_ID}`);
    const ops = opsSection(page);
    await expect(ops).toBeVisible();
    await detailSection(page).getByRole('button', { name: 'Atender' }).click();
    await expect(ops.getByText('No aplicable · Sin alerta de envío vinculada')).toBeVisible();
    await obsCard(page).getByLabel('Observación').fill('nota local sin Tive');
    await obsCard(page).getByRole('button', { name: 'Añadir observación' }).click();
    await expect(ops.getByText('nota local sin Tive')).toBeVisible();
  });

  test('R12/R16: el fallo muestra motivo; solo admin reprograma', async ({ page }) => {
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${FAILED_ID}`);
    const ops = opsSection(page);
    await expect(ops.getByText('Sincronización fallida')).toBeVisible();
    await expect(ops.getByText('http_500')).toBeVisible();
    await expect(ops.getByRole('button', { name: 'Reprogramar sincronización' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Salir' }).click();
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${FAILED_ID}`);
    const opsAdmin = opsSection(page);
    await opsAdmin.getByRole('button', { name: 'Reprogramar sincronización' }).click();
    await expect(opsAdmin.getByText('Pendiente de sincronizar')).toBeVisible();
  });
});
